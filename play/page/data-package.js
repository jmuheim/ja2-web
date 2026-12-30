// Data source depends on how the chooser (launcher.html) sent us here:
//  • ?src=local - the player's own JA2 "Data" folder is copied into MEMFS in
//    preRun; no bundled package is loaded (that's the whole point - no download).
//  • ?src=cloud - same, but the files come from the player's Cloud Locker (and the
//    upload wizard runs first if it is empty). Also NO bundled package: asking for
//    one here 404s on an upload-only deployment and bounces to the chooser, which
//    is exactly what used to make the Cloud Locker look like it did nothing.
//  • default - the player's own game, imported from a ZIP into this browser's storage (own-zip.js,
//    import-worker.js), or the bundled data package (see loadDataPackage below). The package comes
//    first when the server has one, unless the player chose the own game. With neither, the page asks
//    for the ZIP.
(function(){
  function load(src, cb, errCb){ var s=document.createElement('script'); s.src=src; if(cb) s.onload=cb; if(errCb) s.onerror=errCb; document.body.appendChild(s); }
  var s = location.search;
  function loadEngine(){
    withEngineMemory(function(){ load(__ENGINE_DIR + 'ja2.js'); }, function(){
      boot.end();
      dataError('Not enough memory for the game', 'Close other apps and tabs, then reload.');
    });
  }
  // Without all its files (index.html names the missing ones) the page only gets its version line and
  // the service worker, which may bring them for the next start.
  if (/[?&]src=(local|cloud)\b/.test(s)){ if (!__ja2Missing.length) loadEngine(); }   // mounted in preRun
  else withOfflineCache(function(){
    if (__ja2Missing.length) return;
    if (window.__ja2NewerIncomplete) askOlder(startGame); else whatsNew.ask(startGame);
  });
  function startGame(){
    ownZip.found.then(function(own){
      if (ownZip.asked() || !own && ownZip.wanted()) return askZip(own);
      if (own && ownZip.wanted()) return startOwn(own);
      loadDataPackage(own);
    });
  }
  function askZip(own){ ownZip.choose({ own: own, play: startOwn, package: function(){ loadDataPackage(null); } }); }
  // The game from the player's own ZIP: small.bin goes into memory like the package, the archives are
  // read on demand. Asks the server for nothing.
  function startOwn(own){
    ownZip.running = own;
    var files = own.files.map(function(f){
      return { filename: '/game/gamedata/data/' + f.path, start: f.start, end: f.end, onDemand: f.onDemand };
    });
    startWith(files, own.resversion, function(){
      return lazyArchives.prepareOwn(files.filter(function(f){ return f.onDemand; }), own.dir)
        .then(function(){ return ownZip.small(own); })
        .then(function(b){ return { buf: new Uint8Array(b), layout: { at: function(p){ return p; } } }; });
    }).catch(function(e){
      console.error('own game failed', e);
      boot.end();
      if (e.taken) return dataError('The game is open in another window', 'Close it there, then tap here to reload.', true);
      dataError('The imported game could not be read', String(e && e.message || e) + '. Your savegames are not affected.');
      showPlayButton('Try again', function(){ location.reload(); });
      var zip = document.getElementById('ld-older');
      zip.textContent = 'Choose the ZIP again';
      zip.hidden = false;
      zip.onclick = function(){ ownZip.askNext(true); location.reload(); };
    });
  }
  // sw.js has a newer version whose engine did not arrive, the server does not answer, and this page is
  // the version before it, complete in the cache. The player decides: ask the server again, or play that.
  function askOlder(go){
    var older = document.getElementById('ld-older');
    function wait(t){ older.hidden = true; statusEl.classList.add('indet'); ldStatusEl.textContent = t; subEl.textContent = ''; }
    statusEl.classList.remove('indet');
    ldStatusEl.textContent = 'The new version is not complete';
    subEl.textContent = 'Its engine is missing here, and the server does not answer.';
    showPlayButton('Try again', function(){ wait('Asking the server again…'); location.reload(); });
    older.hidden = false;
    older.onclick = function(){ document.getElementById('ld-play').hidden = true; wait('Starting the cached version…'); go(); };
  }
  // The bundled package. file_packager's own loader (ja2-gamedata.js) collects the download in pieces
  // and then copies them into one new buffer, so for a moment the whole package (485 MB) is in memory
  // twice. Instead: fetch the loader as text (sw.js decides there whether the cached package is still
  // current) and take only its file list, stream the .data into one buffer, and create the files in
  // MEMFS as slices of it, without copying. The archives that lazyArchives reads on demand stay out
  // of the buffer. The engine loads meanwhile; a run dependency holds main() until the files are there.
  function loadDataPackage(own){
    // null: the server has no package. false: it is unreachable, also when a gateway answers for it with
    // a 5xx (tailscale serve without server.py), and the package is not cached.
    fetch('ja2-gamedata.js').then(function(r){ return r.ok ? r.text() : r.status >= 500 ? false : null; }, function(){ return false; }).then(function(js){
      var pkg = js && packageFiles(js);
      if (!pkg && own) return startOwn(own);
      if (js === false){
        dataError('The game data is not on this device yet',
                  'Connect to the server and start the game once. After that it also starts offline.');
        return showPlayButton('Choose your own ZIP', function(){ askZip(null); });
      }
      if (!pkg) return ownZip.choose({ play: startOwn });
      var layout;
      startWith(pkg.files, packageResversion(pkg.files), function(){
        // Every start copies the package into memory, also from the cache, so the bar always counts to
        // the full size. Say where it comes from: reading it from the device takes seconds.
        return cachedVersion().then(function(ver){
          return lazyArchives.prepare(pkg.files, ver).then(function(mode){
            layout = packageLayout(pkg.size, mode === 'lazy' ? lazyArchives.files() : []);
            return readPackage(pkg.size, ver ? 'Loading game data from this device…' : 'Downloading game data…',
                               layout, mode === 'lazy' ? ver : null);
          });
        }).then(function(b){ return { buf: new Uint8Array(b), layout: layout }; });
      }).then(function(buf){ lazyArchives.fillLater(buf, cachedVersion); }).catch(function(e){
        console.error('game data failed', e);
        boot.end();
        dataError('Could not load the game data', (e instanceof RangeError ? 'Not enough memory - close other apps and tabs'
                                                                           : String(e && e.message || e)) + ' - reload to try again.');
      });
    });
  }
  // Loads the engine and, meanwhile, the game's files: read() resolves to { buf, layout } for
  // installPackage. Resolves to buf once they are in place.
  function startWith(files, resversion, read){
    window.__ja2PackageResversion = resversion;                       // read in preRun for ja2.json
    var ready = false, held = false;
    boot.start();
    boot.wait('data', 'game data');
    Module.preRun.push(function(){
      if (!ready){ held = true; addRunDependency('ja2-gamedata-read'); boot.wait('data', 'game data', true); }
    });
    loadEngine();
    return read().then(function(got){
      function install(){ installPackage(files, got.buf, got.layout); }
      if (Module.FS_createPath) install(); else Module.preRun.push(install);
      ready = true;
      boot.done('data');
      boot.dataReady();
      if (held) removeRunDependency('ja2-gamedata-read');
      return got.buf;
    });
  }
  function dataError(title, detail, reload){
    statusEl.classList.remove('hide', 'indet');
    statusEl.classList.add('err');
    if (ldStatusEl) ldStatusEl.textContent = title;
    subEl.textContent = detail;
    if (reload) statusEl.addEventListener('click', function(){ location.reload(); });
  }
  // The version of the cached package (sw.js: Content-Length|Last-Modified), null when none is cached.
  function cachedVersion(){
    if (!(window.caches && navigator.serviceWorker && navigator.serviceWorker.controller)) return Promise.resolve(null);
    return caches.match('ja2-gamedata.version').then(function(r){ return r ? r.text() : null; }).catch(function(){ return null; });
  }
  // The file list in file_packager's loader: loadPackage({"files": [{filename, start, end}, …], "remote_package_size": n}).
  function packageFiles(js){
    var m = js && /loadPackage\((\{"files":[\s\S]*?"remote_package_size":\s*\d+\})\)/.exec(js);
    if (!m) return null;
    try { var p = JSON.parse(m[1]); return { files: p.files, size: p.remote_package_size }; } catch(e){ return null; }
  }
  // The package's language: a localized edition brings its own <language>.slf (german.slf, ...), the
  // English one none. RUSSIAN_GOLD cannot be told apart from RUSSIAN this way.
  function packageResversion(files){
    for (var i = 0; i < files.length; i++){
      var m = /\/(dutch|french|german|italian|polish|russian)\.slf$/i.exec(files[i].filename);
      if (m) return m[1].toUpperCase();
    }
    return 'ENGLISH';
  }
  // Where the package bytes go in the buffer: all of them in order, except the files in `skip`.
  function packageLayout(size, skip){
    var gaps = skip.map(function(f){ return [f.start, f.end]; }).sort(function(a, b){ return a[0] - b[0]; });
    function at(p){
      for (var i = 0, d = 0; i < gaps.length && gaps[i][1] <= p; i++) d += gaps[i][1] - gaps[i][0];
      return p - d;
    }
    return {
      size: at(size),
      at: at,
      // The gap that package position p lies in, as [start, end], or null.
      gapAt: function(p){
        for (var i = 0; i < gaps.length; i++) if (gaps[i][0] <= p && p < gaps[i][1]) return gaps[i];
        return null;
      },
      // Copy the package bytes b, which start at package position p, into buf without the gaps.
      put: function(buf, b, p){
        var end = p + b.length, cur = p;
        for (var i = 0; i < gaps.length && cur < end; i++){
          if (gaps[i][1] <= cur) continue;
          if (gaps[i][0] >= end) break;
          if (gaps[i][0] > cur) buf.set(b.subarray(cur - p, gaps[i][0] - p), at(cur));
          cur = gaps[i][1];
        }
        if (cur < end) buf.set(b.subarray(cur - p), at(cur));
      },
    };
  }
  // What file_packager's loader would do: every file a slice of the buffer, which MEMFS keeps (canOwn).
  function installPackage(files, buf, layout){
    files.forEach(function(f){
      var dir = f.filename.slice(0, f.filename.lastIndexOf('/')), i = lazyArchives.index(f.filename);
      Module.FS_createPath('/', dir.slice(1), true, true);
      if (i >= 0) lazyArchives.node(dir, f.filename.slice(dir.length + 1), i);
      else {
        var o = layout.at(f.start);
        Module.FS_createDataFile(f.filename, null, buf.subarray(o, o + f.end - f.start), true, true, true);
      }
    });
  }

  // --- Archives read on demand (data-worker.js, decisions/2026-12-15-read-archives-on-demand.md) ---
  // The big archives (speech, maps, tilesets, animations, load screens: 414 of the 485 MB) stay out of
  // memory. They live in OPFS, and data-worker.js reads them with synchronous access handles while
  // the page spins on a SharedArrayBuffer until the bytes are there: the engine reads synchronously,
  // and the main thread may not block in Atomics.wait. The first start after a new package, or after
  // this list grew, keeps them in memory as before and copies them to OPFS once the game runs; later
  // starts read them from there. ?nolazy keeps everything in memory.
  var lazyArchives = (function(){
    var NAMES = /\/(speech|npc_speech|maps|tilesets|anims|loadscreens)\.slf$/i, AREA = 1 << 20, CHUNK = 4 << 20, EIO = 29;
    var mode = 'off', why = '', list = [], worker = null, ctl, area, seq = 0, calls = {}, broken = false;
    function base(f){ return f.filename.slice(f.filename.lastIndexOf('/') + 1); }
    function mb(){ return Math.round(list.reduce(function(n, f){ return n + f.end - f.start; }, 0) / 1048576); }
    function note(t){ if (window.__ja2VerNote) window.__ja2VerNote('lazy', t); }
    function call(msg, transfer){
      return new Promise(function(resolve, reject){
        msg.id = ++seq;
        calls[msg.id] = { resolve: resolve, reject: reject };
        worker.postMessage(msg, transfer || []);
      });
    }
    function stop(reason){
      if (worker) worker.terminate();
      worker = null;
      why = reason || why;
      if (reason) note('Archives in memory (' + reason + ')');
    }
    // Resolves to 'lazy' (the copies belong to package `ver` and are open), 'fill' (keep everything in
    // memory, copy after the start) or 'off' (keep everything in memory).
    function prepare(files, ver){
      list = files.filter(function(f){ return NAMES.test(f.filename); });
      if (!list.length || /[?&]nolazy\b/.test(location.search)) return Promise.resolve(mode = 'off');
      return openFiles(ver, null);
    }
    // The archives of the player's own ZIP, in the folder `dir`. They are too big for memory, so there
    // is no way without them: rejects, with `taken` when another window has them open.
    function prepareOwn(files, dir){
      list = files;
      return openFiles(null, dir).then(function(){
        if (mode === 'lazy') return;
        var e = new Error(mode === 'fill' ? 'Files are missing' : why || 'This browser cannot read them');
        e.taken = /^NoModificationAllowedError/.test(why);
        stop();
        throw e;
      });
    }
    function openFiles(ver, dir){
      if (!self.crossOriginIsolated || !(navigator.storage && navigator.storage.getDirectory)) return Promise.resolve(mode = 'off');
      var sab = new SharedArrayBuffer(16 + AREA);
      ctl = new Int32Array(sab, 0, 4);
      area = new Uint8Array(sab, 16);
      try { worker = new Worker('data-worker.js'); } catch(e){ return Promise.resolve(mode = 'off'); }
      worker.onmessage = function(e){
        var c = calls[e.data.id];
        if (!c) return;
        delete calls[e.data.id];
        if (e.data.error) c.reject(new Error(e.data.error)); else c.resolve(e.data);
      };
      worker.onerror = function(e){
        for (var k in calls) calls[k].reject(new Error(e.message || 'data-worker.js failed'));
        calls = {};
      };
      var files = list.map(function(f){ return { name: base(f), size: f.end - f.start }; });
      return Promise.race([
        call({ open: { sab: sab, version: ver || '', dir: dir, files: files } }),
        new Promise(function(_, reject){ setTimeout(function(){ reject(new Error('no answer')); }, 10000); }),
      ]).then(function(r){
        mode = r.ready && (ver || dir) ? 'lazy' : r.supported ? 'fill' : 'off';
        if (mode === 'lazy') note('Archives read from this device (' + mb() + ' MB less memory)');
        if (mode === 'off') stop(r.error || 'no storage for it');
        return mode;
      }, function(e){
        console.warn('[lazy] off:', e);
        stop(e.message);
        return mode = 'off';
      });
    }
    // Blocking read of n bytes at `at` of archive i into dest from index off on; returns the count.
    // The engine reads its archives field by field: some 170,000 reads of about 40 bytes at the start
    // alone, which cost 3 s one by one through the worker. Reads below a block come out of a small
    // cache of 64 KB blocks instead (the archives never change); bigger reads go straight through.
    var BLOCK = 64 << 10, CACHED = 32, blocks = new Map();    // 'archive:block' → bytes, oldest first
    function readSync(i, at, n, dest, off){
      stats.calls++;
      if (n >= BLOCK) return rawRead(i, at, n, dest, off);
      for (var done = 0; done < n;){
        var p = at + done, k = Math.floor(p / BLOCK), b = block(i, k), o = p - k * BLOCK, m = Math.min(n - done, b.length - o);
        if (m <= 0) break;
        dest.set(b.subarray(o, o + m), off + done);
        done += m;
      }
      return done;
    }
    function block(i, k){
      var key = i + ':' + k, b = blocks.get(key);
      if (b){ blocks.delete(key); blocks.set(key, b); return b; }
      var len = Math.min(BLOCK, list[i].end - list[i].start - k * BLOCK);
      b = new Uint8Array(Math.max(0, len));
      b = b.subarray(0, rawRead(i, k * BLOCK, b.length, b, 0));
      blocks.set(key, b);
      if (blocks.size > CACHED) blocks.delete(blocks.keys().next().value);
      return b;
    }
    // One round trip to the worker per piece of up to AREA bytes. After a timeout a late answer could
    // land in the next read, so reading stops for good.
    function rawRead(i, at, n, dest, off){
      if (broken) throw new FS.ErrnoError(EIO);
      for (var done = 0; done < n;){
        var len = Math.min(AREA, n - done), t0 = performance.now();
        Atomics.store(ctl, 0, 1);
        worker.postMessage({ read: [i, at + done, len] });
        while (Atomics.load(ctl, 0) === 1){
          if (performance.now() - t0 > 10000){
            broken = true;
            console.error('[lazy] reading ' + base(list[i]) + ' timed out');
            throw new FS.ErrnoError(EIO);
          }
        }
        if (ctl[0] === 3){
          console.error('[lazy] reading ' + base(list[i]) + ' failed: ' + new TextDecoder().decode(area.slice(0, ctl[1])));
          throw new FS.ErrnoError(EIO);
        }
        var got = ctl[1];
        dest.set(area.subarray(0, got), off + done);
        done += got;
        stats.reads++; stats.bytes += got; stats.ms += performance.now() - t0;
        if (got < len) break;
      }
      return done;
    }
    // For the console: the engine's reads (calls) and the round trips to the worker (reads, bytes, ms).
    var stats = window.__ja2LazyStats = { calls: 0, reads: 0, bytes: 0, ms: 0 };
    // A read-only MEMFS file whose bytes come from readSync.
    function node(dir, name, i){
      var size = list[i].end - list[i].start, n = FS.createFile(dir, name, {}, true, false);
      Object.defineProperty(n, 'usedBytes', { get: function(){ return size; } });
      n.stream_ops = Object.assign({}, n.stream_ops, {
        read: function(stream, buffer, offset, length, position){
          return position >= size ? 0 : readSync(i, position, Math.min(length, size - position), buffer, offset);
        },
        write: function(){ throw new FS.ErrnoError(2); },
        mmap: function(){ throw new FS.ErrnoError(43); },
      });
    }
    // First start after a new package: the archives are in memory. Once the game runs, copy them to
    // OPFS in small pieces, with a pause between them, so the next start can leave them out.
    function fillLater(buf, version){
      if (mode !== 'fill') return;
      note('Archives in memory · copying them to this device once the game runs');
      (function wait(){
        if (!window.__ja2Booted) return setTimeout(wait, 1000);
        setTimeout(function(){
          version().then(function(ver){
            if (!ver) throw new Error('package not cached');
            var p = call({ fillStart: { files: list.map(function(f){ return { name: base(f) }; }) } });
            list.forEach(function(f, i){
              for (var off = 0; off < f.end - f.start; off += CHUNK) (function(off){
                p = p.then(function(){
                  var c = buf.slice(f.start + off, Math.min(f.end, f.start + off + CHUNK));
                  return call({ fillChunk: [i, off, c.buffer] }, [c.buffer]);
                }).then(function(){ return new Promise(function(r){ setTimeout(r, 20); }); });
              })(off);
            });
            return p.then(function(){ return call({ fillEnd: { version: ver } }); });
          }).then(function(){
            note('Archives copied to this device: the next start needs ' + mb() + ' MB less memory');
            stop();
          }, function(e){
            console.warn('[lazy] copy failed', e);
            stop('copy failed: ' + e.message);
          });
        }, 3000);
      })();
    }
    return {
      prepare: prepare,
      prepareOwn: prepareOwn,
      files: function(){ return mode === 'lazy' ? list : []; },
      index: function(filename){
        if (mode === 'lazy') for (var i = 0; i < list.length; i++) if (list[i].filename === filename) return i;
        return -1;
      },
      node: node,
      fillLater: fillLater,
    };
  })();
  // A broken download goes on where it stopped instead of failing: iOS breaks it when the screen locks
  // or the app goes to the background, and a dead Wi-Fi connection can stall without an error. Each
  // retry asks only for the rest (through sw.js ?from=, without the worker a Range request) and keeps
  // what `buf` has; a response that starts earlier is skipped up to there. Only a different package
  // on the server, or a server that does not have it, stops it. `layout` (packageLayout) says where the
  // bytes go in `buf`; with `expect`, a response of another package version stops it too.
  // The archives read on demand (the gaps of `layout`, 414 of 500 MB) are not read at all: the read
  // stops where one begins and asks again from where it ends, the same way a broken download goes on.
  var STALL_MS = 20000;
  function readPackage(size, label, layout, expect){
    var mb = function(n){ return (n / 1048576) | 0; };
    function fatal(msg){ var e = new Error(msg); e.fatal = true; return e; }
    var changed = 'The game data on the server has changed';
    return new Promise(function(resolve, reject){
      var buf = new Uint8Array(layout.size), got = 0, fails = 0, ver = expect || null;
      // What is in memory so far, of what goes there.
      function shown(){ return mb(layout.at(got)) + ' / ' + mb(layout.size) + ' MB'; }
      // A stalled attempt is given up directly: aborting the fetch does not reliably end a read of a
      // body that comes from the service worker (Chrome kept waiting). `dead` keeps a late chunk of
      // a given-up attempt out of `buf`.
      function attempt(){
        for (var gap; (gap = layout.gapAt(got)); ) got = gap[1];      // skip what is read on demand
        if (got >= size) return resolve(buf.buffer);
        var ctl = new AbortController(), last = Date.now(), dead = false, reader = null, giveUp;
        var stalled = new Promise(function(_, rej){ giveUp = rej; });
        var viaSw = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
        var watch = setInterval(function(){
          if (document.visibilityState !== 'visible' || Date.now() - last <= STALL_MS) return;
          dead = true;
          ctl.abort();
          if (reader) reader.cancel().catch(function(){});
          giveUp(new Error('no data for ' + STALL_MS / 1000 + ' s'));
        }, 1000);
        // Back from the lock screen: give a connection that survived a few seconds to deliver.
        function onVis(){ if (document.visibilityState === 'visible') last = Math.max(last, Date.now() - STALL_MS + 5000); }
        document.addEventListener('visibilitychange', onVis);
        function end(){ dead = true; clearInterval(watch); document.removeEventListener('visibilitychange', onVis); }
        var init = { signal: ctl.signal };
        if (got && !viaSw) init.headers = { Range: 'bytes=' + got + '-' };
        Promise.race([stalled, fetch('ja2-gamedata.data' + (got && viaSw ? '?from=' + got : ''), init).then(function(r){
          if (!r.ok){
            var msg = 'ja2-gamedata.data: HTTP ' + r.status;
            throw r.status >= 400 && r.status < 500 && r.status !== 408 && r.status !== 429 ? fatal(msg) : new Error(msg);
          }
          var pos = 0, m;
          if (r.status === 206) pos = (m = /^bytes (\d+)-/.exec(r.headers.get('content-range') || '')) ? +m[1] : 0;
          else pos = +r.headers.get('x-ja2-from') || 0;
          var v = r.headers.get('x-ja2-version'), len = r.headers.get('content-length');
          if (v && ver && v !== ver) throw fatal(changed);
          ver = v || ver;
          if (len !== null && !r.headers.get('content-encoding') && pos + +len !== size) throw fatal(changed);
          if (pos > got) throw new Error('resumed at byte ' + pos + ' instead of ' + got);
          reader = r.body.getReader();
          return (function pump(){
            return reader.read().then(function(c){
              if (dead) return;
              if (c.done){
                if (got !== size) throw new Error('ja2-gamedata.data ended after ' + got + ' of ' + size + ' bytes');
                return;
              }
              last = Date.now();
              var b = c.value;
              if (pos < got){ var drop = Math.min(got - pos, b.length); pos += drop; b = b.subarray(drop); }
              if (!b.length) return pump();
              if (got + b.length > size) throw fatal('ja2-gamedata.data is larger than its loader says');
              layout.put(buf, b, got);
              got += b.length; pos += b.length; fails = 0;
              setProgress(layout.at(got), layout.size, label, shown());
              boot.progress();
              if (layout.gapAt(got)){                   // an archive read on demand begins: leave it out
                dead = true;
                ctl.abort();
                reader.cancel().catch(function(){});
                return 'gap';
              }
              return pump();
            });
          })();
        })]).then(function(r){ end(); if (r === 'gap') attempt(); else resolve(buf.buffer); }, function(e){
          end();
          if (got === size) return resolve(buf.buffer);
          if (e && e.fatal) return reject(e);
          var wait = Math.min(10, 2 << Math.min(fails++, 3));      // 2, 4, 8, then every 10 s
          console.warn('[data] download stopped at ' + mb(got) + ' MB, again in ' + wait + ' s', e);
          retryIn(wait);
        });
      }
      // Count down on the loading screen; coming back to the app retries at once.
      function retryIn(s){
        var t = setInterval(function(){ if (--s <= 0) go(); else show(); }, 1000);
        function show(){
          setProgress(layout.at(got) || 1, layout.size, 'Download interrupted', 'Trying again in ' + s + ' s · ' + shown());
          boot.progress();
        }
        function vis(){ if (document.visibilityState === 'visible') go(); }
        function go(){ clearInterval(t); document.removeEventListener('visibilitychange', vis); attempt(); }
        document.addEventListener('visibilitychange', vis);
        show();
      }
      attempt();
    });
  }
  // Hosted data only: sw.js caches the engine and the data package so later starts (and starts
  // without network) skip the download. Wait until it controls this page before the big fetch,
  // otherwise the first visit downloads uncached. ?nosw removes the worker and its caches.
  // Version line on the loading screen: which page, engine, worker generation and cached data
  // package are live - so a stale cache is visible on the iPad without the Web Inspector.
  function showVersionInfo(sw, note){
    var el = document.getElementById('ld-ver');
    function when(d){ return d.toLocaleString('en-GB', { dateStyle:'short', timeStyle:'short' }); }
    // "Page" is the newest date of index.html and the files it loads: the files' own dates follow below.
    var newest = +new Date(document.lastModified);
    var files = Array.prototype.map.call(document.querySelectorAll('script[src]:not([src^="e/"]), link[rel="stylesheet"]'),
                                         function(e){ return e.getAttribute('src') || e.getAttribute('href'); });
    var parts = ['Page ' + when(new Date(newest)), 'Engine ' + __ENGINE_VER.slice(0, 8)];
    try {
      var exitReason = localStorage.getItem('ja2_last_exit'), alive = localStorage.getItem('ja2_alive');
      var hung = localStorage.getItem('ja2_boot_hung');
      if (exitReason) parts.unshift('Last session: game exited (' + exitReason + ')');
      else if (alive) parts.unshift('Last session: CRASHED (probably memory)');
      if (hung) parts.unshift('Last start hung, ' + hung);
      localStorage.removeItem('ja2_last_exit'); localStorage.removeItem('ja2_alive'); localStorage.removeItem('ja2_boot_hung');
    } catch(e){}
    if (note) parts.push(note);
    var notes = {};             // problems reported later, one line per kind (__ja2VerNote)
    function render(){
      var extra = Object.keys(notes).map(function(k){ return notes[k]; });
      var all = parts.slice(), page = pageAt(all);
      // controls.js usually arrives after the first render; its fetch renders again (controlsHost)
      if (window.__ja2ControlsDate) all.splice(page + 1, 0, 'Controls ' + when(new Date(window.__ja2ControlsDate)));
      if (el) el.textContent = all.concat(extra, window.__ja2SaveNote || []).join(' · ') + ' · ↻ reload';
    }
    function pageAt(list){ return list.findIndex(function(p){ return p.indexOf('Page ') === 0; }); }
    window.__ja2VerRender = render;
    window.__ja2VerNote = function(key, t){ notes[key] = t; render(); };
    render();
    whatsNew.version.then(function(v){ if (v){ parts.splice(pageAt(parts), 0, 'Version ' + v); render(); } });
    // With the worker these come from the page's own set (sw.js), so also without network.
    Promise.all(files.map(function(f){
      return fetch(f).then(function(r){ newest = Math.max(newest, Date.parse(r.headers.get('Last-Modified')) || 0); return r.text(); })
                     .catch(function(){});
    })).then(function(){ parts[pageAt(parts)] = 'Page ' + when(new Date(newest)); render(); });
    // A home-screen web app has no reload button: tapping the line reloads (sw.js asks the server first).
    if (el){ el.style.cursor = 'pointer'; el.addEventListener('click', function(){ if (!ownZip.busy) location.reload(); }); }
    // sw.js is never served from the cache, so this probe says whether the server answers right now
    // (a cached page loads instantly; this tells "offline copy" apart from "current page").
    var probe = new AbortController(); setTimeout(function(){ probe.abort(); }, 6000);
    fetch('sw.js', { method: 'HEAD', cache: 'no-store', signal: probe.signal })
      .then(function(r){ return r.ok; }, function(){ return false; })
      .then(function(ok){ parts.push(ok ? 'Server reachable' : 'Server NOT reachable'); render(); });
    if (!sw || !window.caches) return;
    caches.keys().then(function(keys){
      console.log('[sw] controller:', !!sw.controller, 'caches:', keys.join(', ') || '-');
      var gen = keys.map(function(k){ var m = k.match(/^ja2-data-(v\d+)$/); return m && m[1]; }).filter(Boolean)[0];
      parts.push('SW ' + (sw.controller ? (gen || 'active') : 'inactive'));
      render();
      return caches.match('ja2-gamedata.version');
    }).then(function(r){ return r ? r.text() : null; }).then(function(v){
      if (v){
        var i = v.indexOf('|'), mb = Math.round(+v.slice(0, i) / 1048576), lm = new Date(v.slice(i + 1));
        parts.push('Data ' + mb + ' MB from ' + (isNaN(lm) ? '?' : when(lm)) + ' · ready offline');
        render();
        return;
      }
      if (ownZip.running) return;                      // no package needed: page/own-zip.js says what runs
      // Not cached: show the storage quota, so a quota too small for the package is visible.
      parts.push('Data not cached');
      render();
      if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(function(e){
        var mb = function(n){ return Math.round(n / 1048576); };
        parts[parts.indexOf('Data not cached')] = 'Data not cached (storage ' + mb(e.usage) + ' of ' + mb(e.quota) + ' MB used)';
        render();
      }, function(){});
    }).catch(function(){});
  }
  function withOfflineCache(go){
    var sw = navigator.serviceWorker;
    // Without a service worker nothing is kept, and every start downloads the whole package.
    if (!sw || !window.isSecureContext){
      showVersionInfo(null, !window.isSecureContext ? 'Not a secure page: data not kept' : 'No service worker (private tab?): data not kept');
      return go();
    }
    // ?nosw is a reset, not a mode: after the cleanup the page starts again without it, so the worker
    // comes back and caches a fresh download. Kept in the address, every reload deleted the cache and
    // downloaded the whole package again.
    if (/[?&]nosw\b/.test(s)){
      var rest = s.slice(1).split('&').filter(function(p){ return p && !/^nosw(=|$)/.test(p); }).join('&');
      sw.getRegistrations().then(function(rs){ return Promise.all(rs.map(function(r){ return r.unregister(); })); })
        .then(function(){ return caches.keys(); })
        .then(function(ks){ return Promise.all(ks.filter(function(k){ return k.indexOf('ja2-') === 0; }).map(function(k){ return caches.delete(k); })); })
        .catch(function(e){ console.warn('[sw] removal failed', e); })
        .then(function(){
          console.log('[sw] removed');
          location.replace(location.pathname + (rest ? '?' + rest : '') + location.hash);
        });
      return;
    }
    var done = false, start = function(){
      if (done) return;
      done = true;
      // Shows which worker generation is live (sw.js bumps the cache names); the iPad's Web Inspector
      // console prints this even though it can't run commands while the game loop runs.
      showVersionInfo(sw);
      go();
    };
    if (sw.controller) start();
    else { sw.addEventListener('controllerchange', start); setTimeout(start, 5000); }
    sw.register('sw.js').catch(function(e){
      console.warn('[sw] register failed', e);
      start();
      window.__ja2VerNote('register', 'SW failed: ' + (e && e.message || e));
    });
    // sw.js reports what goes wrong with the package (e.g. the cache refusing a part), which the page
    // otherwise only sees as a broken download.
    sw.addEventListener('message', function(ev){
      if (!ev.data || !ev.data.ja2sw) return;
      console.warn('[sw] ' + ev.data.ja2sw);
      if (window.__ja2VerNote) window.__ja2VerNote('sw', 'SW: ' + ev.data.ja2sw);
    });
    if (sw.startMessages) sw.startMessages();
    if (sw.controller) sw.controller.postMessage('ja2-problem?');   // why an older version started, if so
  }
})();
