// Touch controls live in controls.js (its header has the contract). ?dev also watches that file and
// swaps a changed version in while the game keeps running - no page reload, so no engine restart and
// no 500 MB data copy. Remembered like ?scale (a home-screen web app starts without the query);
// ?dev=0 turns it off.
(function controlsHost(){
  var dev = false, m = location.search.match(/[?&]dev(?:=(\w+))?(?:&|$)/);
  if (m){
    dev = m[1] !== '0';
    try { if (dev) localStorage.setItem('ja2_dev', '1'); else localStorage.removeItem('ja2_dev'); } catch(e){}
  } else {
    try { dev = localStorage.getItem('ja2_dev') === '1'; } catch(e){}
  }
  var current = null, busy = true;       // the first poll waits for the initial load
  // The first load comes from the same version as the page (sw.js); ?live asks the server itself.
  function get(live){
    return fetch('controls.js' + (live ? '?live' : ''), { cache:'no-store' })
      .then(function(r){
        if (!r.ok) throw new Error('HTTP ' + r.status);
        window.__ja2ControlsDate = r.headers.get('Last-Modified');   // for the version line on the loading screen
        if (window.__ja2VerRender) window.__ja2VerRender();
        return r.text();
      });
  }
  function run(text, reloaded){
    current = text;
    // Syntax-check first: a broken save must not tear down the version that works.
    try { new Function(text); }
    catch(e){ window.__ja2Toast('controls.js: ' + e.message, 'err'); return; }
    try { if (window.__ja2Controls) window.__ja2Controls.destroy(); } catch(e){ console.warn('[controls] destroy', e); }
    window.__ja2Controls = null;
    try {
      (0, eval)(text + '\n//# sourceURL=controls.js');
      if (reloaded) window.__ja2Toast('Controls reloaded');
    } catch(e){
      console.error('[controls]', e);
      window.__ja2Toast('controls.js: ' + e.message, 'err');
    }
  }
  get().then(function(t){
    run(t, false);
    if (dev) window.__ja2Toast('Dev mode: changes to the controls are applied live');
  }, function(e){ console.warn('[controls] not loaded', e); __ja2FileMissing('controls.js'); })
    .catch(function(e){ console.warn('[controls]', e); })
    .then(function(){ busy = false; });
  if (dev) setInterval(function(){
    if (busy || document.hidden) return;
    busy = true;
    get(true).then(function(t){ if (t !== current) run(t, current !== null); })
         .catch(function(){})
         .then(function(){ busy = false; });
  }, 1500);
})();


// ?dev also swaps in a changed guide.js (or guide.json, which the new copy then reads again) while the
// game runs. The new copy takes over from the old one (see the top of guide.js): the engine hooks stay,
// the open overlay is rebuilt in place.
(function guideHost(){
  var dev = false;
  try { dev = localStorage.getItem('ja2_dev') === '1'; } catch(e){}
  if (!dev) return;
  window.__ja2GuideLive = true;
  var js = null, json = null, busy = false;
  function get(f){
    return fetch(f + '?live', { cache:'no-store' }).then(function(r){ if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); });
  }
  setInterval(function(){
    if (busy || document.hidden) return;
    busy = true;
    Promise.all([get('guide.js'), get('guide.json')]).then(function(t){
      var first = js === null, changed = t[0] !== js || t[1] !== json;
      js = t[0]; json = t[1];
      if (first || !changed) return;
      try { new Function(t[0]); }
      catch(e){ window.__ja2Toast('guide.js: ' + e.message, 'err'); return; }
      try { (0, eval)(t[0] + '\n//# sourceURL=guide.js'); window.__ja2Toast('Guide reloaded'); }
      catch(e){ console.error('[guide]', e); window.__ja2Toast('guide.js: ' + e.message, 'err'); }
    }).catch(function(){}).then(function(){ busy = false; });
  }, 1500);
})();

