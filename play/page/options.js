// --- Scale setting (options screen) -----------------------------------------------------------------
// Picks the ?scale factor for the next start: the engine takes its resolution from ja2.json at boot
// only, so a change shows after a restart. Offers the factors this display can use (windowRes() never
// goes below 640x480, in landscape as the app runs), one more if that gets clearly closer to the
// largest possible (windowRes() caps it there), and the stored one if ?scale set another.
var scaleSetting = (function(){
  var OPTIONS = 18;                                    // ScreenIDs.h OPTIONS_SCREEN
  var FACTORS = [1, 1.25, 1.5, 1.75, 2];
  var box = null, row = null;

  function stored(){ var s; try { s = +localStorage.getItem('ja2_scale'); } catch(e){} return s > 1 ? s : 1; }
  function render(){
    var vw = window.innerWidth, vh = window.innerHeight, cur = stored();
    var max = Math.min(Math.max(vw, vh) / 640, Math.min(vw, vh) / 480);
    var list = FACTORS.filter(function(f){ return f === 1 || f <= max + 0.005; });
    var next = FACTORS[list.length];
    if (next && max - list[list.length - 1] > 0.1) list.push(next);
    if (list.indexOf(cur) < 0) list.push(cur), list.sort(function(a, b){ return a - b; });
    row.innerHTML = '<span>Scale</span>' + list.map(function(f){
      return '<button type="button" data-scale="' + f + '"' + (f === cur ? ' class="on"' : '') + '>' + f + '×</button>';
    }).join('');
  }
  function choose(f){
    try { localStorage.setItem('ja2_scale', String(f)); } catch(e){}
    // A ?scale in the address would set the old value again when the page reloads.
    if (/[?&]scale=/.test(location.search)){
      var q = location.search.replace(/([?&])scale=[^&]*&?/, '$1').replace(/[?&]$/, '');
      try { history.replaceState(history.state, '', location.pathname + q + location.hash); } catch(e){}
    }
    render();
  }
  function build(){
    box = document.createElement('div');
    box.id = 'ja2-scale'; box.hidden = true;
    row = document.createElement('div');
    row.className = 'row';
    var note = document.createElement('div');
    note.className = 'note';
    note.textContent = 'Takes effect in the tactical view after a restart: Quit on the main menu and tap Play again, or close and reopen the app.';
    var line = document.createElement('div');          // the scale, then the log (logView) mid-game
    line.className = 'line';
    line.appendChild(row);
    line.insertAdjacentHTML('beforeend', '<span class="sep"></span><button type="button" data-act="log">Log</button>');
    box.appendChild(line); box.appendChild(note);
    document.body.appendChild(box);
    // SDL listens for mouseup on the whole document: a click here is not one for the game.
    box.addEventListener('mouseup', function(e){ e.stopPropagation(); });
    box.addEventListener('click', function(e){
      var b = e.target.closest && e.target.closest('button');
      if (!b) return;
      b.blur();                                        // Space/Enter belong to the game, not this button
      if (b.dataset.act === 'log') logView.open();
      else choose(+b.dataset.scale);
    });
  }
  return {
    update: function(){
      if (!box) build();
      var show = !!window.__ja2Booted && window.__ja2Screen === OPTIONS;
      if (show && box.hidden) render();
      box.hidden = !show;
    }
  };
})();

