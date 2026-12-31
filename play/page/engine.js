// The engine's memory, made here instead of in ja2.js. The build asks for 512 MB that may grow to 4 GB,
// and shared memory cannot move, so WebKit reserves the whole maximum up front. On the iPad that
// failed on a reload after other apps had run ("RangeError: Out of memory"), and the start hung at
// "Waiting for: engine": the old page's reservation was not given back yet. The game stays at 512 MB
// (tests: savegames, sectors, laptop), so 1 GB is plenty. If even that fails, wait a moment and try
// smaller maximums, down to no growth at all. decisions/2026-12-20-engine-memory-maximum.md.
var ENGINE_MEM_MB = 512, ENGINE_MEM_MAX_MB = [1024, 768, 512];
function withEngineMemory(go, fail){
  var tries = 0, last = null;
  (function attempt(){
    for (var i = 0; i < ENGINE_MEM_MAX_MB.length; i++){
      try {
        Module.wasmMemory = new WebAssembly.Memory({ initial: ENGINE_MEM_MB * 16, maximum: ENGINE_MEM_MAX_MB[i] * 16, shared: true });
        if (tries || i) console.warn('[boot] engine memory: maximum ' + ENGINE_MEM_MAX_MB[i] + ' MB after ' + (tries + 1) + ' rounds', last);
        return go();
      } catch(e){
        last = e;
        if (!(e instanceof RangeError)){ delete Module.wasmMemory; return go(); }   // ja2.js tries its own
      }
    }
    if (++tries < 6) return setTimeout(attempt, 500 * tries);
    console.error('[boot] no memory for the engine', last);
    boot.error(last && last.message);
    fail(last);
  })();
}
var Module = {
  // ja2.wasm, ja2.data AND the pthread-worker ja2.js resolve through locateFile → versioned dir.
  // Only the engine's own files: the hosted ja2-gamedata.data (file_packager also calls locateFile)
  // lives at the site root, and prefixing it 404s → stuck on "Loading game data…".
  locateFile: function(path){ return /^ja2\.(js|wasm|data)$/.test(path) ? __ENGINE_DIR + path : path; },
  canvas: document.getElementById('canvas'),
  arguments: /[?&]editor\b/.test(location.search) ? ['-editor'] : [],
  print: function(t){ console.log(t); },
  printErr: function(t){ console.warn(t); flight.add('stderr', String(t).slice(0, 200)); if (/error|fail|abort/i.test(t)) boot.error(t); },
  setStatus: function(t){ setLoading(t); },
  monitorRunDependencies: function(n){ boot.deps(n); },
  preRun: [presetAudioContext, function(){
    // Persistent home: config (~/.ja2), ja2.json, savegames all live here.
    ENV.HOME = '/userdata';
    ENV.TMPDIR = '/userdata/.ja2'; // ja2.log lands here → visible in launcher Logs tab, persisted
    FS.mkdir('/userdata');
    FS.mount(IDBFS, {}, '/userdata');
    addRunDependency('idbfs-restore');
    boot.wait('saves', 'saved games', true);
    restoreSaves(function(){
      try { FS.mkdir('/userdata/.ja2'); } catch(e){}
      // The engine's per-session temp dir (TMPDIR below → /userdata/.ja2/ja2-stracciatella-XXXX) is
      // only removed on a clean Quit; closing the tab leaves it, and IDBFS then persists and restores
      // every old one forever. Nothing in them survives a session by design - clear them at boot.
      try { FS.readdir('/userdata/.ja2').forEach(function(n){
        if (n.indexOf('ja2-stracciatella-') === 0) rmTree('/userdata/.ja2/' + n); }); } catch(e){}
      (async function(){
        // Merge any launcher-written config.
        var cfg = {};
        try {
          var txt = new TextDecoder().decode(FS.readFile('/userdata/.ja2/ja2.json'))
                      .replace(/^\s*\/\/.*$/gm, '');           // ja2.json allows // comments
          cfg = JSON.parse(txt);
        } catch(e){}

        // Data source: ?src=local mounts the player's own JA2 folder; otherwise
        // the bundled sample package supplies /game/gamedata.
        var srcLocal = /[?&]src=local\b/.test(location.search);
        var srcCloud = /[?&]src=cloud\b/.test(location.search);
        if (srcLocal || srcCloud){
          try {
            var meta = srcCloud ? await mountCloudData() : await mountOwnDataFolder();
            cfg.game_dir = '/owndata';
            if (meta && meta.resversion) cfg.resversion = meta.resversion;
            // Wire saves <-> the engine so saved games persist. IDBFS is already loaded here (we're
            // inside restoreSaves' callback), so no reconcile race. Cloud mirrors to S3; local
            // mirrors to the ja2-web-saves folder on disk (needs the read-write grant).
            if (srcCloud){ try { await setupCloudSaves(); } catch(e){ console.warn('[cloud-saves] setup skipped', e); } }
            else { try { await setupFolderSaves(window.__ja2Dir); } catch(e){ console.warn('[saves] setup skipped', e); } }
          } catch(e){
            console.error((srcCloud?'cloud':'own')+'-data mount failed', e);
            statusEl.classList.remove('hide', 'indet');
            statusEl.classList.add('err');
            if (ldStatusEl) ldStatusEl.textContent = srcCloud ? 'Could not load your Cloud Locker' : 'Could not read your JA2 folder';
            subEl.textContent = (e && e.message || e) + ' - returning to the chooser…';
            setTimeout(function(){ location.href = 'launcher.html'; }, 2600);
            return;   // leave idbfs-restore held: never half-boot with no data
          }
        } else if (!cfg.game_dir || cfg.game_dir === '/owndata' || cfg.game_dir.indexOf('/some/place') === 0){
          // bundled sample (default). Reset a stale /owndata from a prior local run.
          cfg.game_dir = '/game/gamedata';
        }
        if (!srcLocal && !srcCloud){
          // The bundled package decides the language, not a resversion left in ja2.json by
          // settings.html or an earlier package (decisions/2026-12-20-german-edition.md).
          cfg.resversion = window.__ja2PackageResversion || 'ENGLISH';
          if (__macBackup) boot.wait('saves', 'saves on the Mac', true);
          try { await setupMacSaves(); } catch(e){ console.warn('[mac-saves] setup skipped', e); }
        }

        cfg.res = computeStartResolution();
        // JA2's default "PERFECT" (pixel-perfect) scaling hard-errors when the
        // game resolution exceeds the desktop/display size - which our auto-res
        // routinely does. LINEAR scales any size cleanly, so it's the browser default.
        // PERFECT also throws at boot whenever the game resolution exceeds the screen size (small
        // screens, zoomed pages, ?res=WxH) - never usable reliably here, so it maps to LINEAR too.
        if (!cfg.scaling || cfg.scaling === 'PERFECT') cfg.scaling = 'LINEAR';
        FS.writeFile('/userdata/.ja2/ja2.json', JSON.stringify(cfg, null, 2));
        console.log('ja2 start:', cfg.game_dir, cfg.res, cfg.resversion || 'ENGLISH');
        boot.done('saves');
        removeRunDependency('idbfs-restore');
      })();
    });
  }],
  onRuntimeInitialized: function(){},
  // A clean quit (the Quit menu, the window-close/SDL_QUIT event, or the game
  // calling exit()) tears the runtime down. The page flushes the saves and shows a closing
  // screen; "Play again" there reloads. It does not reload by itself (decisions/
  // 2026-12-20-play-button-and-no-restart-on-quit.md). onAbort (a fatal error) is handled
  // separately below.
  onExit: function(){ endGame('quit'); },
  onAbort: function(what){
    boot.end();
    statusEl.classList.remove('hide', 'indet');
    statusEl.classList.add('err');
    var haveData = false;
    try { FS.stat('/game/gamedata/data'); haveData = true; } catch(e){}
    try { FS.stat('/owndata/data'); haveData = true; } catch(e){}
    if (ldStatusEl) ldStatusEl.textContent = haveData ? 'Aborted' : 'Game data not found';
    subEl.textContent = haveData
      ? String(what || 'an unexpected error occurred')
      : 'The JA2 Data/*.slf archives could not be loaded.';
  }
};

