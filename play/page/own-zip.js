// --- The player's own game, from a ZIP ------------------------------------------------------------------
// The player chooses a ZIP of their Jagged Alliance 2 folder, import-worker.js unpacks it into this
// browser's storage (OPFS, ja2-own/<time>/), and from then on the game starts from there, also without
// network. The ZIP is never uploaded. This file: the import that is there (found), the screen that asks
// for the ZIP, with progress and messages (choose), and the choice between it and the data package on the
// options screen (dialog). page/data-package.js decides what to start and starts it.
// decisions/2026-12-16-import-own-game-zip-in-browser.md.
var ownZip = (function(){
  var ROOT = 'ja2-own', LOCK = 'ja2-own-import';       // as in import-worker.js
  var USE = 'ja2_data', ASK = 'ja2_data_ask';          // localStorage: 'own' or 'package'; ask at the next start
  var api = { running: null, busy: false }, interrupted = false;

  function get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }
  function set(k, v){ try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch(e){} }
  function mb(n){ return Math.round(n / 1048576) + ' MB'; }
  function language(own){ return own.resversion.charAt(0) + own.resversion.slice(1).toLowerCase().replace('_gold', ' Gold'); }
  function describe(own){
    return language(own) + ', ' + mb(own.size) + ', imported ' + new Date(own.imported).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' });
  }

  // The newest complete import: its manifest, with `dir`, or null. A folder without a manifest is an
  // import that broke off (the page was closed in the middle); it and older ones are removed. A manifest
  // that cannot be read just now is no reason to remove anything.
  async function find(){
    var root;
    try { root = await (await navigator.storage.getDirectory()).getDirectoryHandle(ROOT); } catch(e){ return null; }
    var names = [], best = null, away = [];
    for await (var name of root.keys()) names.push(name);
    names.sort(function(a, b){ return b - a; });
    for (var i = 0; i < names.length; i++){
      try {
        var file = await (await (await root.getDirectoryHandle(names[i])).getFileHandle('manifest.json')).getFile();
        if (best){ away.push(names[i]); continue; }
        var m = JSON.parse(await file.text());
        if (m.format === 1){ best = m; best.dir = ROOT + '/' + names[i]; }
      } catch(e){
        if (e.name !== 'NotFoundError' && !(e instanceof SyntaxError)){ console.warn('[own] ' + names[i], e); continue; }
        away.push(names[i]);
        interrupted = true;
      }
    }
    // Not while another window is importing.
    if (away.length && navigator.locks) navigator.locks.request(LOCK, { ifAvailable: true }, async function(lock){
      if (lock) for (var i = 0; i < away.length; i++) await root.removeEntry(away[i], { recursive: true }).catch(function(e){ console.warn('[own] cleaning up', e); });
    });
    return best;
  }
  // Every start waits for this, also one with the package: never for long.
  api.found = Promise.race([find().catch(function(e){ console.warn('[own]', e); return null; }),
                            new Promise(function(r){ setTimeout(function(){ r(null); }, 5000); })]);
  api.wanted = function(){ return get(USE) === 'own'; };
  api.asked = function(){ return get(ASK) !== null; };
  // The next start shows the screen below. `damaged`: the import that is there cannot be played.
  api.askNext = function(damaged){ set(ASK, damaged ? 'damaged' : '1'); };

  async function folder(own){
    var d = await navigator.storage.getDirectory(), path = own.dir.split('/');
    for (var i = 0; i < path.length; i++) d = await d.getDirectoryHandle(path[i]);
    return d;
  }
  // Everything but the archives read on demand, as one buffer.
  api.small = async function(own){
    if (window.__ja2VerNote) window.__ja2VerNote('own', 'Your own game: ' + describe(own));
    var file = await (await (await folder(own)).getFileHandle('small.bin')).getFile();
    if (file.size !== own.small) throw new Error('small.bin is not complete');
    return file.arrayBuffer();
  };

  // Does the server have a data package, or this device a copy of it? Past sw.js, which would throw
  // the copy away when the server has a newer one.
  function packageThere(){
    var ctl = new AbortController(), t = setTimeout(function(){ ctl.abort(); }, 4000);
    return fetch('ja2-gamedata.js', { method: 'HEAD', cache: 'no-store', signal: ctl.signal }).then(function(r){ return r.ok; }, function(){ return false; })
      .then(function(ok){ clearTimeout(t); return ok || !!window.caches && caches.match('ja2-gamedata.version').then(Boolean, function(){ return false; }); });
  }

  // --- The screen that asks for the ZIP, on the loading screen ---
  // opts.play(own) starts an import; opts.own: the one that is there; opts.package(): starts the data
  // package, offered when there is one.
  var box = null, input = null, opts = null, lock = null;
  var GAMES = 'Only the original Jagged Alliance 2 runs here, in any language.';
  function message(r){
    var file = r.path ? '"' + r.path.split('/').pop() + '" in it' : 'It';
    switch (r.fail){
      case 'not-zip': return ['This is not a ZIP file',
        r.kind === 'exe' ? 'It is a Windows program. If it is the installer: install the game on a computer, then make a ZIP of its folder.'
        : r.kind ? 'It is a ' + r.kind + ' archive. Unpack it on a computer and make a ZIP of the game folder.'
        : 'Choose a ZIP of your Jagged Alliance 2 folder.'];
      case 'damaged': return ['The ZIP is damaged or not complete', file + ' cannot be read. Copy the ZIP to this device again, or make a new one.'];
      case 'unreadable': return ['The ZIP could not be read', 'Choose it again. If it is in iCloud Drive or another cloud, wait until it is on this device.'];
      case 'password': return ['The ZIP has a password', 'Make a new one without a password.'];
      case 'method': return ['This ZIP is packed in a way the browser cannot read', 'Make it with what Windows or macOS brings along: "Compress" in the folder\'s menu.'];
      case 'savegames': return ['These are savegames, not the game', 'Choose a ZIP of the game first. Savegames are imported on the main menu.'];
      case 'no-game': return ['There is no Jagged Alliance 2 in this ZIP', 'It needs the folder "Data" with files like Maps.slf and Speech.slf.'];
      case 'incomplete': return ['The game in this ZIP is not complete',
        'Missing in Data: ' + r.missing.slice(0, 3).join(', ') + (r.missing.length > 3 ? ' and ' + (r.missing.length - 3) + ' more' : '') + '. Make a ZIP of the whole game folder.'];
      case 'other-game': return r.game === 'maps' ? ['This is not the original game', 'Its maps are different, so it is another game or a mod. ' + GAMES]
        : ['This is ' + r.game, GAMES];
      case 'space': return ['Not enough space on this device', 'The game needs ' + mb(r.need) +
        (r.free === null ? ', and the device filled up while unpacking.' : ', but only ' + mb(r.free) + ' are free for it.') + ' Free up space, then try again.'];
      case 'space-old': return ['Not enough space for a second game', 'It needs ' + mb(r.need) + ', and ' + mb(r.free) + ' are free. Remove the imported game first, then choose this ZIP again.'];
      case 'busy': return ['Another window is importing a ZIP', 'Wait until it is done, or close it.'];
      case 'browser': return ['This browser is too old for this', 'It needs iPadOS or iOS 16.4 or newer, or a current Chrome, Edge, Firefox or Safari.'];
      case 'no-storage': return ['This browser does not keep files here', 'In a private tab nothing can be stored. Open the page in a normal one.'];
      case 'cancelled': return ['Import cancelled', 'Nothing of it was kept.'];
    }
    return ['The import failed', r.detail || ''];
  }
  function say(title, detail, err){
    statusEl.classList.remove('hide', 'indet');
    statusEl.classList.toggle('err', !!err);
    ldStatusEl.textContent = title;
    subEl.textContent = detail || '';
  }
  function button(act){ return box.querySelector('[data-act="' + act + '"]'); }
  // What the screen offers now: the choice, or only Cancel while a ZIP is unpacked.
  function render(){
    var own = opts.own, playable = own && get(ASK) !== 'damaged';
    box.querySelector('.choice').hidden = api.busy;
    button('cancel').hidden = !api.busy;
    statusEl.classList.toggle('ask', !api.busy);
    button('pick').textContent = playable ? 'Choose another ZIP' : 'Choose ZIP file';
    button('pick').classList.toggle('ld-older', !!playable);
    button('pick').classList.toggle('on', !playable);
    button('own').hidden = !playable;
    button('remove').hidden = !own;
    if (own){
      button('own').textContent = 'Play your own game';
      button('remove').textContent = 'Remove the imported game (' + mb(own.size) + ')';
    }
  }
  function build(){
    var tab = navigator.standalone === false && navigator.maxTouchPoints > 1;     // Safari on iPad or iPhone, not the home screen
    box = document.createElement('div');
    box.id = 'ld-zip';
    box.innerHTML = '<div class="choice"><div class="ld-btns">' +
      '<button type="button" class="ld-play px-key on" data-act="own" hidden></button>' +
      '<button type="button" class="ld-play px-key" data-act="pick"></button>' +
      '<button type="button" class="ld-play ld-older px-key" data-act="package" hidden>Play the package from the server</button></div>' +
      '<p>The game stays on this device. Nothing is uploaded.</p>' +
      (tab ? '<p class="hint">First add this page to the home screen (Share, Add to Home Screen) and open it from there: that app has its own storage, a game imported here would not be in it.</p>' : '') +
      '<details><summary class="px-key word">How do I make the ZIP?' + __ja2Pixels.icon('lower') + '</summary><ol>' +
      '<li>Install Jagged Alliance 2 on a computer, from GOG, Steam or the disc.</li>' +
      '<li>Find its folder. GOG: usually <i>C:\\GOG Games\\Jagged Alliance 2</i>. Steam: right-click the game, Manage, Browse local files.</li>' +
      '<li>Right-click the folder and compress it. Windows: <i>Compress to ZIP file</i>, or <i>Send to, Compressed folder</i>. Mac: <i>Compress</i>. The folder <i>Data</i> alone is enough.</li>' +
      '<li>Bring the ZIP to this device, for example with AirDrop or iCloud Drive, and choose it here.</li></ol>' +
      '<p>It needs about 900 MB of free space. Once the game runs, you can delete the ZIP.</p></details>' +
      '<button type="button" class="px-key px-off word remove" data-act="remove" hidden></button></div>' +
      '<div class="ld-btns"><button type="button" class="ld-play ld-older px-key" data-act="cancel" hidden>Cancel</button></div>';
    input = document.createElement('input');
    input.type = 'file'; input.hidden = true;
    input.accept = '.zip,application/zip,application/x-zip-compressed';
    box.appendChild(input);
    subEl.after(box);
    box.addEventListener('click', function(e){
      var b = e.target.closest('button');
      if (!b) return;
      switch (b.dataset.act){
        case 'pick': input.click(); break;
        case 'own': leave('own'); opts.play(opts.own); break;
        case 'package': leave('package'); opts.package(); break;
        case 'cancel': cancel(); break;
        case 'remove': remove(b); break;
      }
    });
    input.addEventListener('change', function(){
      var file = input.files[0];
      input.value = '';
      if (file) start(file);
    });
  }
  function leave(use){
    set(USE, use);
    set(ASK, null);
    box.hidden = true;
    statusEl.classList.remove('ask', 'err');
    statusEl.classList.add('indet');
    say('Starting the game…');
  }
  api.choose = function(o){
    opts = o;
    if (!box) build();
    box.hidden = false;
    document.getElementById('ld-play').hidden = true;
    render();
    if (interrupted) say('The last import was not finished', 'Nothing of it was kept. Choose the ZIP again.');
    else if (get(ASK) === 'damaged') say('Your own game could not be read', 'Choose its ZIP again. Your savegames are still there.');
    else if (o.own) say('Your own game is on this device', describe(o.own));
    else say('Play with your own game', 'Choose a ZIP of your Jagged Alliance 2 folder.');
    if (o.package) packageThere().then(function(yes){ button('package').hidden = !yes; });
  };

  // Two taps, the second within 4 s. The savegames are somewhere else and stay.
  function remove(b){
    if (!b.dataset.sure){
      b.dataset.sure = '1';
      b.textContent = 'Tap again to remove it. Your savegames stay';
      setTimeout(function(){ delete b.dataset.sure; if (opts.own) render(); }, 4000);
      return;
    }
    delete b.dataset.sure;
    navigator.storage.getDirectory().then(function(d){ return d.removeEntry(ROOT, { recursive: true }); }).then(function(){
      opts.own = null;
      set(USE, null);
      set(ASK, null);
      render();
      say('The imported game is removed', 'Choose a ZIP to play with your own game again.');
    }, function(e){
      console.warn('[own] removing', e);
      say('The imported game could not be removed', 'If it is open in another window, close it there first.', true);
    });
  }

  // --- The import ---
  var worker = null;
  // The device must not fall asleep: iOS then stops the page, and may end it.
  function awake(){
    if (!api.busy || lock || !navigator.wakeLock || document.visibilityState !== 'visible') return;
    navigator.wakeLock.request('screen').then(function(l){
      if (!api.busy) return l.release();
      lock = l;
      l.addEventListener('release', function(){ lock = null; });
    }, function(e){ console.warn('[own] no wake lock', e); });
  }
  document.addEventListener('visibilitychange', awake);

  function start(file){
    var began = Date.now();
    api.busy = true;
    interrupted = false;
    render();
    say('Checking the ZIP…', file.name);
    statusEl.classList.add('indet');
    awake();
    worker = new Worker('import-worker.js');
    worker.onmessage = function(e){
      var r = e.data;
      if (r.progress) return setProgress(r.progress[0], r.progress[1], 'Unpacking your game…',
                                         mb(r.progress[0]).replace(' MB', '') + ' / ' + mb(r.progress[1]) + ' · keep this page open');
      end();
      if (r.fail){
        console.warn('[own] import: ' + JSON.stringify(r));
        if (r.fail === 'cancelled') say.apply(null, message(r).concat(false)); else say.apply(null, message(r).concat(true));
        return;
      }
      console.log('[own] imported ' + mb(r.done.size) + ' in ' + Math.round((Date.now() - began) / 1000) + ' s');
      r.done.dir = r.dir;
      leave('own');
      opts.play(r.done);
    };
    worker.onerror = function(e){ end(); say('The import failed', e.message || 'import-worker.js did not start', true); };
    var w = worker, post = function(e){ w.postMessage({ file: file, free: e ? e.quota - e.usage : Infinity }); };
    if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(post, function(){ post(null); }); else post(null);
  }
  function end(){
    if (worker) worker.terminate();
    worker = null;
    api.busy = false;
    if (lock) lock.release().catch(function(){});
    if (ldFillEl) ldFillEl.style.width = '0';
    button('cancel').disabled = false;
    render();
  }
  // The worker stops at the next piece and removes what it has written.
  function cancel(){
    var w = worker;
    button('cancel').disabled = true;
    w.postMessage({ cancel: true });
    setTimeout(function(){
      if (worker !== w) return;
      end();
      say.apply(null, message({ fail: 'cancelled' }));           // the next start removes the rest (find)
    }, 5000);
  }

  // --- Options screen: which game the next start takes ---
  api.dialog = function(){
    var d = document.createElement('div');
    d.id = 'ja2-data'; d.className = 'ja2-box px-big';
    d.innerHTML = '<div class="px-frame px-metal px-dark"><div class="box"><h2 class="px-caps">Game data</h2>' +
      '<button type="button" class="px-key" data-use="package">Package from the server<small></small></button>' +
      '<button type="button" class="px-key" data-use="own">Your own ZIP<small></small></button>' +
      '<button type="button" class="px-key" data-use="ask">Choose another ZIP, or remove the game<small>The next start asks</small></button>' +
      '<p></p><button type="button" class="px-key close" data-act="close">Close</button></div></div>';
    var use = function(k){ return d.querySelector('[data-use="' + k + '"]'); };
    var note = d.querySelector('p'), own = null, running = api.running ? 'own' : 'package';
    function choice(){ return api.asked() ? own ? 'ask' : 'own' : get(USE) === 'own' || get(USE) === null && api.running ? 'own' : 'package'; }
    function show(){
      var c = choice();
      ['package', 'own', 'ask'].forEach(function(k){ use(k).classList.toggle('on', k === c); });
      use('package').querySelector('small').textContent = running === 'package' ? 'Running now' : '';
      use('own').querySelector('small').textContent = own ? describe(own) + (running === 'own' ? ' · running now' : '') : 'None yet: the next start asks for it';
      use('ask').hidden = !own;
      note.textContent = c === running ? 'The savegames are the same for both.'
        : 'Takes effect after a restart: Quit on the main menu and tap Play again, or close and reopen the app. The savegames are the same for both.';
    }
    use('package').hidden = !!api.running;
    if (api.running) packageThere().then(function(yes){ use('package').hidden = !yes; });
    show();
    (api.running ? Promise.resolve(api.running) : find()).then(function(o){ own = o; show(); }, function(){});
    ['mousedown', 'mouseup', 'touchstart', 'touchend'].forEach(function(n){ d.addEventListener(n, function(e){ e.stopPropagation(); }); });
    d.addEventListener('click', function(e){
      var b = e.target.closest('button');
      if (e.target === d || b && b.dataset.act === 'close') return d.remove();
      if (!b) return;
      b.blur();                                        // Space/Enter belong to the game, not this button
      var k = b.dataset.use;
      set(ASK, k === 'ask' ? '1' : null);
      if (k !== 'ask') set(USE, k);
      show();
    });
    document.body.appendChild(d);
  };
  return api;
})();
