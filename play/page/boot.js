var statusEl = document.getElementById('status');
var subEl = document.getElementById('substatus');
var ldStatusEl = document.getElementById('ld-status');
var ldFillEl = document.getElementById('ld-fill');
// Drive the themed loading overlay from an emscripten status string such as
// "Downloading data... (1234/56789)" - fill the progress bar and show MB.
// Drive the overlay's bar as a real percentage. Anything that knows how many bytes it has moved
// should call this instead of only writing a line of text - the bar otherwise keeps sweeping its
// indeterminate animation and the player cannot tell 5% from 95%.
// A message or a question (class err) stays: the data may still be loading behind it.
function setProgress(done, total, label, detail){
  if (!(total > 0) || statusEl.classList.contains('err')) return;
  statusEl.classList.remove('indet');
  if (ldFillEl) ldFillEl.style.width = Math.max(2, Math.min(100, (done / total) * 100)) + '%';
  if (label && ldStatusEl) ldStatusEl.textContent = label;
  if (detail && subEl) subEl.textContent = detail;
}
function setLoading(t){
  if (!t || statusEl.classList.contains('err')) return;
  var m = t.match(/\((\d+)\/(\d+)\)/);
  if (m && +m[2] > 0){
    statusEl.classList.remove('indet');
    ldFillEl.style.width = Math.max(2, Math.min(100, (+m[1] / +m[2]) * 100)) + '%';
    if (ldStatusEl) ldStatusEl.textContent = 'Loading game data…';
    subEl.textContent = ((+m[1] / 1048576) | 0) + ' / ' + ((+m[2] / 1048576) | 0) + ' MB';
  } else {
    subEl.textContent = t;
  }
}

// --- Start-up watch (bundled data package only; ?src=local/cloud have their own screens) ----------
// Keeps the screen on until the game runs: when an iPhone locks itself (after 30 s by default) iOS
// suspends the page and breaks the download. Once the data is in, the loading screen says what the
// start still waits for, since the iPhone has no console. A start without any progress for STUCK_S
// seconds of visible time reloads once by itself, as the player would; the version line then says
// where it hung. A second hang within 5 minutes stays on screen.
var boot = (function(){
  var STUCK_S = 30;
  var on = false, over = false, dataIn = false, waits = {}, deps = 0, idle = 0, sig = '', lastErr = '';
  var lock = null, locking = false;
  function awake(){
    if (!on || over || lock || locking || !navigator.wakeLock || document.visibilityState !== 'visible') return;
    locking = true;
    navigator.wakeLock.request('screen').then(function(l){
      locking = false; lock = l;
      l.addEventListener('release', function(){ lock = null; });
      if (over) release();
    }, function(e){ locking = false; console.warn('[boot] no wake lock', e); });
  }
  function release(){ if (lock){ lock.release().catch(function(){}); lock = null; } }
  document.addEventListener('visibilitychange', awake);
  // What the start still waits for. Run dependencies the page does not hold itself are the engine's:
  // its worker threads and its own ja2.data.
  function pending(){
    var p = [], held = 0;
    if (!window.wasmExports) p.push('engine');
    for (var k in waits){ p.push(waits[k].label); if (waits[k].held) held++; }
    if (window.wasmExports && deps > held) p.push('engine threads');
    if (!p.length && window.runtimeInitialized) p.push('game');
    return p;
  }
  function render(){
    if (!on || over) return;
    var p = pending(), s = p.join(', ') + '|' + deps;
    if (s !== sig){ sig = s; idle = 0; }
    if (!dataIn || statusEl.classList.contains('err')) return;
    if (ldStatusEl) ldStatusEl.textContent = 'Starting the game…';
    subEl.textContent = p.length ? 'Waiting for: ' + p.join(', ') : '';
  }
  setInterval(function(){
    if (!on || over || document.visibilityState !== 'visible') return;
    render();
    if (++idle >= STUCK_S) stuck();
  }, 1000);
  function stuck(){
    var note = 'waiting for ' + (pending().join(', ') || 'nothing known') + (lastErr ? ' · ' + lastErr : '');
    over = true; release();
    console.error('[boot] start stuck, ' + note);
    try { localStorage.setItem('ja2_boot_hung', note); } catch(e){}
    var prev = null;
    try { prev = +sessionStorage.getItem('ja2_boot_retry') || 0; sessionStorage.setItem('ja2_boot_retry', String(Date.now())); }
    catch(e){ prev = null; }
    if (prev !== null && Date.now() - prev > 300000){ location.reload(); return; }
    statusEl.classList.remove('hide', 'indet');
    statusEl.classList.add('err');
    if (ldStatusEl) ldStatusEl.textContent = 'The start is stuck';
    subEl.textContent = 'Waiting for ' + note.slice(12) + ' - tap to reload.';
    statusEl.addEventListener('click', function(){ location.reload(); });
  }
  function note(m){ if (on && !over && m) lastErr = String(m).slice(0, 160); }
  addEventListener('error', function(e){ note(e.message); });
  addEventListener('unhandledrejection', function(e){ note(e.reason && e.reason.message || e.reason); });
  return {
    start: function(){ on = true; awake(); },
    wait: function(key, label, held){ waits[key] = { label: label, held: !!held }; render(); },
    done: function(key){ delete waits[key]; render(); },
    deps: function(n){ deps = n; render(); },
    progress: function(){ idle = 0; },
    dataReady: function(){ dataIn = true; render(); },
    error: note,
    end: function(ok){
      over = true; release();
      if (ok) try { sessionStorage.removeItem('ja2_boot_retry'); } catch(e){}
    },
  };
})();