// The game has quit. Flush the saves, then show the closing screen with a "Play again" button
// that reloads the page (the runtime is gone; a new start needs a new page). No reload by itself,
// so a quit stays a quit.
var _ended = false;
function endGame(reason){
  if (_ended) return;
  _ended = true;
  try { localStorage.setItem('ja2_last_exit', reason); localStorage.removeItem('ja2_alive'); } catch(e){}
  try { syncSaves(function(){ show(); }); } catch(e){ show(); }
  function show(){
    statusEl.classList.remove('hide', 'indet', 'err');
    if (ldFillEl) ldFillEl.style.width = '100%';
    if (ldStatusEl) ldStatusEl.textContent = 'Game ended';
    subEl.textContent = 'Your saved games are kept. You can close the app now.';
    showPlayButton('Play again', function(){ location.reload(); });
  }
}

// The Play button on the loading screen. One tap starts the game and its sound: the browser lets
// audio start only after a touch on the page, and the game's music begins with its first frame.
function showPlayButton(label, onTap){
  var b = document.getElementById('ld-play');
  b.textContent = label;
  b.hidden = false;
  b.onclick = function(){ b.hidden = true; b.onclick = null; onTap(); };
}

// Flush saves/config to IndexedDB. Called on interval, tab-hide, and by the game after saves
// (SaveLoadGame.cc). A failed flush (e.g. storage quota full) means saves exist only in memory and
// vanish on reload - say so on screen instead of swallowing it.
function rmTree(p){
  try { if (!FS.isDir(FS.stat(p).mode)){ FS.unlink(p); return; } } catch(e){ return; }
  FS.readdir(p).forEach(function(n){ if (n !== '.' && n !== '..') rmTree(p + '/' + n); });
  try { FS.rmdir(p); } catch(e){}
}
// IDBFS opens its database once and keeps the connection in IDBFS.dbs for good. iPadOS closes it
// while the page is in the background (seen after other apps played a video), and every flush after
// that failed. So a failed flush drops the connection and tries once more with a new one.
// A flush makes the storage equal to the folder in memory: what is not here is deleted there. So none
// before the game runs, which it only does once the storage has been read (restoreSaves), and none at all
// when that failed. A second window that finds the game open already never runs, and leaves the savegames
// of the first one alone. decisions/2026-12-31-no-flush-before-the-savegames-are-read.md.
var savesUnread = null;                                 // why they could not be read, once the player plays without them
function syncSaves(cb){
  if (!window.__ja2Booted) return cb(null);
  if (savesUnread) return cb(savesUnread);
  FS.syncfs(false, function(err){
    if (!err) return cb(null);
    console.warn('[saves] flush failed, reopening the database', err);
    dropSavesDb();
    try { FS.syncfs(false, cb); } catch(e){ cb(e); }
  });
}
function dropSavesDb(){ try { for (var k in IDBFS.dbs) try { IDBFS.dbs[k].close(); } catch(e){} IDBFS.dbs = {}; } catch(e){} }
function syncError(err){ return err && (err.message || err.name || (err.target && err.target.error && err.target.error.message)) || String(err); }
// The storage's files into memory, at the start; go() when they are all there. A failed read is tried once
// more with a new connection. If that fails too, the player decides: load the page again, or play without them.
function restoreSaves(go){
  FS.syncfs(true, function(err){
    if (!err) return go();
    console.warn('[saves] could not be read, once more with a new connection', err);
    dropSavesDb();
    setTimeout(function(){ FS.syncfs(true, function(err){ if (err) ask(err); else go(); }); }, 500);
  });
  function ask(err){
    console.error('[saves] could not be read', err);
    var without = document.getElementById('ld-older');
    var alive = setInterval(boot.progress, 5000);       // not a start that hangs: the watch would load the page again
    statusEl.classList.remove('hide', 'indet');
    statusEl.classList.add('err');                      // keeps the text until the answer (boot.js)
    ldStatusEl.textContent = 'Your savegames could not be read';
    subEl.textContent = 'They are still there: try again. If you play without them, nothing new is kept in this browser. (' + syncError(err) + ')';
    showPlayButton('Try again', function(){ location.reload(); });
    without.textContent = 'Play without them';
    without.hidden = false;
    without.onclick = function(){
      clearInterval(alive);
      savesUnread = err;
      document.getElementById('ld-play').hidden = without.hidden = true;
      statusEl.classList.remove('err');
      statusEl.classList.add('indet');
      ldStatusEl.textContent = 'Starting the game…';
      subEl.textContent = '';
      go();
    };
  }
}
var _syncWarned = false;
function onSyncDone(err){
  if (!err || _syncWarned) return;
  _syncWarned = true;
  console.error('[saves] could not write to browser storage', err);
  var d = document.createElement('div');
  d.textContent = savesUnread ? 'Your savegames could not be read at the start, so nothing is kept in this browser until you load the page again. Keep new savegames with Export on the main menu. Tap to hide.'
    : 'Saving to browser storage failed (' + syncError(err) + ') - saves made now may be lost on reload. Tap to hide; the next save tries again.';
  d.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99;padding:8px 12px;background:#7a1c12;color:#fff;font:14px sans-serif;text-align:center';
  d.onclick = function(){ d.remove(); _syncWarned = !!savesUnread; };   // that one is said once
  document.body.appendChild(d);
}
// Ask the browser not to evict IndexedDB (saves) under storage pressure. Chrome grants silently.
try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch(e){}
// Each piece is timed for the flight recorder: a sync that blocks the page for seconds would look like a hang.
function timedSync(name, run){
  var t0 = flight.begin(name), done = function(){ flight.end(name, t0); };
  try { Promise.resolve(run()).then(done, done); } catch(e){ done(); }
}
window.__ja2Sync = function(){
  var t0 = flight.begin('sync'), done = function(err){ flight.end('sync', t0); onSyncDone(err); };
  try { syncSaves(done); } catch(e){ flight.end('sync', t0); }
  timedSync('mirror-folder', mirrorSavesToFolder);
  timedSync('mirror-cloud', mirrorSavesToCloud);
  timedSync('mirror-mac', mirrorSavesToMac);
};
setInterval(window.__ja2Sync, 15000);
document.addEventListener('visibilitychange', function(){
  if (document.visibilityState === 'hidden') window.__ja2Sync();
});
addEventListener('pagehide', function(){ window.__ja2Sync(); try { localStorage.removeItem('ja2_alive'); } catch(e){} });