// --- Flight recorder ----------------------------------------------------------------------------------
// Writes down what happens around a hang, to read afterwards in the log view (options screen → Log):
// changes of the game state the engine reports, a snapshot every 5 s (frames per second, audio state,
// time since the last tap), main-thread stalls, engine frames that took long or stopped coming, the
// periodic save sync and its mirrors, taps, errors, the engine's stderr, the page hidden and shown.
// The last MAX events are kept in memory and in localStorage (every 5 s and when the page is hidden), so
// the run before a reload or a killed app can still be read. decisions/2026-12-20-flight-recorder.md.
var flight = (function(){
  var KEY = 'ja2_flight', PREV = 'ja2_flight_prev', MAX = 2500;
  var ev = [], open = {}, dirty = false, last = null, started = Date.now();
  var lastBeat = performance.now(), lastPump = 0, lastTap = 0, visAt = lastBeat, frames = 0, worst = 0;
  var noPump = false, audio = '', prev = null, tapAt = 0, tapX = 0, tapY = 0;
  try {
    var old = localStorage.getItem(KEY);
    if (old && old.length > 400) localStorage.setItem(PREV, old);      // keep the run before this one
    prev = JSON.parse(localStorage.getItem(PREV) || 'null');
  } catch(e){}

  function add(kind, text){
    ev.push([Date.now(), kind, String(text)]);
    if (ev.length > MAX) ev.splice(0, ev.length - MAX);
    dirty = true;
  }
  function save(){
    if (!dirty) return;
    try { localStorage.setItem(KEY, JSON.stringify({ start: started, ev: ev })); dirty = false; } catch(e){}
  }
  function pad(n, w){ return ('000' + n).slice(-w); }
  function fmt(e){
    var d = new Date(e[0]);
    return pad(d.getHours(), 2) + ':' + pad(d.getMinutes(), 2) + ':' + pad(d.getSeconds(), 2) + '.' + pad(d.getMilliseconds(), 3) +
      ' ' + (e[1] + '        ').slice(0, 7) + ' ' + e[2];
  }
  function block(title, run){
    if (!run || !run.ev || !run.ev.length) return title + '\n(nothing recorded)\n';
    return title + ' - started ' + new Date(run.start).toLocaleString() + ', ' + run.ev.length + ' events\n' + run.ev.map(fmt).join('\n') + '\n';
  }

  var FIELDS = ['screen', 'sector', 'level', 'battle', 'ourTurn', 'enemies', 'uiMode', 'laptop', 'mapSel', 'canSave', 'canLoad'];
  function selOf(s){ return (s && s.mercs || []).filter(function(m){ return m.sel; }).map(function(m){ return m.name; }).join('+'); }
  function menuOf(s){ return s && s.touchMenu ? s.touchMenu.mode : null; }
  function onState(s){
    var d = [];
    FIELDS.forEach(function(f){ if (!last || JSON.stringify(last[f]) !== JSON.stringify(s[f])) d.push(f + '=' + JSON.stringify(s[f])); });
    if (!last || menuOf(last) !== menuOf(s)) d.push('menu=' + menuOf(s));
    if (!last || selOf(last) !== selOf(s)) d.push('sel=' + selOf(s));
    last = s;
    if (d.length) add('state', d.join(' '));
  }
  function audioState(){
    try {
      var c = Module.SDL2 && Module.SDL2.audioContext || window.__ja2AudioCtx;
      return c ? c.state : 'none';
    } catch(e){ return '?'; }
  }
  function snapshot(){
    var s = last || {}, n = performance.now();
    add('tick', 'fps=' + Math.round(frames / 5) + ' worst=' + Math.round(worst) + 'ms ' + (s.ourTurn === false ? 'ENEMY' : 'ours') +
      ' ui=' + s.uiMode + ' min=' + s.minute + ' audio=' + audioState() + ' idle=' + (lastTap ? Math.round((n - lastTap) / 1000) + 's' : '-') +
      (Object.keys(open).length ? ' running=' + Object.keys(open).join(',') : ''));
    frames = 0; worst = 0;
    save();
  }
  function running(){ var k = Object.keys(open); return k.length ? ' (running: ' + k.join(', ') + ')' : ''; }

  setInterval(function(){
    var n = performance.now(), gap = n - lastBeat;
    lastBeat = n;
    if (document.hidden || n - visAt < 1500){ if (lastPump) lastPump = n; return; }   // timers sleep while hidden
    if (gap > 1000) add('stall', 'main thread blocked for ' + Math.round(gap) + ' ms' + running());
    if (lastPump){
      var quiet = n - lastPump;
      if (quiet > 1500 && !noPump){ noPump = true; add('nopump', 'no engine frame for ' + Math.round(quiet) + ' ms' + running()); }
    }
    var a = audioState();
    if (a !== audio){ add('audio', audio + ' -> ' + a); audio = a; }
  }, 250);
  setInterval(snapshot, 5000);

  document.addEventListener('visibilitychange', function(){
    visAt = performance.now();
    add('page', document.hidden ? 'hidden' : 'visible');
    if (document.hidden) save();
  });
  addEventListener('pagehide', function(){ add('page', 'pagehide'); save(); });
  addEventListener('error', function(e){ add('error', (e.message || 'error') + ' ' + (e.filename || '') + ':' + (e.lineno || '')); });
  addEventListener('unhandledrejection', function(e){ add('error', 'unhandled rejection: ' + (e.reason && (e.reason.message || e.reason))); });
  // Only what the person did (isTrusted): not the replays controls.js makes. 'up' says how many fingers stay down:
  // a finger that never lifts would leave the touch controls waiting.
  ['touchend', 'touchcancel'].forEach(function(t){
    addEventListener(t, function(e){ if (e.isTrusted) add('up', (t === 'touchcancel' ? 'CANCEL ' : '') + 'fingers left=' + e.touches.length); }, true);
  });
  ['touchstart', 'mousedown'].forEach(function(t){
    addEventListener(t, function(e){
      if (!e.isTrusted) return;
      var n = performance.now(), p = e.touches && e.touches[0] || e, x = Math.round(p.clientX), y = Math.round(p.clientY);
      lastTap = n;
      if (n - tapAt < 400 && Math.abs(x - tapX) < 8 && Math.abs(y - tapY) < 8) return;   // same touch again
      tapAt = n; tapX = x; tapY = y;
      add('tap', x + ',' + y);
    }, true);
  });
  window.addEventListener('ja2state', function(e){ onState(e.detail); });
  add('start', 'page started, ' + (navigator.userAgent.match(/\(([^)]*)\)/) || [])[1]);

  var api = {
    add: add,
    // One engine frame (_ja2_pump_frame) took dt ms.
    frame: function(dt){
      lastPump = performance.now(); frames++;
      if (dt > worst) worst = dt;
      if (noPump){ noPump = false; add('pump', 'engine frames again'); }
      if (dt > 150) add('slow', 'engine frame took ' + Math.round(dt) + ' ms');
    },
    // A piece of work that may block or take long: begin() returns its start, end() notes it when slow.
    begin: function(name){ open[name] = (open[name] || 0) + 1; return performance.now(); },
    end: function(name, t0){
      if (!--open[name]) delete open[name];
      var dt = performance.now() - t0;
      if (dt > 300) add('slow', name + ' took ' + Math.round(dt) + ' ms');
    },
    save: save,
    text: function(){
      save();
      return block('=== Recorder, this run', { start: started, ev: ev }) + '\n' + block('=== Recorder, the run before', prev);
    }
  };
  window.__ja2Flight = api;                            // controls.js notes there what it did with a touch
  return api;
})();

