// --- Full screen (options screen, off at first) ----------------------------------------------------------
// iOS keeps its bar with the clock and the battery over a home screen app, whatever the manifest says. On an
// iPad the browser's own full screen hides it; an iPhone has none for pages (and no bar in landscape). A browser
// only allows it in a tap, so a start with it on waits for the first one, and so does the way back from another
// app. Left by the player (iOS has a button and a swipe for it), it stays off until the next start.
// decisions/2026-12-29-full-screen-on-the-ipad.md.
var fullScreen = (function(){
  var KEY = 'ja2_fullscreen', left = false;
  function wanted(){ try { return localStorage.getItem(KEY) === '1'; } catch(e){ return false; } }
  // Also by WebKit's old names: what an iPad's home screen app has is not documented.
  function can(){ return !!(document.fullscreenEnabled || document.webkitFullscreenEnabled); }
  function active(){ return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function failed(e){ left = true; console.warn('[full screen]', e); window.__ja2Toast('Full screen is not possible here', 'err'); scaleSetting.update(); }
  function enter(){
    try {
      var el = document.documentElement;
      var p = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : el.webkitRequestFullscreen();
      if (p) p.catch(failed);
    } catch(e){ failed(e); }
  }
  window.addEventListener('touchend', function(){ if (wanted() && !left && !active() && can()) enter(); }, true);
  function changed(){
    // Gone while the app is still in front: that was the player, not a change to another app.
    if (!active()) setTimeout(function(){ if (!active() && document.visibilityState === 'visible') left = true; scaleSetting.update(); }, 600);
    scaleSetting.update();
  }
  document.addEventListener('fullscreenchange', changed);
  document.addEventListener('webkitfullscreenchange', changed);
  document.addEventListener('webkitfullscreenerror', function(){ if (!document.documentElement.requestFullscreen) failed('webkitfullscreenerror'); });
  document.addEventListener('visibilitychange', function(){ if (document.hidden && active()) left = false; });
  return {
    // Not where the app fills the screen already (Android, from the home screen). iOS says so too, with its bar on
    // the screen (https://bugs.webkit.org/show_bug.cgi?id=264218); only there navigator.standalone exists.
    offered: function(){
      return navigator.maxTouchPoints > 0 && can() &&
        (active() || navigator.standalone !== undefined || !matchMedia('(display-mode: fullscreen)').matches);
    },
    // For the log: what this browser says about it.
    info: function(){
      return 'full screen ' + !!document.fullscreenEnabled + '/' + !!document.webkitFullscreenEnabled + ', standalone ' + navigator.standalone +
        ', display-mode fullscreen ' + matchMedia('(display-mode: fullscreen)').matches +
        ', window ' + innerWidth + 'x' + innerHeight + ', screen ' + screen.width + 'x' + screen.height;
    },
    on: function(){ return wanted() && !left; },
    set: function(on){
      try { if (on) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch(e){}
      left = false;
      if (on && !active()) enter();
      if (!on && active()){
        if (document.exitFullscreen) document.exitFullscreen().catch(function(){}); else document.webkitExitFullscreen();
      }
    }
  };
})();

// --- Aim at both levels (options screen, on at first) -----------------------------------------------------
// From a roof, shots and throws reach the ground without Level, and from the ground a roof (ja2_aim_any_level,
// Soldier_Find.cc). Off: only the level shown, as in the original. decisions/2026-12-30-shoot-at-the-other-level.md.
var aimSetting = (function(){
  var KEY = 'ja2_aim', both = true, told = true;       // the engine starts with it on
  try { both = localStorage.getItem(KEY) !== 'shown'; } catch(e){}
  function supported(){ return !!(window.Module && typeof Module._ja2_aim_any_level === 'function'); }
  function tell(){
    if (told === both || !window.__ja2Booted || !supported()) return;
    Module._ja2_aim_any_level(both ? 1 : 0);
    told = both;
  }
  window.addEventListener('ja2state', tell);
  return {
    supported: supported,
    both: function(){ return both; },
    set: function(v){
      both = !!v;
      try { if (both) localStorage.removeItem(KEY); else localStorage.setItem(KEY, 'shown'); } catch(e){}
      tell();
    }
  };
})();

// --- Size settings (options screen) -----------------------------------------------------------------
// Map: picks the ?scale factor for the next start: the engine takes its resolution from ja2.json at boot
// only, so a change shows after a restart. Offers the factors this display can use (windowRes() never
// goes below 640x480, in landscape as the app runs), one more if that gets clearly closer to the
// largest possible (windowRes() caps it there), and the stored one if ?scale set another.
// Controls: the panel, our buttons and the engine's menus (controlsSize, page/resolution.js), at once.
var scaleSetting = (function(){
  var OPTIONS = 18;                                    // ScreenIDs.h OPTIONS_SCREEN
  var FACTORS = [1, 1.25, 1.5, 1.75, 2];
  var box = null, row = null, sizeRow = null, touchRow = null, aimRow = null, choices = null, note = null, noteTimer = 0;

  function render(){
    var vw = window.innerWidth, vh = window.innerHeight;
    var max = Math.min(Math.max(vw, vh) / 640, Math.min(vw, vh) / 480);
    var list = FACTORS.filter(function(f){ return f === 1 || f <= max + 0.005; });
    var next = FACTORS[list.length];
    if (next && max - list[list.length - 1] > 0.1) list.push(next);
    row.innerHTML = '<span>Map</span>' + factors(list, uiScale(), 'scale');
    row.hidden = list.length < 2;                      // a phone has no choice
    renderSize();
  }
  // cur: the one in use, marked. Above the biggest it is that one, the display has no room for more.
  function factors(list, cur, name){
    cur = Math.min(cur, list[list.length - 1]);
    if (list.indexOf(cur) < 0) list.push(cur), list.sort(function(a, b){ return a - b; });
    return list.map(function(f){
      return '<button type="button" class="px-key word' + (f === cur ? ' on' : '') + '" data-' + name + '="' + f + '">' + f + '×</button>';
    }).join('');
  }
  // Up to 1.5x on every screen: the menus and buttons have room for it, the panel gets as wide as the window at most.
  // Beside the side panel no more, there the buttons cover enough of the map.
  function renderSize(){
    var long = Math.max(window.innerWidth, window.innerHeight), side = sidePanel.sideScreen(GAME_SCREEN);
    var list = FACTORS.filter(function(f){ return f <= 1.5 || !side && f * 640 <= long * 1.1; });
    sizeRow.innerHTML = '<span>Controls</span>' + factors(list, controlsSize.get(), 'controls');
  }
  function renderTouch(){
    var C = window.__ja2Controls, on = !!(C && C.touch && C.original);
    touchRow.hidden = !on;
    if (!on) return;
    var orig = C.original();
    touchRow.innerHTML = '<span>Touch</span>' +
      '<button type="button" class="px-key word' + (orig ? '' : ' on') + '" data-touch="gestures">Gestures</button>' +
      '<button type="button" class="px-key word' + (orig ? ' on' : '') + '" data-touch="original">Original</button>';
  }
  function renderAim(){
    aimRow.hidden = !aimSetting.supported();
    choices.hidden = aimRow.hidden && touchRow.hidden;
    var both = aimSetting.both();
    aimRow.innerHTML = '<span>Aim at</span>' +
      '<button type="button" class="px-key word' + (both ? ' on' : '') + '" data-aim="both">Both levels</button>' +
      '<button type="button" class="px-key word' + (both ? '' : ' on') + '" data-aim="shown">Level shown</button>';
  }
  function renderFull(){
    var b = box.querySelector('[data-act="full"]');
    b.hidden = !fullScreen.offered();
    b.classList.toggle('on', fullScreen.on());
  }
  // The releases; marked while one waits that the player did not want yet.
  function renderNew(){
    var b = box.querySelector('[data-act="new"]'), waiting = whatsNew.waiting();
    b.textContent = waiting ? 'Update' : 'What\u2019s new';
    b.classList.toggle('on', waiting);
  }
  // What a choice means, for a while after it: the box is over the game's options, so it stays small otherwise.
  function say(text){
    note.textContent = text; note.hidden = false;
    clearTimeout(noteTimer);
    noteTimer = setTimeout(function(){ note.hidden = true; }, 7000);
  }
  function choose(f){
    try { localStorage.setItem('ja2_scale', String(f)); } catch(e){}
    // A ?scale in the address would set the old value again when the page reloads.
    if (/[?&]scale=/.test(location.search)){
      var q = location.search.replace(/([?&])scale=[^&]*&?/, '$1').replace(/[?&]$/, '');
      try { history.replaceState(history.state, '', location.pathname + q + location.hash); } catch(e){}
    }
    render();
    say('The size of the map on the battlefield: 1× shows the most of it. Takes effect after a restart: Quit on the main menu and tap Play again, or close and reopen the app.');
  }
  function chooseSize(f){
    controlsSize.set(f);
    if (/[?&]controls=/.test(location.search)){          // as above
      var q = location.search.replace(/([?&])controls=[^&]*&?/, '$1').replace(/[?&]$/, '');
      try { history.replaceState(history.state, '', location.pathname + q + location.hash); } catch(e){}
    }
    layoutCanvas();
    renderSize();
    say('The size of the panel, the buttons and the menus on the battlefield. The map stays as it is.');
  }
  function chooseTouch(orig){
    window.__ja2Controls.original(orig);
    renderTouch();
    say(orig
      ? 'Stracciatella\u2019s own touch controls: a tap opens its menu (Do, Run, Item, Aim, Mode, X), a drag moves the pointer.'
      : 'Tap to choose, tap again to do it, hold to use what is there. Two fingers: the next tap is a right click.');
  }
  function chooseAim(both){
    aimSetting.set(both);
    renderAim();
    say(both
      ? 'From a roof you shoot and throw down to the ground, and from the ground up to a roof, without Level.'
      : 'Shots and throws stay on the level you look at, as in the original. Level (Tab) changes it.');
  }
  function build(){
    box = document.createElement('div');
    box.id = 'ja2-scale'; box.className = 'px-big px-metal px-dark px-text'; box.hidden = true;
    row = document.createElement('div');
    row.className = 'row';
    sizeRow = document.createElement('div');
    sizeRow.className = 'row';
    note = document.createElement('div');
    note.className = 'note'; note.hidden = true;
    var line = document.createElement('div');          // the sizes, which game data (ownZip), the releases (whatsNew), the log (logView) mid-game
    line.className = 'line';
    line.appendChild(row); line.appendChild(sizeRow);
    line.insertAdjacentHTML('beforeend', '<div class="acts"><button type="button" class="px-key word" data-act="full" hidden>Full screen</button><button type="button" class="px-key word" data-act="data">Game data</button>' +
      '<button type="button" class="px-key word" data-act="new"></button><button type="button" class="px-key word" data-act="log">Log</button></div>');
    box.appendChild(line);
    choices = document.createElement('div');           // the two below; on a phone a box of their own
    choices.className = 'choices';
    // Which touch controls (controls.js): the gestures, or Stracciatella's own with its menu. At once.
    touchRow = document.createElement('div');
    touchRow.className = 'row';
    choices.appendChild(touchRow);
    aimRow = document.createElement('div');            // shots and throws at the other level (aimSetting). At once.
    aimRow.className = 'row';
    choices.appendChild(aimRow);
    box.appendChild(choices); box.appendChild(note);
    document.body.appendChild(box);
    // SDL listens for mouseup on the whole document: a click here is not one for the game.
    box.addEventListener('mouseup', function(e){ e.stopPropagation(); });
    box.addEventListener('click', function(e){
      var b = e.target.closest && e.target.closest('button');
      if (!b) return;
      b.blur();                                        // Space/Enter belong to the game, not this button
      if (b.dataset.act === 'log') logView.open();
      else if (b.dataset.act === 'data') ownZip.dialog();
      else if (b.dataset.act === 'new') whatsNew.dialog();
      else if (b.dataset.act === 'full'){
        fullScreen.set(!fullScreen.on());
        renderFull();
        if (fullScreen.on()) say('Hides the bar with the clock. Tap here again to leave it. The game fits the screen exactly after a restart.');
      }
      else if (b.dataset.touch) chooseTouch(b.dataset.touch === 'original');
      else if (b.dataset.aim) chooseAim(b.dataset.aim === 'both');
      else if (b.dataset.controls) chooseSize(+b.dataset.controls);
      else choose(+b.dataset.scale);
    });
  }
  return {
    update: function(){
      if (!box) build();
      var show = !!window.__ja2Booted && window.__ja2Screen === OPTIONS;
      if (show && box.hidden){ render(); renderTouch(); renderAim(); note.hidden = true; }
      if (show){ renderFull(); renderNew(); }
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

  var FIELDS = ['screen', 'sector', 'level', 'battle', 'ourTurn', 'enemies', 'uiMode', 'lock', 'laptop', 'mapSel', 'canSave', 'canLoad'];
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
  add('start', 'page started, ' + (navigator.userAgent.match(/\(([^)]*)\)/) || [])[1] + ', ' + fullScreen.info());

  var api = {
    add: add,
    // One engine frame (_ja2_pump_frame) took dt ms.
    frame: function(dt){
      lastPump = performance.now(); frames++;
      if (dt > worst) worst = dt;
      if (noPump){ noPump = false; add('pump', 'engine frames again'); }
      if (dt > 150) add('slow', 'engine frame took ' + Math.round(dt) + ' ms');
    },
    // The page itself stops the frames, or lets them go on (__ja2Hold): none missing until the next one.
    hold: function(on){
      lastPump = 0; noPump = false;
      add('hold', on ? 'the game waits, the guide is open' : 'the game goes on');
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

// --- Restart, and what is stuck -----------------------------------------------------------------------
// decisions/2026-12-29-clock-cursor-freeze.md. Restart: the page is loaded again (the game data stays in the
// browser, so it takes seconds), and the quick save is loaded from the main menu without a tap.
var RESUME = 'ja2_resume';
var resuming = false;                                   // the note stays until the game runs: "Try again" loads the page once more
try { resuming = sessionStorage.getItem(RESUME) === 'quick'; } catch(e){}
function quickSaveTime(){ try { return FS.stat('/userdata/.ja2/SavedGames/QuickSave.sav').mtime; } catch(e){ return null; } }
window.__ja2Restart = function(why){
  var gone = false;
  function go(){
    if (gone) return;
    gone = true;
    flight.save();
    location.reload();
  }
  flight.add('restart', why || 'asked for');
  try { sessionStorage.setItem(RESUME, 'quick'); } catch(e){}
  // A quick save made just now may still be in memory only. With a broken engine the flush may never end.
  setTimeout(go, 2500);
  try { syncSaves(go); } catch(e){ go(); }
};
// After a restart: loads the quick save as soon as the main menu takes it.
function resumeQuickSave(){
  if (!resuming) return;
  resuming = false;
  try { sessionStorage.removeItem(RESUME); } catch(e){}   // before the quick load: one that crashes is not tried again
  var menuAt = 0;
  (function next(){
    if (window.__ja2Screen !== 15 || !Module._ja2_quick_load){
      if (menuAt) return;                               // the player was faster
      setTimeout(next, 100); return;
    }
    menuAt = menuAt || performance.now();
    if (!quickSaveTime()){ window.__ja2Toast('There is no quick save to load'); return; }
    var r = Module._ja2_quick_load();
    if (r === 2){
      flight.add('restart', 'the quick save is incomplete');
      window.__ja2Toast('The quick save is incomplete and cannot be loaded. Load another savegame', 'err');
      return;
    }
    if (r){ flight.add('restart', 'quick load after ' + Math.round(performance.now() - menuAt) + ' ms in the main menu'); return; }
    if (performance.now() - menuAt < 5000){ setTimeout(next, 100); return; }
    flight.add('restart', 'quick load refused');
    window.__ja2Toast('The quick save could not be loaded', 'err');
  })();
}

// Watches for a game that has stopped although its frames go on: the clock cursor (state.lock) or the fade
// before a load, with nothing changing in what the engine waits for (ja2_diag). Notes it in the recorder with
// everything ja2_diag knows, and offers the restart.
(function(){
  var FADE = 13, NOTE_MS = 5000, OFFER_MS = 12000, EVERY_MS = 500;
  var sig = '', since = 0, noted = false, bar = null, dismissed = false;
  function hide(){ if (bar){ bar.remove(); bar = null; } }
  function offer(){
    if (bar || dismissed) return;
    var t = quickSaveTime();
    bar = document.createElement('div');
    bar.id = 'ja2-stuck'; bar.className = 'px-big px-metal px-dark px-text';
    bar.innerHTML = '<span></span><button type="button" class="px-key word on" data-act="restart"></button><button type="button" class="px-key word" data-act="wait">Wait</button>';
    bar.children[0].textContent = 'The game seems to be stuck.';
    bar.children[1].textContent = t ? 'Restart and load the quick save (' + t.toLocaleString([], { weekday:'short', hour:'2-digit', minute:'2-digit' }) + ')' : 'Restart';
    bar.addEventListener('click', function(e){
      var act = e.target.getAttribute('data-act');
      if (act === 'restart'){ bar.children[1].textContent = 'Restarting…'; window.__ja2Restart('stuck'); }
      if (act === 'wait'){ dismissed = true; hide(); }
    });
    ['mousedown', 'mouseup', 'touchstart', 'touchend'].forEach(function(n){ bar.addEventListener(n, function(e){ e.stopPropagation(); }); });
    document.body.appendChild(bar);
  }
  function reset(){ if (noted) flight.add('unstuck', 'after ' + Math.round((performance.now() - since) / 1000) + ' s'); sig = ''; since = 0; noted = dismissed = false; hide(); }
  setInterval(function(){
    var s = window.__ja2GameState, M = window.Module;
    if (document.hidden || !window.__ja2Booted || !s || !M._ja2_diag) return;
    if (pumpHeld){ if (since) since += EVERY_MS; return; }   // the guide is open: that time does not count
    // Someone talks: the game may be waiting for the player's tap.
    if (!(s.lock && !s.talking) && s.screen !== FADE){ if (since) reset(); return; }
    var d;
    try { M._ja2_diag(); d = JSON.parse(window.__ja2Diag); } catch(e){ return; }
    var full = window.__ja2Diag;
    ['clock', 'lockAge', 'aiSince', 'released'].forEach(function(k){ delete d[k]; });
    var now = performance.now(), sg = JSON.stringify(d);
    if (sg !== sig){ if (noted) reset(); sig = sg; since = now; return; }
    if (now - since > NOTE_MS && !noted){ noted = true; flight.add('stuck', full); flight.save(); }
    if (now - since > OFFER_MS) offer();
  }, EVERY_MS);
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
    box.id = 'ja2-log'; box.className = 'px-big';
    box.innerHTML = '<div class="head px-metal px-dark px-text"><span></span><div><button type="button" class="px-key word" data-act="refresh">Refresh</button>' +
      '<button type="button" class="px-key word" data-act="copy">Copy</button><button type="button" class="px-key word" data-act="close">Close</button></div></div><pre></pre>';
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