// Web Audio needs a user gesture to start. Audio here is owned by SDL2's
// emscripten driver (miniaudio is used only as a codec, with MA_NO_DEVICE_IO),
// so the SDL2 AudioContext is the only one to resume.
// Stopped audio stops the game too: a merc's quote ends only when its sound has played, and the
// enemy encounter window waits for that quote (Strategic_Movement.cc, Dialogue_Control.cc). After an
// app switch the iPad left the context "interrupted", and taps never resumed it: controls.js takes
// the touches, so no click came, and only "suspended" was resumed. The squad arrived, the clock
// stopped, and the window never came. So: every state but running and closed, on touches and
// pointers too (capture: before controls.js), and when the page is shown again.
// decisions/2026-12-20-resume-audio-after-app-switch.md.
function resumeAudio(){
  function wake(ctx){ if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(function(){}); }
  try {
    var ctx = Module.SDL2 && Module.SDL2.audioContext;
    if (ctx){ clampDestChannels(ctx); wake(ctx); }
    // AudioWorklet backend (default): the engine exposes its context here.
    wake(window.__ja2AudioCtx);
  } catch(e){}
}
['click', 'keydown', 'touchend', 'pointerup', 'mousedown'].forEach(function(t){ addEventListener(t, resumeAudio, true); });
document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'visible') resumeAudio(); });
addEventListener('pageshow', resumeAudio);