// --- Engine log (options screen) --------------------------------------------------------------------
// ja2.log is read straight from the engine's in-memory filesystem, so it is current to the last line.
// (The first version synced it to IndexedDB and showed settings.html in a frame; during a hang the log
// shown that way held the start-up lines only. decisions/2026-12-14-engine-log-on-options-screen.md.)
var logView = (function(){
  var LOG_PATH = '/userdata/.ja2/ja2.log';
  var box = null, pre = null, title = null, timer = 0;

  function close(){ if (box){ box.remove(); box = null; pre = null; title = null; } }
  // The Clipboard API needs a secure context (https through Tailscale, or localhost);
  // plain http on the LAN falls back to a hidden textarea and execCommand.
  function copyText(text){
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function(ok, fail){
      var ta = document.createElement('textarea'), done = false;
      ta.value = text; ta.readOnly = true;              // readonly: no iOS keyboard
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(ta);
      ta.select(); ta.setSelectionRange(0, text.length);
      try { done = document.execCommand('copy'); } catch(e){}
      ta.remove();
      done ? ok() : fail();
    });
  }
  function say(btn, t, back){
    btn.textContent = t;
    clearTimeout(timer);
    timer = setTimeout(function(){ btn.textContent = back; }, 1500);
  }
  function copy(btn){
    if (!pre) return;
    copyText(pre.textContent).then(function(){ say(btn, 'Copied', 'Copy'); }, function(){ say(btn, 'Copy failed', 'Copy'); });
  }
  function load(){
    var text;
    try { text = new TextDecoder().decode(FS.readFile(LOG_PATH)); }
    catch(e){ text = '(cannot read ' + LOG_PATH + ': ' + (e && e.message || e) + ')'; }
    var lines = text ? text.split('\n').length - 1 : 0;
    title.textContent = 'Log: ' + lines + ' lines, ' + text.length + ' characters, read ' + new Date().toLocaleTimeString();
    pre.textContent = text + '\n' + flight.text();
    pre.scrollTop = pre.scrollHeight;                  // newest lines first in view
  }
  function open(){
    if (box) return;
    box = document.createElement('div');
    box.id = 'ja2-log';
    box.innerHTML = '<div class="head"><span></span><div><button type="button" data-act="refresh">Refresh</button>' +
      '<button type="button" data-act="copy">Copy</button><button type="button" data-act="close">Close</button></div></div><pre></pre>';
    // SDL listens for mouseup on the whole document: a click here is not one for the game.
    box.addEventListener('mouseup', function(e){ e.stopPropagation(); });
    box.querySelector('[data-act="refresh"]').addEventListener('click', load);
    box.querySelector('[data-act="copy"]').addEventListener('click', function(){ copy(this); });
    box.querySelector('[data-act="close"]').addEventListener('click', close);
    title = box.querySelector('.head span');
    pre = box.querySelector('pre');
    document.body.appendChild(box);
    load();
  }
  return { open: open };
})();

