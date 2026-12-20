// SPDX-License-Identifier: GPL-3.0-or-later
// Part of ja2-web. The in-game guide: a button over the game opens our own tips (guide.json, built from
// walkthrough/guide/*.md) at the sector the player is in. See decisions/2026-12-19-guide-overlay.md.
//
// index.html loads this before the engine and calls:
//  • watchMaps() - in preRun, before the engine opens its archives
//  • update()    - on every screen change and once the game is ready
//
// The sector comes from the map file the engine reads: the table of contents of Maps.slf (in MEMFS,
// or read on demand from storage) tells which map starts at which offset. The laptop page comes the
// same way from the graphics read out of Laptop.slf. With an engine that has the world report (patch
// 0006), the switch "Live game data (spoilers)" adds where everyone is, the quests, the secret places,
// the enemies in every sector and the items in the loaded one.
(function(){
  'use strict';
  // Reloaded live (?dev, see guideHost in index.html): the new copy takes over from the one running.
  // What must survive is carried over here; the hooks into the engine are installed once (HOOKS) and
  // call whichever copy is current through window.__ja2Guide.
  var prev = window.__ja2Guide, wasOpen = false, carried = null;
  if (prev && prev.destroy){ carried = { current:prev.current(), laptopPage:prev.laptopPage(), marks:prev.marks ? prev.marks() : false }; wasOpen = prev.destroy(); }
  var HOOKS = window.__ja2GuideHooks || (window.__ja2GuideHooks = { wrapped:new WeakMap(), fs:false, gl:false });
  var GAME = 5, MAP = 9, LAPTOP = 10, AUTORESOLVE = 16, SHOP = 19;       // ScreenIDs.h
  var BUTTON_SCREENS = [GAME, MAP, LAPTOP, AUTORESOLVE, SHOP];
  var SCREEN_ENTRY = {};
  SCREEN_ENTRY[LAPTOP] = 'screen:laptop'; SCREEN_ENTRY[SHOP] = 'screen:shop'; SCREEN_ENTRY[AUTORESOLVE] = 'screen:autoresolve';
  var TOWNS = ['Omerta', 'Drassen', 'Chitzena', 'San Mona', 'Cambria', 'Grumm', 'Estoni', 'Alma', 'Tixa', 'Orta', 'Balime', 'Meduna'];
  var ROWS = 'ABCDEFGHIJKLMNOP';
  var STORE = 'ja2_guide';
  // The shortcut for the book button: the physical key left of 1 (the engine has no use for it; F1–F6, the
  // letters and Space are taken). Its label follows the keyboard layout where Chrome tells it (§ on a Swiss one).
  var SHORTCUT = 'Backquote', keyLabel = '`';

  // --- Settings: categories on, levels open, sectors seen. Per viewer; storage may be missing. -------
  var st = { cats:null, lvl:{}, seen:[], grp:{}, full:false, hidden:false, live:false, showDone:false, tab:'map', sel:null, entry:{} };
  try { var saved = JSON.parse(localStorage.getItem(STORE) || 'null'); if (saved) for (var k in saved) st[k] = saved[k]; } catch(e){}
  function save(){ try { localStorage.setItem(STORE, JSON.stringify(st)); } catch(e){} }

  var current = carried ? carried.current : null;          // key of the map loaded last, e.g. 'A10_B1'
  var guide = null, loading = null, box = null, btn = null, styleEl = null;

  // --- Which map the engine loads ----------------------------------------------------------------------
  // B15_A.DAT → B15: the variant maps (_A, and Meduna's P3_M) tell where Skyrider waits and where the
  // weapon cache is, so they must not be told apart.
  function keyOf(file){
    return file.split(/[\\\/]/).pop().replace(/\.dat$/i, '').toUpperCase().replace(/_[AM]$/, '');
  }
  function sectorOf(key){ return key.split('_')[0]; }
  function loaded(file){
    var key = keyOf(file);
    if (!/^[A-P]([1-9]|1[0-6])(_B[1-3])?$/.test(key)) return;
    current = key;
    if (st.seen.indexOf(sectorOf(key)) < 0){ st.seen.push(sectorOf(key)); save(); }
    refreshBadge();
    if (box && st.tab === 'map'){ st.sel = key; render.fresh = false; render(); }   // inside the engine's file read: no calls into it
  }
  // SLF: the entry count at byte 512 of the header, the entries (280 bytes: name[256], offset, length,
  // ...) at the end of the file. Returns offset → name, or null if the file is not readable here. Read
  // through the stream's own read, not node.contents: an archive read on demand (lazyArchives in
  // index.html) has no contents in memory.
  function slfIndex(stream){
    var size = stream.node.usedBytes, base = stream.stream_ops;
    if (!(size > 532) || !base.read) return null;
    function bytes(pos, len){
      var b = new Uint8Array(len);
      return base.read(stream, b, 0, len, pos) === len ? b : null;
    }
    var head = bytes(512, 4), n = head && new DataView(head.buffer).getInt32(0, true);
    if (!(n > 0 && n < 10000 && size - n * 280 > 532)) return null;
    var toc = bytes(size - n * 280, n * 280);
    if (!toc) return null;
    var dv = new DataView(toc.buffer), dec = new TextDecoder('latin1'), map = new Map();
    for (var i = 0; i < n; i++){
      var name = dec.decode(toc.subarray(i * 280, i * 280 + 256));
      map.set(dv.getUint32(i * 280 + 256, true), name.slice(0, name.indexOf('\0')));
    }
    return map;
  }
  // The laptop page, from the graphics it loads out of Laptop.slf (each page loads them when it opens).
  // Seen in desktop Chrome on 2026-12-19, except M.E.R.C. (not open on day 1) and the Bobby Ray's
  // sub-pages, which go by their file names. Reset when the player leaves the laptop.
  var LAPTOP_PAGES = {
    MAILWINDOW:'email', AIMSYMBOL:'aim', IMPSYMBOL:'imp', METALBACKGROUND:'imp',
    MERCSYMBOL:'merc', MERCBACKGROUND:'merc',
    BOBBYWOOD:'bobbyr', GUNBACKGROUND:'bobbyr', AMMOBACKGROUND:'bobbyr', ARMOURBACKGROUND:'bobbyr',
    MISCBACKGROUND:'bobbyr', USEDBACKGROUND:'bobbyr',
    LARGETITLE:'insurance', LEFTTILE:'insurance', MORTUARY:'funeral', MARBLE:'funeral', LEAFBACK:'florist',
    FILEVIEWER:'files', HISTORYWINDOW:'history', PERSONNELWINDOW:'personnel', FINANCESWINDOW:'finances'
  };
  var laptopPage = carried ? carried.laptopPage : null;
  function laptopRead(file){
    var page = LAPTOP_PAGES[file.split(/[\\\/]/).pop().replace(/\.sti$/i, '').toUpperCase()];
    if (page && page !== laptopPage){ laptopPage = page; refreshBadge(); }
  }

  var wrapped = HOOKS.wrapped;   // node → stream_ops that report which file starts being read
  function watch(stream, path){
    var m = path.match(/(?:^|\/)(maps|laptop)\.slf$/i);
    if (m){
      var ops = wrapped.get(stream.node);
      if (!ops){
        var index = slfIndex(stream), base = stream.stream_ops, kind = /^maps$/i.test(m[1]) ? 'maps' : 'laptop';
        ops = !index ? base : Object.assign({}, base, {
          read: function(s, buffer, offset, length, position){
            var name = index.get(position);
            if (name && window.__ja2Guide) window.__ja2Guide.report(kind, name);
            return base.read.apply(this, arguments);
          }
        });
        wrapped.set(stream.node, ops);
      }
      stream.stream_ops = ops;
    } else {
      m = path.match(/(?:^|\/)maps\/([a-p]\d{1,2}(?:_b[1-3])?(?:_[am])?\.dat)$/i);   // a loose map file
      if (m && (stream.flags & 3) === 0) loaded(m[1]);
    }
  }
  function watchMaps(){
    if (HOOKS.fs) return;
    HOOKS.fs = true;
    var open = FS.open;
    FS.open = function(path){
      var stream = open.apply(this, arguments);
      try { if (typeof path === 'string' && window.__ja2Guide) window.__ja2Guide.watch(stream, path); } catch(e){ console.warn('[guide]', e); }
      return stream;
    };
  }

  // --- The player's strategic map, copied from the frames the engine draws -------------------------------
  // The engine uploads each frame it draws to WebGL in one texSubImage2D call: the whole framebuffer,
  // BGRA, from its screen surface in the wasm heap (the side panel in index.html reads the same call).
  // On the strategic map the 640×480 art sits centred in the framebuffer, and sector A1 starts at
  // (291, 28) of it: MAP_VIEW_START_X/Y + MAP_GRID_X/Y in the engine (Map_Screen_Interface_Map.h).
  // The copy is taken at most every half second, the last frame always included, and kept in
  // localStorage so the guide has it after a reload. It never leaves the player's browser.
  var MAP_X = 291, MAP_Y = 28, MAP_CELL_W = 21, MAP_CELL_H = 18, MAP_COPY = 'ja2_guide_map';
  var mapCopy = (function(){
    var broken = false, frame = null, last = 0, timer = 0, canvas = null, url = null, saved = true;
    try { url = localStorage.getItem(MAP_COPY); } catch(e){}
    function copy(){
      timer = 0;
      if (!frame || window.__ja2Screen !== MAP) return;
      var px = frame.px, w = frame.w, h = frame.h, mw = 16 * MAP_CELL_W, mh = 16 * MAP_CELL_H;
      if (!px.byteLength) return;                                    // the heap moved on
      var x0 = ((w - 640) >> 1) + MAP_X, y0 = ((h - 480) >> 1) + MAP_Y;
      if (!canvas){ canvas = document.createElement('canvas'); canvas.width = mw; canvas.height = mh; }
      var ctx = canvas.getContext('2d'), img = ctx.createImageData(mw, mh);
      var src = new Uint32Array(px.buffer, px.byteOffset, w * h), dst = new Uint32Array(img.data.buffer);
      for (var y = 0, i = 0; y < mh; y++)
        for (var s = (y0 + y) * w + x0, end = s + mw; s < end; s++, i++){
          var v = src[s];
          dst[i] = 0xff000000 | (v & 0x0000ff00) | ((v >>> 16) & 0xff) | ((v & 0xff) << 16);   // BGRA → RGBA, opaque
        }
      ctx.putImageData(img, 0, 0);
      url = null; saved = false;
      last = Date.now();
    }
    function onFrame(px, w, h){
      frame = { px:px, w:w, h:h };
      if (Date.now() - last >= 500) copy();
      else if (!timer) timer = setTimeout(copy, 500 - (Date.now() - last));
    }
    return {
      hook: function(){
        var gl = window.Module && Module.ctx;
        if (HOOKS.gl || !gl) return;
        HOOKS.gl = true;
        var orig = gl.texSubImage2D;
        gl.texSubImage2D = function(target, level, x, y, w, h, format, type, px){
          var r = orig.apply(this, arguments);
          if (window.__ja2Guide) window.__ja2Guide.frame(x, y, w, h, px);
          return r;
        };
      },
      // One frame the engine uploaded (from the texSubImage2D hook).
      frame: function(x, y, w, h, px){
        var c = Module.canvas;
        if (!broken && window.__ja2Screen === MAP && px && px.buffer && !x && !y && w === c.width && h === c.height && w >= 640 && h >= 480){
          try { onFrame(px, w, h); } catch(e){ broken = true; console.error('[guide] map copy stopped', e); }
        }
      },
      // A data: URL of the copy, or null if the player has not been on the strategic map yet.
      url: function(){
        if (!url && canvas) url = canvas.toDataURL('image/png');
        return url;
      },
      // Called when the player leaves the strategic map or opens the guide.
      save: function(){
        if (saved || !canvas) return;
        saved = true;
        try { localStorage.setItem(MAP_COPY, this.url()); } catch(e){}
      },
      leave: function(){ clearTimeout(timer); timer = 0; frame = null; }
    };
  })();

  // --- Guide data --------------------------------------------------------------------------------------
  function load(){
    if (guide) return Promise.resolve(guide);
    if (!loading) loading = fetch('guide.json').then(function(r){
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function(g){
      guide = g;
      if (!st.cats){ st.cats = {}; for (var c in g.categories) st.cats[c] = g.categories[c].default; }
      return g;
    }).catch(function(e){ loading = null; throw e; });
    return loading;
  }
  function place(key){ return guide.places[key] || null; }
  function townOf(p){
    for (var i = 0; i < TOWNS.length; i++) if (p.name.indexOf(TOWNS[i]) === 0) return TOWNS[i];
    return null;
  }
  // Hidden places (Tixa, Orta) stay out of sight until the player has been in their sector, or the
  // engine says they were found (live game data).
  function visible(key){
    var p = place(key);
    return !!p && (!p.hidden || st.hidden || st.seen.indexOf(sectorOf(key)) >= 0 || liveFound(sectorOf(key)));
  }

  // --- Live game data (spoilers): what the engine knows, see decisions/2026-12-19-live-game-data-in-the-guide.md
  // Module._ja2_world_report() (engine patches 0006–0008) puts one JSON object into window.__ja2World: where
  // every person is, the quests, the facts, the secret places, the enemies, the items here. Read when the
  // player opens the guide or taps in it, and shortly after a screen change for the badges; never from inside
  // a call of the engine (the map and file hooks), where its data may be half loaded. Older engines have none.
  var live = null, liveTimer = 0;
  function liveSupported(){ return !!(window.Module && typeof Module._ja2_world_report === 'function'); }
  function readLive(){
    live = null;
    if (!st.live || !liveSupported()) return;
    try { if (Module._ja2_world_report()) live = JSON.parse(window.__ja2World); } catch(e){ console.warn('[guide] live data', e); }
  }
  function scheduleLive(){
    if (!st.live || !liveSupported()) return;
    clearTimeout(liveTimer);
    liveTimer = setTimeout(function(){ liveTimer = 0; readLive(); refreshBadge(); }, 500);
  }
  // A tip's done: conditions (walkthrough/README.md, Authoring), all of which must hold.
  function personNamed(name){
    var n = name.toLowerCase();
    for (var i = 0; i < live.people.length; i++) if (live.people[i].name.toLowerCase() === n) return live.people[i];
    return null;
  }
  function isDone(t){
    if (!live || !t.done || !t.done.length) return false;
    return t.done.every(function(c){
      var p, e;
      switch (c[0]){
        case 'quest': return live.quests.some(function(q){ return q.id === c[1] && q.state === 2; });
        case 'recruited': p = personNamed(c[1]); return !!p && (p.team || p.recruited);
        case 'dead': p = personNamed(c[1]); return !!p && p.dead;
        case 'fact': return (live.facts || []).indexOf(c[1]) >= 0;
        case 'cleared': e = enemiesAt(sectorOf(c[1]), +(c[1].split('_B')[1] || 0)); return !e || !enemyCount(e);
        case 'found': return liveFound(c[1]);
      }
      return false;
    });
  }
  function liveFound(sector){
    return !!live && live.secrets.some(function(s){ return s.found && s.sector === sector; });
  }
  // People worth showing: the characters of Arulco and the player's own team. Unhired mercs live in
  // the laptop, and a few profiles are unused placeholders (RPC65).
  function people(){
    return live ? live.people.filter(function(p){
      return (p.team || p.kind === 'rpc' || p.kind === 'npc') && !/^(RPC|NPC)\d+$/.test(p.name);
    }) : [];
  }
  function personKey(p){ return p.sector ? p.sector + (p.level ? '_B' + p.level : '') : null; }
  function peopleAt(sector){ return people().filter(function(p){ return p.sector === sector; }); }
  function personState(p){
    var out = [];
    if (p.dead) out.push('dead');
    else if (p.team) out.push(p.escort ? 'escorted' : 'on your team');
    else if (p.kind === 'rpc') out.push('can be recruited');
    if (p.angry && !p.dead) out.push('angry with you');
    if (p.left) out.push('left Arulco');
    if (p.away && !p.dead && !p.team) out.push('not there now');
    return out;
  }
  function levelsOf(sector){
    var out = [];
    ['', '_B1', '_B2', '_B3'].forEach(function(s){ if (visible(sector + s)) out.push(sector + s); });
    return out;
  }

  // --- Drawing -----------------------------------------------------------------------------------------
  var CSS = [
    '#ja2-guide-btn{position:fixed;z-index:50;top:calc(env(safe-area-inset-top) + 8px);right:calc(env(safe-area-inset-right) + 8px);',
    ' width:40px;height:40px;border-radius:50%;border:1px solid rgba(201,189,160,.45);background:rgba(12,10,8,.55);color:#c9bda0;',
    ' display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer;touch-action:manipulation;',
    ' -webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none}',
    '#ja2-guide-btn:active{background:rgba(198,154,82,.35);border-color:#c69a52}',
    '#ja2-guide-btn[hidden]{display:none}',
    '#ja2-guide-btn svg{width:22px;height:22px}',
    '#ja2-guide-btn .badges{position:absolute;top:100%;right:0;margin-top:3px;display:flex;gap:2px;pointer-events:none}',
    '#ja2-guide-btn .badges i{min-width:18px;height:18px;padding:0 5px;box-sizing:border-box;border-radius:9px;color:#0c0a08;',
    ' font:700 11px/18px sans-serif;font-style:normal;text-align:center;box-shadow:0 0 0 1px rgba(12,10,8,.7)}',
    '#ja2-marks{position:fixed;inset:0;z-index:40;pointer-events:none}',
    '#ja2-marks[hidden],#ja2-marks-off[hidden]{display:none}',
    '#ja2-marks i{position:absolute;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;box-sizing:border-box;border:2.5px solid;',
    ' box-shadow:0 0 0 1.5px rgba(12,10,8,.8),inset 0 0 0 1.5px rgba(12,10,8,.8);animation:ja2-mark 1.6s ease-in-out infinite}',
    '@keyframes ja2-mark{50%{transform:scale(1.3)}}',
    '#ja2-marks-off{position:fixed;z-index:50;top:calc(env(safe-area-inset-top) + 8px);right:calc(env(safe-area-inset-right) + 56px);',
    ' height:40px;padding:0 12px;border-radius:20px;border:1px solid rgba(192,154,217,.6);background:rgba(12,10,8,.7);color:#e2cdf0;',
    ' font:600 13px/1 system-ui,-apple-system,sans-serif;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}',
    '#ja2-guide{position:fixed;z-index:9000;inset:0;display:flex;flex-direction:column;background:#0c0a08;color:#c9bda0;',
    ' padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);',
    ' font:400 15px/1.4 system-ui,-apple-system,sans-serif;-webkit-text-size-adjust:100%}',
    '#ja2-guide button{font:inherit;color:#f3e2bd;background:rgba(43,34,22,.9);border:1px solid rgba(201,189,160,.45);border-radius:7px;',
    ' height:36px;padding:0 12px;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}',
    '#ja2-guide button:active,#ja2-guide button.on{background:rgba(198,154,82,.35);border-color:#c69a52}',
    '#ja2-guide .head{display:flex;align-items:center;gap:6px;padding:6px 10px;flex-wrap:wrap;-webkit-user-select:none;user-select:none}',
    '#ja2-guide .head .title{font-weight:600;color:#f3e2bd;margin-right:6px}',
    '#ja2-guide .head .gap{flex:1}',
    '#ja2-guide .cats{display:flex;flex-wrap:wrap;gap:6px;padding:4px 10px 10px;border-bottom:1px solid rgba(198,154,82,.25)}',
    '#ja2-guide .cats[hidden]{display:none}',
    '#ja2-guide .cats label{display:flex;align-items:center;gap:6px;padding:4px 10px;border-radius:14px;background:rgba(43,34,22,.9);',
    ' border:1px solid rgba(201,189,160,.3);cursor:pointer;-webkit-user-select:none;user-select:none}',
    '#ja2-guide .cats input{margin:0;accent-color:#c69a52}',
    '#ja2-guide .body{flex:1;min-height:0;display:flex;gap:12px;padding:0 10px 10px}',
    '#ja2-guide .side{flex:none;display:flex;flex-direction:column;min-height:0}',
    '#ja2-guide .grid{height:calc(100% - 22px);max-width:100%;display:block;touch-action:manipulation;-webkit-user-select:none;user-select:none}',
    '#ja2-guide .legend{height:22px;display:flex;align-items:center;gap:10px;font-size:12px;color:#a5987e;white-space:nowrap;overflow:hidden}',
    '#ja2-guide .legend i{display:inline-block;width:10px;height:10px;margin-right:4px;vertical-align:-1px}',
    '#ja2-guide .list{overflow:auto;-webkit-overflow-scrolling:touch;width:220px;display:flex;flex-direction:column;gap:2px}',
    '#ja2-guide .list button{text-align:left;height:auto;min-height:34px;padding:6px 10px;background:none;border-color:transparent;color:#c9bda0}',
    '#ja2-guide .list button.on{color:#f3e2bd;background:rgba(198,154,82,.25)}',
    '#ja2-guide .entry{flex:1;min-width:0;overflow:auto;-webkit-overflow-scrolling:touch;padding-right:4px}',
    '#ja2-guide h2{margin:4px 0 2px;font-size:18px;color:#f3e2bd;font-weight:600}',
    '#ja2-guide .where{font-size:13px;color:#a5987e;margin-bottom:6px}',
    '#ja2-guide .here{color:#e9d39f}',
    '#ja2-guide .levels{display:flex;gap:6px;margin:6px 0}',
    '#ja2-guide .levels button{height:30px;padding:0 10px;font-size:13px}',
    '#ja2-guide .summary{margin:6px 0 10px}',
    '#ja2-guide .tipsbar{display:flex;align-items:center;justify-content:flex-end;gap:12px;margin:6px 0 -2px}',
    '#ja2-guide .tipsbar label{display:flex;align-items:center;gap:6px;font-size:13px;color:#c9bda0;cursor:pointer;-webkit-user-select:none;user-select:none}',
    '#ja2-guide .tipsbar input{margin:0;accent-color:#c69a52}',
    '#ja2-guide .tipsbar button{height:28px;font-size:13px}',
    '#ja2-guide .grphead{margin:8px 0 0;padding:8px 10px;border-radius:8px;background:rgba(43,34,22,.9);border:1px solid rgba(201,189,160,.3);',
    ' cursor:pointer;display:flex;align-items:center;gap:8px;-webkit-user-select:none;user-select:none}',
    '#ja2-guide .grphead:not([data-grp]){cursor:default}',
    '#ja2-guide .grphead:not([data-grp]) .arrow{display:none}',
    '#ja2-guide .grphead .count{flex:1;color:#a5987e;font-size:13px}',
    '#ja2-guide .grphead .arrow{color:#c69a52;font-size:13px}',
    '#ja2-guide .grp .tip{margin-left:14px}',
    '#ja2-guide .tip .nr{font-size:12px;color:#857a64;margin-right:6px}',
    '#ja2-guide .tip{margin:8px 0;padding:8px 10px;border-radius:8px;background:rgba(43,34,22,.6);border:1px solid rgba(201,189,160,.18);cursor:pointer}',
    '#ja2-guide .tip p{margin:6px 0 0}',
    '#ja2-guide .tip .l1{color:#e7dcc2}',
    '#ja2-guide .tip .more{margin-top:6px;font-size:13px;color:#c69a52}',
    '#ja2-guide .tip .note{margin-top:6px;font-size:13px;color:#a5987e}',
    '#ja2-guide .tip .src{margin-top:6px;font-size:12px;color:#857a64}',
    '#ja2-guide .tip .src a{color:#a5987e}',
    '#ja2-guide .tip .hide{float:right;font-size:12px;color:#857a64;padding:0 0 4px 8px}',
    '#ja2-guide .chip{display:inline-block;font-size:12px;line-height:18px;padding:0 7px;border-radius:9px;margin-right:4px;color:#0c0a08;font-weight:600}',
    '#ja2-guide .flag{display:inline-block;font-size:12px;line-height:16px;padding:0 6px;border-radius:9px;margin-right:4px;border:1px solid #d9734e;color:#e8a184}',
    '#ja2-guide .flag.done{border-color:#9cbf72;color:#b9d79a}',
    '#ja2-guide .off{margin:12px 0;font-size:13px;color:#a5987e}',
    '#ja2-guide .off button{height:28px;font-size:13px;margin-left:6px}',
    '#ja2-guide .empty{color:#a5987e;margin:10px 0}',
    '#ja2-guide .live{margin:8px 0 10px;padding:8px 10px;border-radius:8px;border:1px solid rgba(192,154,217,.45);background:rgba(192,154,217,.08)}',
    '#ja2-guide .live h3{margin:0 0 4px;font-size:13px;font-weight:600;color:#c09ad9;text-transform:uppercase;letter-spacing:.04em}',
    '#ja2-guide .person{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 8px;padding:5px 0;border-top:1px solid rgba(201,189,160,.1)}',
    '#ja2-guide .live h3 + .person{border-top:0}',
    '#ja2-guide .person .nm{color:#f3e2bd;font-weight:600;min-width:6em}',
    '#ja2-guide .person .full{color:#857a64;font-size:13px;flex:1 1 8em;min-width:0}',
    '#ja2-guide .person .st{font-size:12px;color:#c09ad9;white-space:nowrap;margin-left:auto}',
    '#ja2-guide .person .st.dead{color:#e0835f}',
    '#ja2-guide .person button{height:26px;padding:0 8px;font-size:13px;flex:none}',
    '#ja2-guide .person.gone .nm{color:#a5987e;text-decoration:line-through}',
    '#ja2-guide .quest{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 8px;padding:5px 0;border-top:1px solid rgba(201,189,160,.1)}',
    '#ja2-guide .quest .qn{min-width:12em;flex:1 1 12em}',
    '#ja2-guide .quest .qp{display:flex;flex-wrap:wrap;gap:4px}',
    '#ja2-guide .quest button,#ja2-guide .live h3 button{height:26px;padding:0 8px;font-size:13px}',
    '#ja2-guide .live h3 button{float:right;margin-top:-4px;text-transform:none;letter-spacing:0}',
    '#ja2-guide .live h3 + .quest{border-top:0}',
    '#ja2-guide .livenote{font-size:12px;color:#857a64;margin:4px 0 10px}',
    '#ja2-guide .cats label.spoiler{border-color:rgba(192,154,217,.6)}',
    '#ja2-guide .cats .limits{flex-basis:100%;margin:2px 4px 0;font-size:12px;color:#a5987e;max-width:60em}',
    '@media (max-width:640px) and (orientation:portrait){',
    ' #ja2-guide .body{flex-direction:column}',
    ' #ja2-guide .grid{height:auto;width:100%}',
    ' #ja2-guide .list{width:auto;max-height:30vh}',
    '}',
    '@media (max-height:440px){#ja2-guide{font-size:14px}#ja2-guide .head{padding:4px 8px}#ja2-guide button{height:32px}}'
  ].join('\n');
  var CAT_COLOR = { essential:'#dcb56c', warning:'#e0835f', recommended:'#9cbf72', subquest:'#7fb0d1', loot:'#d1b267',
                    recruit:'#c09ad9', secret:'#a6a39a', mechanic:'#a9b4bf' };
  var KIND = { town:'Town', sam:'SAM site', mine:'Mine', underground:'Underground', wilderness:'Wilderness',
               special:'Special place', screen:'Screen', topic:'Topic' };
  var BOOK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
             '<path d="M12 6c-2-1.5-5-2-8-1.5v14c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-14c-3-.5-6 0-8 1.5z"/><path d="M12 6v14"/></svg>';

  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }); }
  function label(key){
    if (key.indexOf(':') > 0) return '';
    var m = key.match(/^([A-P]\d+)(?:_B(\d))?$/);
    return m[2] ? m[1] + ', level ' + m[2] + ' below ground' : m[1];
  }

  // The 16×16 sector grid. Over the player's own strategic map when the page has a copy of it (see
  // mapCopy), otherwise drawn from the guide's own data only. Sectors in the copy are 21×18 px, here
  // half that; without it 10×10. Nothing from the game data is stored in the repository.
  function gridSvg(selSector){
    var img = mapCopy.url(), CW = img ? MAP_CELL_W / 2 : 10, CH = img ? MAP_CELL_H / 2 : 10, O = 8;
    var W = O + 16 * CW + 1, H = O + 16 * CH + 1, towns = {};
    var out = ['<svg class="grid" viewBox="0 0 ' + W + ' ' + H + '" style="aspect-ratio:' + W + '/' + H + '" role="img" aria-label="Sector map">'];
    for (var r = 0; r < 16; r++){
      out.push('<text x="' + (O / 2) + '" y="' + (O + r * CH + CH / 2 + 1.6) + '" font-size="4.5" fill="#857a64" text-anchor="middle">' + ROWS[r] + '</text>');
      out.push('<text x="' + (O + r * CW + CW / 2) + '" y="5.5" font-size="4.5" fill="#857a64" text-anchor="middle">' + (r + 1) + '</text>');
    }
    if (img) out.push('<image href="' + img + '" x="' + O + '" y="' + O + '" width="' + 16 * CW + '" height="' + 16 * CH + '" preserveAspectRatio="none"/>');
    for (r = 0; r < 16; r++) for (var c = 0; c < 16; c++){
      var sector = ROWS[r] + (c + 1), x = O + c * CW, y = O + r * CH;
      var lv = levelsOf(sector), p = visible(sector) ? place(sector) : null, fill = img ? 'transparent' : 'rgba(201,189,160,.04)';
      if (p && !img){
        var town = townOf(p);
        if (p.kind === 'sam') fill = 'rgba(214,96,70,.45)';
        else if (town) fill = 'rgba(198,154,82,.42)';
        else fill = 'rgba(150,170,130,.28)';
        if (town && (p.kind !== 'underground')) (towns[town] = towns[town] || []).push([x, y]);
      } else if (lv.length && !img) fill = 'rgba(201,189,160,.12)';
      out.push('<rect data-s="' + sector + '" x="' + x + '" y="' + y + '" width="' + CW + '" height="' + CH + '" fill="' + fill + '"' +
               (img ? '' : ' stroke="rgba(201,189,160,.16)" stroke-width=".3"') + '/>');
      if (img && lv.length)                                   // tips here
        out.push('<circle cx="' + (x + CW - 2) + '" cy="' + (y + 2) + '" r="1.3" fill="#dcb56c" stroke="#0c0a08" stroke-width=".4" pointer-events="none"/>');
      var here = live ? peopleAt(sector).filter(function(q){ return !q.dead && !q.team && !q.left; }) : [];
      if (here.length)                                        // people here (live game data)
        out.push('<circle cx="' + (x + 2.2) + '" cy="' + (y + CH - 2.2) + '" r="1.4" fill="' +
                 (here.some(function(q){ return q.kind === 'rpc'; }) ? CAT_COLOR.recruit : '#e7dcc2') + '" stroke="#0c0a08" stroke-width=".4" pointer-events="none"/>');
      var foe = live ? enemiesAt(sector, 0) : null;
      if (foe)                                                // enemies here (live game data)
        out.push('<text x="' + (x + .8) + '" y="' + (y + 4.4) + '" font-size="4.2" font-weight="700" fill="' + (soldiers(foe) ? '#ff6a4d' : '#e0a35f') +
                 '" stroke="#0c0a08" stroke-width=".9" paint-order="stroke" pointer-events="none">' + enemyCount(foe) + '</text>');
      if (p && p.kind === 'mine' && !img) out.push('<path d="M' + (x + 2) + ' ' + (y + 2) + 'l2 0 -2 2z" fill="#e9d39f" pointer-events="none"/>');
      if (lv.some(function(k){ return k !== sector; }))       // something below ground
        out.push('<path d="M' + (x + CW - 2) + ' ' + (y + CH - 3.5) + 'l-2 2.5h4z" fill="#c9bda0" stroke="#0c0a08" stroke-width=".3" pointer-events="none"/>');
    }
    for (var t in towns){
      var cs = towns[t], cx = 0, cy = 0;
      cs.forEach(function(p){ cx += p[0] + CW / 2; cy += p[1] + CH / 2; });
      cx /= cs.length; cy /= cs.length;
      out.push('<text x="' + cx.toFixed(1) + '" y="' + (cy + 1.6).toFixed(1) + '" font-size="4.6" font-weight="600" fill="#f3e2bd" text-anchor="middle"' +
               ' stroke="#0c0a08" stroke-width="1.1" paint-order="stroke" pointer-events="none">' + esc(t) + '</text>');
    }
    if (current){
      var cs2 = sectorOf(current), cr = ROWS.indexOf(cs2[0]), cc = +cs2.slice(1) - 1;
      out.push('<rect x="' + (O + cc * CW + .6) + '" y="' + (O + cr * CH + .6) + '" width="' + (CW - 1.2) + '" height="' + (CH - 1.2) + '" fill="none" stroke="#fff" stroke-width=".7" stroke-dasharray="1.6 1" pointer-events="none"/>');
    }
    if (selSector){
      var sr = ROWS.indexOf(selSector[0]), sc = +selSector.slice(1) - 1;
      out.push('<rect x="' + (O + sc * CW) + '" y="' + (O + sr * CH) + '" width="' + CW + '" height="' + CH + '" fill="none" stroke="#dcb56c" stroke-width="1" pointer-events="none"/>');
    }
    out.push('</svg>');
    out.push('<div class="legend">' + (img
      ? '<span><i style="background:#dcb56c;border-radius:50%"></i>Tips</span>'
      : '<span><i style="background:rgba(198,154,82,.6)"></i>Town</span>' +
        '<span><i style="background:rgba(214,96,70,.6)"></i>SAM</span>' +
        '<span><i style="background:rgba(150,170,130,.45)"></i>Other</span>' +
        '<span><i style="background:linear-gradient(135deg,#e9d39f 40%,transparent 40%)"></i>Mine</span>') +
      '<span><i style="background:#c9bda0;clip-path:polygon(50% 20%,100% 100%,0 100%)"></i>Below ground</span>' +
      (live ? '<span><i style="background:' + CAT_COLOR.recruit + ';border-radius:50%"></i>Recruitable</span>' +
              '<span><i style="background:#e7dcc2;border-radius:50%"></i>People</span>' +
              '<span style="color:#ff6a4d;font-weight:700">3</span><span style="margin-left:-6px">Enemies</span>' : '') +
      '<span><i style="outline:1px dashed #fff;outline-offset:-2px"></i>You are here</span></div>');
    return out.join('');
  }

  var NEXT = ['Tap for a hint', 'Tap for more', 'Tap for the solution'];
  function tipHtml(t, nr){
    var open = st.full ? t.levels.length : Math.min(st.lvl[t.id] || 0, t.levels.length), cat = guide.categories[t.category];
    var h = ['<div class="tip" data-tip="' + esc(t.id) + '">'];
    if (open && !st.full) h.push('<span class="hide" data-hide="' + esc(t.id) + '">Hide</span>');
    var num = nr ? '<span class="nr">' + nr + '.</span>' : '';      // inline in the first line, not a line of its own
    if (!nr) h.push('<span class="chip" style="background:' + (CAT_COLOR[t.category] || '#ccc') + '">' + esc(cat ? cat.label : t.category) + '</span>');
    (t.flags || []).forEach(function(f){ h.push('<span class="flag">' + esc(f.replace('-', ' ')) + '</span>'); });
    if (isDone(t)) h.push('<span class="flag done">done</span>');
    for (var i = 0; i < open; i++) h.push('<p class="l' + (i + 1) + '">' + (i ? '' : num) + esc(t.levels[i]) + '</p>');
    if (open < t.levels.length) h.push('<div class="more">' + (open ? '' : num) + NEXT[open] + '</div>');
    else {
      if (t.disputed) h.push('<div class="note">The sources differ: ' + esc(t.disputed) + '</div>');
      if (t.differs) h.push('<div class="note">In 1.13 or mods: ' + esc(t.differs) + '</div>');
      if (t.sources && t.sources.length) h.push('<div class="src">Sources: ' + t.sources.map(function(s){
        return s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.label) + '</a>' : esc(s.label);
      }).join('; ') + '</div>');
    }
    h.push('</div>');
    return h.join('');
  }
  var shownNow = { groups:[], tips:[] };                   // what the entry on screen shows, for Open all
  function allOpen(){
    return st.full || shownNow.tips.every(function(t){ return (st.lvl[t.id] || 0) > 0; }) &&
           shownNow.groups.every(function(g){ return st.grp[g.id]; });
  }
  function entryHtml(key, levels){
    var p = visible(key) ? place(key) : null, h = [];
    var here = current && (current === key || (key.indexOf(':') < 0 && sectorOf(current) === sectorOf(key)));
    if (key.indexOf(':') < 0){
      var sp = place(sectorOf(key));
      h.push('<h2>' + esc(p ? p.name : (visible(sectorOf(key)) && sp ? sp.name : 'Sector ' + sectorOf(key))) + '</h2>');
      h.push('<div class="where">' + esc(label(key)) + (p ? ' · ' + esc(KIND[p.kind] || p.kind) : '') +
             (here ? ' · <span class="here">you are here</span>' : '') + '</div>');
      if (levels && levels.length > 1 || (levels && levels.length === 1 && levels[0] !== sectorOf(key))){
        h.push('<div class="levels">');
        ['', '_B1', '_B2', '_B3'].forEach(function(s){
          var k = sectorOf(key) + s;
          if (s === '' || levels.indexOf(k) >= 0)
            h.push('<button type="button" data-level="' + k + '"' + (k === key ? ' class="on"' : '') + '>' + (s ? 'B' + s.slice(2) : 'Surface') + '</button>');
        });
        h.push('</div>');
      }
    } else if (p){
      h.push('<h2>' + esc(p.name) + '</h2><div class="where">' + esc(KIND[p.kind] || p.kind) + '</div>');
    }
    var liveHere = live && key.indexOf(':') < 0 ? hereHtml(key) : '';
    if (!p){ h.push(liveHere + '<p class="empty">No tips for this place.</p>'); return h.join(''); }
    h.push('<p class="summary">' + esc(p.summary) + '</p>' + liveHere);
    // Tips of one category come as one group: a collapsed header with the count, the tips inside.
    // With live game data, tips that no longer apply fold away (done: in the guide's data).
    var off = 0, done = 0, groups = [], byCat = {};
    p.tips.forEach(function(t){
      if (!st.cats[t.category]){ off++; return; }
      if (isDone(t)){ done++; if (!st.showDone) return; }
      if (!byCat[t.category]){ byCat[t.category] = { cat:t.category, id:key + '|' + t.category, tips:[] }; groups.push(byCat[t.category]); }
      byCat[t.category].tips.push(t);
    });
    shownNow = { groups:groups.filter(function(g){ return g.tips.length > 1; }),
                 tips:groups.reduce(function(a, g){ return a.concat(g.tips); }, []) };
    if (shownNow.tips.length){
      h.push('<div class="tipsbar"><label><input type="checkbox" data-cat="*full"' + (st.full ? ' checked' : '') + '>Always show full contents</label>' +
             (shownNow.tips.length > 1 ? '<button type="button" data-act="alltips">' + (allOpen() ? 'Close all' : 'Open all') + '</button>' : '') + '</div>');
    }
    groups.forEach(function(g){
      if (g.tips.length === 1) return h.push(tipHtml(g.tips[0]));
      var cat = guide.categories[g.cat], on = st.full || !!st.grp[g.id];
      h.push('<div class="grp"><div class="grphead"' + (st.full ? '' : ' data-grp="' + esc(g.id) + '"') + '><span class="chip" style="background:' + (CAT_COLOR[g.cat] || '#ccc') + '">' +
             esc(cat ? cat.label : g.cat) + '</span><span class="count">' + g.tips.length + ' tips</span><span class="arrow">' + (on ? '▲' : '▼') + '</span></div>');
      if (on) g.tips.forEach(function(t, i){ h.push(tipHtml(t, i + 1)); });
      h.push('</div>');
    });
    if (done) h.push('<div class="off">' + done + (done === 1 ? ' tip is' : ' tips are') + ' done, says the game.' +
                     '<button type="button" data-act="showdone">' + (st.showDone ? 'Hide' : 'Show') + '</button></div>');
    if (off) h.push('<div class="off">' + off + (off === 1 ? ' tip is' : ' tips are') + ' in categories that are switched off.' +
                    '<button type="button" data-act="cats">Categories</button></div>');
    return h.join('');
  }
  // --- Live game data: who is in a sector, the People and Quests tabs ---------------------------------------
  function personHtml(p, withSector){
    var s = personState(p), k = personKey(p);
    return '<div class="person' + (p.dead || p.left ? ' gone' : '') + '"><span class="nm">' + esc(p.name) + '</span>' +
           '<span class="full">' + (p.full && p.full !== p.name ? esc(p.full) : '') + '</span>' +
           (s.length ? '<span class="st' + (p.dead ? ' dead' : '') + '">' + esc(s.join(', ')) + '</span>' : '') +
           (withSector && k ? '<button type="button" data-goto="' + esc(k) + '">' + esc(k.replace('_B', ' B')) + '</button>' : '') + '</div>';
  }
  function hereHtml(key){
    var lv = +(key.split('_B')[1] || 0), sector = sectorOf(key), h = [];
    var ps = peopleAt(sector).filter(function(p){ return (p.level || 0) === lv && !p.team; });
    if (ps.length) h.push('<div class="live"><h3>Who is here now</h3>' + ps.map(function(p){ return personHtml(p); }).join('') + '</div>');
    var e = enemiesAt(sector, lv);
    if (e) h.push('<div class="live enemies"><h3>Enemies here now</h3>' + enemyLines(e).map(function(l){ return '<div class="quest">' + esc(l) + '</div>'; }).join('') + '</div>');
    var it = live.items, si = sectorItems;
    if (it && it.sector === sector && (it.level || 0) === lv) h.push(itemsHtml(it.list, true));
    else if (si && si.sector === sector && si.level === lv)
      h.push(si.list ? itemsHtml(si.list, false) : '<div class="live"><h3>Items</h3><p class="livenote">' + NOT_ENTERED + '</p></div>');
    return h.join('');
  }
  var NOT_ENTERED = 'You have not been here yet. The game takes a sector\'s items from its map only when you first enter it, ' +
                    'and only then decides which of them exist: until then nobody knows, not even the game.';
  // The items of the sector on the map tab when it is not the loaded one: Module._ja2_sector_items (engine patch
  // 0008) reads them from the sector's temp file. Read with the live data, on the player's taps.
  var sectorItems = null;
  function readSectorItems(){
    sectorItems = null;
    if (!live || st.tab !== 'map' || !(window.Module && typeof Module._ja2_sector_items === 'function')) return;
    var key = st.sel || current || 'A9', sector = sectorOf(key), lv = +(key.split('_B')[1] || 0);
    if (live.items && live.items.sector === sector && (live.items.level || 0) === lv) return;
    try {
      var ok = Module._ja2_sector_items(ROWS.indexOf(sector[0]) * 16 + (+sector.slice(1) - 1), lv);
      sectorItems = { sector:sector, level:lv, list:ok ? JSON.parse(window.__ja2Items).list : null };
    } catch(e){ console.warn('[guide] sector items', e); }
  }
  function enemiesAt(sector, lv){
    var e = null;
    (live.enemies || []).forEach(function(x){ if (x.sector === sector && (x.level || 0) === lv) e = x; });
    return e;
  }
  function soldiers(e){ return e.troops + e.elites + e.admins; }
  function enemyCount(e){ return soldiers(e) + e.creatures + e.cats; }
  function enemyLines(e){
    var out = [], kinds = [];
    if (e.elites) kinds.push(e.elites + ' elite');
    if (e.troops) kinds.push(e.troops + ' regular');
    if (e.admins) kinds.push(e.admins + ' admin');
    if (soldiers(e)) out.push(soldiers(e) + (soldiers(e) === 1 ? ' soldier: ' : ' soldiers: ') + kinds.join(', ') +
                              (e.moving ? ' (' + e.moving + ' on the move)' : ''));
    if (e.creatures) out.push(e.creatures + (e.creatures === 1 ? ' creature' : ' creatures'));
    if (e.cats) out.push(e.cats + (e.cats === 1 ? ' bloodcat' : ' bloodcats'));
    return out;
  }
  // Visibility (Handle_Items.h): 1 seen by the player, 0 and -1 not seen yet, -2 in a container, -3 buried, -4 hidden.
  // The kinds and colours are those of the marks on the tactical screen (itemMarks in the game state).
  var ITEM_KIND = { '1':'seen', '0':'unseen', '-1':'unseen', '-2':'box', '-3':'buried', '-4':'hidden' };
  var KIND_TEXT = { trap:'trap', hidden:'hidden', buried:'buried', box:'in a container', unseen:'not seen yet', seen:'seen' };
  var KIND_COLOR = { trap:'#ff5a40', hidden:'#c09ad9', buried:'#e0a35f', box:'#dcb56c', unseen:'#e7dcc2', seen:'#857a64' };
  var KIND_RANK = { trap:0, hidden:1, buried:2, box:3, unseen:4, seen:5 };
  function itemsHtml(list, loaded){
    if (!list.length) return '<div class="live"><h3>Items</h3><p class="livenote">Nothing lies here.</p></div>';
    var rows = {}, order = [];
    list.forEach(function(i){
      var kind = i.trap ? 'trap' : ITEM_KIND[i.vis] || 'unseen', k = i.name + '|' + kind + '|' + (i.roof ? 1 : 0);
      if (!rows[k]){ rows[k] = { name:i.name, kind:kind, roof:i.roof, n:0, money:i.money }; order.push(rows[k]); }
      rows[k].n += i.n;
    });
    order.sort(function(a, b){ return KIND_RANK[a.kind] - KIND_RANK[b.kind] || a.name.localeCompare(b.name); });
    var mark = loaded && marksSupported() && window.__ja2Screen === GAME && sectorOf(current || '') === live.items.sector;
    return '<div class="live"><h3>Items (' + list.length + ')' +
           (mark ? '<button type="button" data-act="marks">' + (marksOn ? 'Hide the marks' : 'Mark on screen') + '</button>' : '') + '</h3>' + order.map(function(r){
      return '<div class="person"><span class="nm">' + (r.money ? '$' + r.n : esc(r.name) + (r.n > 1 ? ' ×' + r.n : '')) + '</span>' +
             '<span class="full"></span><span class="st" style="color:' + KIND_COLOR[r.kind] + '">' + esc(KIND_TEXT[r.kind]) + (r.roof ? ', on a roof' : '') + '</span></div>';
    }).join('') + '</div>';
  }

  // --- Marks on the tactical screen: where the items not seen yet and the traps lie ------------------------
  // Module._ja2_mark_items(1) (engine patch 0008) makes the game state carry itemMarks, in framebuffer px; a
  // layer over the canvas draws them and follows every change (scrolling, picking up). The button next to the
  // book turns them off.
  var marksOn = carried ? carried.marks : false, marksStale = null, marksEl = null, marksOff = null;
  function marksSupported(){ return !!(window.Module && typeof Module._ja2_mark_items === 'function'); }
  function setMarks(on){
    if (!marksSupported()) return;
    try { Module._ja2_mark_items(on ? 1 : 0); } catch(e){ return; }
    marksOn = on;
    marksStale = on ? null : window.__ja2GameState;       // still has the marks until the next frame
    drawMarks();
  }
  function drawMarks(){
    if (!document.body) return;
    var gs = window.__ja2GameState, canvas = window.Module && Module.canvas;
    if (gs && gs.itemMarks && gs !== marksStale) marksOn = true;   // the engine is the one that knows
    var show = marksOn && !box && window.__ja2Screen === GAME;
    if (!marksOff && show){
      marksOff = document.createElement('button');
      marksOff.id = 'ja2-marks-off'; marksOff.type = 'button'; marksOff.textContent = '✕ Item marks';
      marksOff.addEventListener('mouseup', function(e){ e.stopPropagation(); });
      marksOff.addEventListener('click', function(e){ e.stopPropagation(); marksOff.blur(); setMarks(false); });
      document.body.appendChild(marksOff);
    }
    if (marksOff) marksOff.hidden = !show;
    if (!marksEl && show){ marksEl = document.createElement('div'); marksEl.id = 'ja2-marks'; document.body.appendChild(marksEl); }
    if (!marksEl) return;
    var list = show && gs && gs.itemMarks && canvas ? gs.itemMarks : null;
    marksEl.hidden = !list;
    if (!list) return;
    var r = canvas.getBoundingClientRect(), sx = r.width / canvas.width, sy = r.height / canvas.height;
    marksEl.innerHTML = list.map(function(m){
      return '<i style="left:' + (r.left + (m.x + .5) * sx).toFixed(1) + 'px;top:' + (r.top + (m.y + .5) * sy).toFixed(1) + 'px;border-color:' + KIND_COLOR[m.k] + '"></i>';
    }).join('');
  }
  window.addEventListener('ja2state', drawMarks);
  window.addEventListener('resize', drawMarks);
  function byName(a, b){ return a.name.localeCompare(b.name); }
  function peopleHtml(){
    if (!live) return '<p class="empty">The engine reports no live data here.</p>';
    var all = people(), groups = [
      ['Can be recruited', function(p){ return p.kind === 'rpc' && !p.team && !p.dead && !p.left && p.sector; }],
      ['People of Arulco', function(p){ return p.kind === 'npc' && !p.dead && !p.left && p.sector; }],
      ['Your team', function(p){ return p.team; }],
      ['Not on the map now', function(p){ return !p.team && !p.dead && !p.left && !p.sector; }],
      ['Dead or gone', function(p){ return !p.team && (p.dead || p.left); }]
    ];
    var h = ['<p class="livenote">Where everyone is now, straight from the game. People move: this is day ' +
             Math.floor(live.minute / 1440) + ', ' + clock(live.minute) + '.</p>'];   // GetWorldDay: day 1 starts at minute 1440
    groups.forEach(function(g){
      var ps = all.filter(g[1]).sort(byName);
      if (ps.length) h.push('<div class="live"><h3>' + g[0] + ' (' + ps.length + ')</h3>' + ps.map(function(p){ return personHtml(p, true); }).join('') + '</div>');
    });
    return h.join('');
  }
  function clock(min){ var m = min % 1440; return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + m % 60).slice(-2); }
  var QUEST_STATE = ['Not started', 'In progress', 'Done'];
  // The places whose tips belong to a quest (quest: in the guide's data), the ones not found yet left out.
  function questPlaces(id){
    var out = [];
    Object.keys(guide.places).forEach(function(k){
      if (visible(k) && guide.places[k].tips.some(function(t){ return t.quest === id; })) out.push(k);
    });
    return out;
  }
  function placeLabel(k){
    var p = guide.places[k];
    return k.indexOf(':') > 0 ? p.name : p.name + ' (' + k.replace('_B', ' B') + ')';
  }
  function questsHtml(){
    if (!live) return '<p class="empty">The engine reports no live data here.</p>';
    var qs = live.quests.filter(function(q){ return !/^No \d+ Yet$/.test(q.name); }), h = [];
    [1, 2, 0].forEach(function(state){
      var list = qs.filter(function(q){ return q.state === state; });
      if (list.length) h.push('<div class="live"><h3>' + QUEST_STATE[state] + ' (' + list.length + ')</h3>' + list.map(function(q){
        var names = guide.quests || {}, places = questPlaces(q.id);
        return '<div class="quest"><span class="qn">' + esc(names[q.id] || q.name) + '</span>' + (places.length ? '<span class="qp">' +
               places.map(function(k){ return '<button type="button" data-open="' + esc(k) + '">' + esc(placeLabel(k)) + '</button>'; }).join('') + '</span>' : '') + '</div>';
      }).join('') + '</div>');
    });
    h.push('<p class="livenote">The buttons open the places with tips for the quest.</p>');
    return h.join('');
  }

  function listHtml(prefix, sel){
    var h = ['<div class="list">'];
    Object.keys(guide.places).forEach(function(k){
      if (k.indexOf(prefix) === 0)
        h.push('<button type="button" data-entry="' + esc(k) + '"' + (k === sel ? ' class="on"' : '') + '>' + esc(guide.places[k].name) + '</button>');
    });
    h.push('</div>');
    return h.join('');
  }

  function render(){
    if (!box || !guide) return;
    var body = box.querySelector('.body'), html;
    // Fresh game data only on the player's own taps (render.fresh), never when a map read redraws the guide.
    if (render.fresh){ render.fresh = false; readLive(); readSectorItems(); }
    if (!live && LIVE_TABS.indexOf(st.tab) >= 0) st.tab = 'map';
    box.querySelectorAll('[data-tab]').forEach(function(b){
      b.classList.toggle('on', b.dataset.tab === st.tab);
      if (LIVE_TABS.indexOf(b.dataset.tab) >= 0) b.hidden = !live;
    });
    if (st.tab === 'people') html = '<div class="entry">' + peopleHtml() + '</div>';
    else if (st.tab === 'quests') html = '<div class="entry">' + questsHtml() + '</div>';
    else if (st.tab === 'map'){
      var sel = st.sel || current || 'A9', sector = sectorOf(sel);
      html = '<div class="side">' + gridSvg(sector) + '</div><div class="entry">' + entryHtml(sel, levelsOf(sector)) + '</div>';
    } else {
      var prefix = st.tab === 'screens' ? 'screen:' : 'topic:';
      var key = st.entry[st.tab] || '';
      while (key && !guide.places[key]) key = key.indexOf('/') > 0 ? key.slice(0, key.lastIndexOf('/')) : '';   // laptop/funeral → laptop
      if (!key) key = Object.keys(guide.places).filter(function(k){ return k.indexOf(prefix) === 0; })[0];
      html = '<div class="side">' + listHtml(prefix, key) + '</div><div class="entry">' + entryHtml(key) + '</div>';
    }
    var scroll = body.querySelector('.entry'), top = scroll ? scroll.scrollTop : 0;
    body.innerHTML = html;
    if (render.keep) body.querySelector('.entry').scrollTop = top;
    render.keep = false;
    var on = box.querySelector('.cats');
    on.innerHTML = Object.keys(guide.categories).map(function(c){
      return '<label><input type="checkbox" data-cat="' + c + '"' + (st.cats[c] ? ' checked' : '') + '>' +
             '<span class="chip" style="background:' + CAT_COLOR[c] + '">' + esc(guide.categories[c].label) + '</span></label>';
    }).join('') + '<label><input type="checkbox" data-cat="*hidden"' + (st.hidden ? ' checked' : '') + '>Places not found yet</label>' +
      (liveSupported() ? '<label class="spoiler"><input type="checkbox" data-cat="*live"' + (st.live ? ' checked' : '') + '>Live game data (spoilers)</label>' +
                         '<p class="limits">' + LIVE_LIMITS + '</p>' : '');
  }
  var LIVE_TABS = ['people', 'quests'];
  // What the live game data cannot show, by the way the game works, not because something is missing here
  // (decisions/2026-12-19-live-game-data-in-the-guide.md, "Limits").
  var LIVE_LIMITS = 'Live game data reads the running game: where everyone is, the quests, the enemies, the items. ' +
    'Two things nobody can show, by the way the game works: the items of sectors you have never entered (the game ' +
    'takes them from the map only then, and decides then which of them exist), and what only exists during a ' +
    'conversation (who speaks, who stands nearby). A tip folds away as done only where the guide knows what ends it.';

  function onClick(e){
    var el = e.target.closest ? e.target.closest('[data-act],[data-tab],[data-s],[data-level],[data-entry],[data-goto],[data-open],[data-hide],[data-tip],[data-grp],a') : null;
    if (!el) return;
    if (el.tagName === 'BUTTON') el.blur();                // Space/Enter belong to the game, not this button
    if (el.tagName === 'A') return;                       // a source link opens in a new tab
    var d = el.dataset;
    if (d.act === 'close') return close();
    render.fresh = true;
    if (d.act === 'showdone'){ st.showDone = !st.showDone; save(); render.keep = true; render(); return; }
    if (d.act === 'marks'){ setMarks(!marksOn); if (marksOn) close(); else { render.keep = true; render(); } return; }
    if (d.open){
      if (d.open.indexOf(':') < 0){ st.tab = 'map'; st.sel = d.open; }
      else { st.tab = d.open.indexOf('screen:') === 0 ? 'screens' : 'topics'; st.entry[st.tab] = d.open; }
      save(); render(); return;
    }
    if (d.act === 'cats'){ box.querySelector('.cats').hidden = !box.querySelector('.cats').hidden; return; }
    if (d.act === 'alltips'){                              // closed tips open to their first hint; all open → close all
      var was = allOpen();
      if (was) st.full = false;                            // Close all also ends "Always show full contents"
      shownNow.groups.forEach(function(g){ if (was) delete st.grp[g.id]; else st.grp[g.id] = true; });
      shownNow.tips.forEach(function(t){ if (was) delete st.lvl[t.id]; else if (!st.lvl[t.id]) st.lvl[t.id] = 1; });
      save(); render.keep = true; render(); return;
    }
    if (d.grp){ if (st.grp[d.grp]) delete st.grp[d.grp]; else st.grp[d.grp] = true; save(); render.keep = true; render(); return; }
    if (d.tab){ st.tab = d.tab; save(); render(); return; }
    if (d.s){ st.sel = d.s; save(); render(); return; }
    if (d.level){ st.sel = d.level; save(); render(); return; }
    if (d.entry){ st.entry[st.tab] = d.entry; save(); render(); return; }
    if (d.goto){ st.tab = 'map'; st.sel = d.goto; save(); render(); return; }
    if (d.hide){ delete st.lvl[d.hide]; save(); render.keep = true; render(); return; }
    if (d.tip){
      var t = null;
      for (var k in guide.places) guide.places[k].tips.forEach(function(x){ if (x.id === d.tip) t = x; });
      if (t && (st.lvl[t.id] || 0) < t.levels.length){ st.lvl[t.id] = (st.lvl[t.id] || 0) + 1; save(); render.keep = true; render(); }
    }
  }
  function onChange(e){
    var c = e.target.dataset && e.target.dataset.cat;
    if (!c) return;
    if (c === '*hidden') st.hidden = e.target.checked; else if (c === '*live') st.live = e.target.checked; else if (c === '*full') st.full = e.target.checked; else st.cats[c] = e.target.checked;
    save(); render.fresh = true; render.keep = true; render(); refreshBadge();
  }
  // While the guide is open the game gets no keys; Escape closes it.
  function onKey(e){
    if (!box) return;
    e.stopImmediatePropagation();
    if (e.type === 'keydown' && !e.repeat && (e.key === 'Escape' || (e.code === SHORTCUT && !e.ctrlKey && !e.metaKey && !e.altKey))) close();
  }
  // The shortcut opens the guide where its button shows (not while a real text field has the focus).
  function onShortcut(e){
    if (box || e.code !== SHORTCUT || e.ctrlKey || e.metaKey || e.altKey || !btn || btn.hidden) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || (t && t.isContentEditable)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!e.repeat) open();
  }
  function titleText(){ return 'Guide (' + keyLabel + ')' + (hintText ? ': ' + hintText : ''); }
  // The numbers on the book: the tips of the entry the overlay would open at (the sector loaded last, or the
  // laptop page / shop / autoresolve entry), one badge per category that is switched on, in the category's
  // colour. Hidden places count nothing, so the numbers cannot give them away.
  var hintText = '';
  function hintKey(){
    var screen = window.__ja2Screen, key = SCREEN_ENTRY[screen];
    if (!key) return current;
    if (screen === LAPTOP && laptopPage) key += '/' + laptopPage;
    while (key && !guide.places[key]) key = key.indexOf('/') > 0 ? key.slice(0, key.lastIndexOf('/')) : '';
    return key;
  }
  function refreshBadge(){
    if (!btn) return;
    var key = guide && st.cats ? hintKey() : null, n = {}, html = [], text = [];
    if (key && visible(key)) place(key).tips.forEach(function(t){ if (st.cats[t.category] && !isDone(t)) n[t.category] = (n[t.category] || 0) + 1; });
    Object.keys(guide ? guide.categories : {}).forEach(function(c){
      if (!n[c]) return;
      html.push('<i style="background:' + (CAT_COLOR[c] || '#ccc') + '">' + n[c] + '</i>');
      text.push(n[c] + ' ' + guide.categories[c].label);
    });
    btn.querySelector('.badges').innerHTML = html.join('');
    hintText = text.join(', ');
    btn.title = titleText(); btn.setAttribute('aria-label', titleText());
  }
  try {
    if (navigator.keyboard && navigator.keyboard.getLayoutMap) navigator.keyboard.getLayoutMap().then(function(map){
      var k = map.get(SHORTCUT);
      if (k){ keyLabel = k.toUpperCase(); refreshBadge(); }
    }, function(){});
  } catch(e){}

  function open(keep){
    if (box) return;
    box = document.createElement('div');
    box.id = 'ja2-guide';
    box.innerHTML = '<div class="head"><span class="title">Guide</span>' +
      '<button type="button" data-tab="map">Map</button><button type="button" data-tab="screens">Screens</button>' +
      '<button type="button" data-tab="topics">Topics</button>' +
      '<button type="button" data-tab="people" hidden>People</button><button type="button" data-tab="quests" hidden>Quests</button><span class="gap"></span>' +
      '<button type="button" data-act="cats">Categories</button><button type="button" data-act="close">Close</button></div>' +
      '<div class="cats" hidden></div><div class="body"><p class="empty">Loading the guide…</p></div>';
    // SDL listens for mouseup on the whole document: a click here is not one for the game.
    box.addEventListener('mouseup', function(e){ e.stopPropagation(); });
    box.addEventListener('click', onClick);
    box.addEventListener('change', onChange);
    document.body.appendChild(box);
    ['keydown', 'keypress', 'keyup'].forEach(function(t){ window.addEventListener(t, onKey, true); });
    // Open where the player is: the laptop and the shop at their screen entry, otherwise the map at the
    // sector loaded last.
    var entry = SCREEN_ENTRY[window.__ja2Screen];
    if (!keep){                                            // reloaded while open: stay where the player was
      if (entry && window.__ja2Screen === LAPTOP && laptopPage) entry += '/' + laptopPage;
      if (entry){ st.tab = 'screens'; st.entry.screens = entry; }
      else if (window.__ja2Screen === GAME || window.__ja2Screen === MAP){ st.tab = 'map'; if (current) st.sel = current; }
    }
    update();
    mapCopy.save();
    load().then(function(){ render.fresh = true; render(); refreshBadge(); }, function(e){
      if (box) box.querySelector('.body').innerHTML = '<p class="empty">The guide could not be loaded (' + esc(e.message) + ').</p>';
    });
  }
  function close(){
    if (!box) return;
    ['keydown', 'keypress', 'keyup'].forEach(function(t){ window.removeEventListener(t, onKey, true); });
    box.remove(); box = null;
    save();
    update();
  }

  var lastScreen = -1;
  function update(){
    var screen = window.__ja2Screen;
    if (screen !== LAPTOP) laptopPage = null;
    if (lastScreen === MAP && screen !== MAP){ mapCopy.leave(); mapCopy.save(); }
    lastScreen = screen;
    if (window.__ja2Booted) mapCopy.hook();
    if (!document.body) return;
    if (!styleEl){
      styleEl = document.createElement('style');
      styleEl.textContent = CSS;
      document.head.appendChild(styleEl);
    }
    if (!btn){
      btn = document.createElement('button');
      btn.id = 'ja2-guide-btn'; btn.type = 'button'; btn.title = titleText(); btn.setAttribute('aria-label', titleText());
      btn.innerHTML = BOOK + '<span class="badges"></span>';
      btn.addEventListener('mouseup', function(e){ e.stopPropagation(); });
      btn.addEventListener('click', function(e){ e.stopPropagation(); btn.blur(); open(); });
      document.body.appendChild(btn);
      load().then(refreshBadge, function(){});
    }
    refreshBadge();
    btn.hidden = !!box || !window.__ja2Booted || BUTTON_SCREENS.indexOf(window.__ja2Screen) < 0;
    drawMarks();
    scheduleLive();
  }

  window.addEventListener('keydown', onShortcut, true);

  // Ends this copy for a reload: the box, button and style go, the settings are saved. True if it was open.
  function destroy(){
    var was = !!box;
    ['keydown', 'keypress', 'keyup'].forEach(function(t){ window.removeEventListener(t, onKey, true); });
    window.removeEventListener('keydown', onShortcut, true);
    window.removeEventListener('ja2state', drawMarks);
    window.removeEventListener('resize', drawMarks);
    clearTimeout(liveTimer);
    if (marksEl){ marksEl.remove(); marksEl = null; }
    if (marksOff){ marksOff.remove(); marksOff = null; }
    if (box){ box.remove(); box = null; }
    if (btn){ btn.remove(); btn = null; }
    if (styleEl){ styleEl.remove(); styleEl = null; }
    mapCopy.save(); mapCopy.leave();
    save();
    return was;
  }

  window.__ja2Guide = { watchMaps:watchMaps, update:update, open:open, close:close, destroy:destroy,
                        watch:watch, frame:function(x, y, w, h, px){ mapCopy.frame(x, y, w, h, px); },
                        report:function(kind, name){ if (kind === 'maps') loaded(name); else laptopRead(name); },
                        current:function(){ return current; }, laptopPage:function(){ return laptopPage; },
                        marks:function(){ return marksOn; } };
  if (prev){ update(); if (wasOpen) open(true); }
})();