// ---- Main-loop pump (CS-Web pattern) ----
// MessageChannel messages are not throttled in hidden tabs; RAF paces us to
// vsync when visible. The C++ side self-limits game cycles to 144Hz.
var pumpStarted = false;
window.__pumpErrors = 0;
// The guide covers the game, so the game waits while it is open (guide.js): no frames, nothing happens, and the
// device rests. The engine does not count the time without frames (UpdateJA2Clock). Sounds that play play on.
// decisions/2026-12-31-the-game-waits-while-the-guide-is-open.md.
var pumpHeld = false, pumpAgain = null;
window.__ja2Hold = function(on){
  if (pumpHeld === !!on) return;
  pumpHeld = !!on;
  flight.hold(pumpHeld);
  if (!pumpHeld && pumpAgain) pumpAgain();
};
function startPump(){
  if (pumpStarted) return;
  pumpStarted = true;
  statusEl.classList.add('hide');   // fade the themed loading overlay out
  var mc = new MessageChannel();
  var scheduled = false;
  var frames = 0, lastT = performance.now();
  var fpsEl = document.getElementById('fps');
  function scheduleNext(){
    if (scheduled || pumpHeld) return;
    scheduled = true;
    // Visible: pace to vsync via RAF. Hidden: RAF is throttled/stopped by the
    // browser, so drive via MessageChannel - but cap to ~120Hz with a timer so
    // a backgrounded tab keeps running without pinning a CPU core (RAF would
    // give 0fps; a bare postMessage loop gave ~200k fps).
    if (document.hidden) setTimeout(function(){ mc.port2.postMessage(0); }, 8);
    else requestAnimationFrame(function(){ mc.port2.postMessage(0); });
  }
  // ?perf: rolling frame-time stats over the last 600 pump calls, exposed as
  // window.__ja2FrameStats = {n, avg, p95, max} (ms). Zero cost when absent.
  var perfOn = /[?&]perf\b/.test(location.search);
  var perfBuf = perfOn ? [] : null;
  function perfRecord(dt){
    perfBuf.push(dt);
    if (perfBuf.length > 600) perfBuf.shift();
    var s = perfBuf.slice().sort(function(a,b){ return a-b; });
    var sum = 0; for (var i = 0; i < s.length; i++) sum += s[i];
    window.__ja2FrameStats = {
      n: s.length,
      avg: +(sum / s.length).toFixed(3),
      p95: +s[Math.floor(s.length * 0.95)].toFixed(3),
      max: +s[s.length - 1].toFixed(3),
    };
  }
  pumpAgain = scheduleNext;
  mc.port1.onmessage = function(){
    scheduled = false;
    if (pumpHeld) return;             // asked for before the guide opened; __ja2Hold(false) goes on
    try {
      var t0 = performance.now();
      Module._ja2_pump_frame();
      window.__ja2Frame = (window.__ja2Frame || 0) + 1;   // frames the engine has run (controls.js, afterFrames)
      var dt = performance.now() - t0;
      flight.frame(dt);
      if (perfOn) perfRecord(dt);
    }
    catch(e){
      // The game called exit() (Quit menu / SDL_QUIT). Emscripten unwinds the
      // pump call with an ExitStatus.
      if (e && (e.name === 'ExitStatus' || /ExitStatus/.test(String(e)))){
        pumpAgain = null;
        endGame('exit');
        return; // stop pumping; endGame shows the closing screen
      }
      if (++window.__pumpErrors > 3){
        // Don't silently reload to the main menu (that looks like the game "resetting" and hides the
        // cause): stop and say what happened. Saves already flushed are safe.
        pumpAgain = null;
        console.error('pump stopped after repeated errors', e);
        try { window.__ja2Sync(); } catch(_){}
        statusEl.classList.remove('hide', 'indet');
        statusEl.classList.add('err');
        if (ldStatusEl) ldStatusEl.textContent = 'The game hit an error and stopped';
        subEl.textContent = String(e && e.message || e) + ' - reload the page to continue from your last save.';
        return; // do not reschedule
      }
      console.error('pump error', e);
    }
    frames++;
    var now = performance.now();
    if (now - lastT > 1000){
      fpsEl.textContent = frames + ' fps';
      frames = 0; lastT = now;
    }
    scheduleNext();
  };
  mc.port2.postMessage(0);
}

// The game calls Module.onGameReady from MainLoop() once init succeeded;
// only then is it safe to pump. If main() bails early we show its error.
// ja2_alive stays set while the game runs and is cleared on pagehide. Still set at the next boot means
// the page died without unloading - on iPadOS usually the tab being killed for using too much memory.
// The loading screen then waits for a tap on Play before the pump starts (?autoplay skips that, for
// tests and ?dev): the tap lets the audio start, and the game's music begins with its first frame.
Module.onGameReady = function(){
  window.__ja2Booted = true; boot.end(true); layoutCanvas();
  if (__ja2Missing.length) return __ja2ShowMissing();   // controls.js, found missing while the engine loaded
  if (resuming || /[?&]autoplay\b/.test(location.search)){ startPump(); resumeQuickSave(); }
  else {
    statusEl.classList.remove('indet', 'err');
    if (ldFillEl) ldFillEl.style.width = '100%';
    if (ldStatusEl) ldStatusEl.textContent = 'Ready';
    subEl.textContent = '';
    showPlayButton('Play', function(){ resumeAudio(); startPump(); });
  }
  if (window.__ja2Controls) window.__ja2Controls.update();
  saveTransfer.update();
  scaleSetting.update();
  if (window.__ja2Guide) window.__ja2Guide.update();
  try { localStorage.setItem('ja2_alive', String(Date.now())); } catch(e){}
};

// ?diag: sizes of the window, the canvas and its WebGL drawing buffer, and the events around them, in a
// box at the top left, for finding display faults on the device (after an app switch the iPad showed
// only the left half of the canvas). Two buttons try a repair: "Re-layer" takes the canvas out of the
// page for a frame, "Buffer" reallocates its drawing buffer at the same size. Touches go through the
// box to the game, except on its buttons; "Hide" folds the text away.
if (/[?&]diag\b/.test(location.search)) (function(){
  var box = document.createElement('div'), events = [];
  box.style.cssText = 'position:fixed;top:4px;left:4px;z-index:100;max-width:46vw;padding:6px 8px;background:rgba(0,0,0,.6);' +
    'color:#9f9;font:11px/1.35 ui-monospace,monospace;white-space:pre-wrap;pointer-events:none';
  var text = document.createElement('div'), bar = document.createElement('div');
  bar.style.cssText = 'display:inline-block;pointer-events:auto';
  bar.innerHTML = '<button type="button" data-act="layer">Re-layer</button> <button type="button" data-act="buffer">Buffer</button>' +
    ' <button type="button" data-act="hide">Hide</button>';
  box.appendChild(text); box.appendChild(bar);
  function t(){ return new Date().toTimeString().slice(0, 8); }
  function size(){ return innerWidth + 'x' + innerHeight; }
  function ev(m){ events.push(t() + ' ' + m); if (events.length > 8) events.shift(); show(); }
  function show(){
    var c = Module.canvas, gl = Module.ctx, vp = null;
    try { vp = gl && gl.getParameter(gl.VIEWPORT); } catch(e){}
    text.textContent = [
      'window ' + size() + ' dpr ' + devicePixelRatio + ' ' + document.visibilityState,
      'canvas ' + c.width + 'x' + c.height + ' css ' + c.style.width + ' x ' + c.style.height + ' at ' + c.style.left + ',' + c.style.top,
      'buffer ' + (gl ? gl.drawingBufferWidth + 'x' + gl.drawingBufferHeight + (gl.isContextLost() ? ' LOST' : '') : '-') +
        ' viewport ' + (vp ? Array.prototype.join.call(vp, ',') : '-'),
      'screen ' + window.__ja2Screen
    ].concat(events).join('\n');
  }
  bar.addEventListener('click', function(e){
    var act = e.target.getAttribute('data-act'), c = Module.canvas;
    if (act === 'layer'){ c.style.display = 'none'; requestAnimationFrame(function(){ c.style.display = ''; ev('re-layered'); }); }
    if (act === 'buffer'){ var w = c.width; c.width = w; ev('buffer reallocated'); }
    if (act === 'hide'){
      var hidden = text.style.display !== 'none';
      text.style.display = hidden ? 'none' : '';
      box.style.background = hidden ? 'none' : 'rgba(0,0,0,.6)';
      e.target.textContent = hidden ? 'Diag' : 'Hide';
    }
  });
  var c = Module.canvas;
  c.addEventListener('webglcontextlost', function(){ ev('webglcontextlost'); });
  c.addEventListener('webglcontextrestored', function(){ ev('webglcontextrestored'); });
  addEventListener('resize', function(){ ev('resize ' + size()); });
  document.addEventListener('visibilitychange', function(){ ev(document.visibilityState); });
  addEventListener('pageshow', function(e){ ev('pageshow' + (e.persisted ? ' persisted' : '')); });
  addEventListener('blur', function(){ ev('blur'); });
  addEventListener('focus', function(){ ev('focus'); });
  document.body.appendChild(box);
  setInterval(show, 1000);
})();
