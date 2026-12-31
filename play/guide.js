// SPDX-License-Identifier: GPL-3.0-or-later
// Part of ja2-web. The in-game guide: a button over the game opens our own hints ("tips" in the code; guide.json, built from
// walkthrough/guide/*.md) at the sector the player is in, or has selected on the strategic map. See
// decisions/2026-12-19-guide-overlay.md and decisions/2026-12-31-guide-follows-the-selected-sector.md.
//
// index.html loads this before the engine and calls update() on every screen change and once the game
// is ready. The sector and the laptop page come from the game state the engine reports (the 'ja2state'
// event, decisions/2026-12-19-game-state-to-javascript.md). With an engine that has the world report
// (patch 0006), the switch "Live game data (spoilers)" adds where everyone is, the quests, the secret
// places, the enemies in every sector and the items in the loaded one.
(function(){
  'use strict';
  // Reloaded live (?dev, see guideHost in page/hosts.js): the new copy takes over from the one running.
  // What must survive is carried over here; the hook into the engine's frames is installed once (HOOKS)
  // and calls whichever copy is current through window.__ja2Guide.
  var prev = window.__ja2Guide, wasOpen = false, carried = null;
  if (prev && prev.destroy){ carried = { current:prev.current(), marks:prev.marks ? prev.marks() : false }; wasOpen = prev.destroy(); }
  var HOOKS = window.__ja2GuideHooks || (window.__ja2GuideHooks = { gl:false });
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

  // --- Settings: categories on, levels open. Per viewer; storage may be missing. ----------------------
  var st = { cats:null, lvl:{}, grp:{}, full:false, hidden:false, live:false, showDone:false, tab:'map', sel:null, entry:{},
             field:true, fieldOpen:null, fieldItems:false }; // the tips on the battlefield: there at all, unfolded (null: by the window's size), the items instead
  try { var saved = JSON.parse(localStorage.getItem(STORE) || 'null'); if (saved) for (var k in saved) st[k] = saved[k]; } catch(e){}
  function save(){ try { localStorage.setItem(STORE, JSON.stringify(st)); } catch(e){} }

  var current = carried ? carried.current : null;          // key of the sector loaded last, e.g. 'A10_B1'
  var guide = null, loading = null, box = null, btn = null, styleEl = null;

  // --- Where the player is: the game state the engine reports -----------------------------------------
  // The loaded tactical sector and its level: B13 and 0 → 'B13', A10 and 1 → 'A10_B1'. It stays when the
  // engine reports none (no sector loaded yet). The state comes with every step of a merc and every minute of
  // the game: only another sector may change what an open guide shows, or the one the player tapped is gone.
  function sectorOf(key){ return key.split('_')[0]; }
  function loaded(key){
    if (key === current || !/^[A-P]([1-9]|1[0-6])(_B[1-3])?$/.test(key)) return;
    current = key;
    refreshBadge(); scheduleLive();                                                 // a hidden place may be found now
    if (box && st.tab === 'map'){ st.sel = key; render.fresh = false; render(); }   // inside the engine's frame ('ja2state'): no calls into it
  }
  // The sector the book is about: on the strategic map the one selected there, otherwise the one loaded last. The
  // engine does not say which level the map shows, so the loaded sector keeps its own and others start at the surface.
  function sectorHere(){
    var g = window.__ja2GameState, sel = window.__ja2Screen === MAP && g && g.mapSel;
    return sel && !(current && sectorOf(current) === sel) ? sel : current;
  }
  // Laptop.h LaptopMode → the guide's laptop page (null: the browser's start page, a broken link).
  var LAPTOP_MODES = [];
  [[1, 'finances'], [2, 'personnel'], [3, 'history'], [4, 'files', 3], [7, 'email', 3], [11, 'aim', 9], [20, 'merc', 4],
   [24, 'bobbyr', 7], [31, 'imp', 2], [33, 'florist', 4], [37, 'insurance', 4], [41, 'funeral'], [43, 'bobbyr']
  ].forEach(function(r){ for (var i = 0; i < (r[2] || 1); i++) LAPTOP_MODES[r[0] + i] = r[1]; });
  function laptopPage(){
    var g = window.__ja2GameState;
    return g && window.__ja2Screen === LAPTOP && LAPTOP_MODES[g.laptop] || null;
  }
  var lastLaptop = null, lastHere = null;
  function onState(e){
    var g = e.detail;
    if (!g) return;
    if (g.sector) loaded(g.sector + (g.level > 0 ? '_B' + g.level : ''));
    var page = laptopPage(), sector = sectorHere();
    if (page !== lastLaptop || sector !== lastHere){ lastLaptop = page; lastHere = sector; refreshBadge(); }
  }
  window.addEventListener('ja2state', onState);

  // --- The player's strategic map, copied from the frames the engine draws -------------------------------
  // The engine uploads each frame it draws to WebGL in one texSubImage2D call: the whole framebuffer,
  // BGRA, from its screen surface in the wasm heap (the side panel in page/side-panel.js reads the same call).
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
    // From the same version as the page (sw.js); the live reload (?dev, page/hosts.js) wants the server's.
    if (!loading) loading = fetch('guide.json' + (window.__ja2GuideLive ? '?live' : '')).then(function(r){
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
  // Hidden places (Tixa, Orta) stay out of sight until the game being played counts them as found: its savegame
  // knows, so a new game hides them again (decisions/2026-12-31-hidden-places-by-the-savegame.md).
  var found = [];                                          // their sectors, from the engine's report
  function visible(key){
    var p = place(key);
    return !!p && (!p.hidden || st.hidden || found.indexOf(sectorOf(key)) >= 0);
  }

  // --- Live game data (spoilers): what the engine knows, see decisions/2026-12-19-live-game-data-in-the-guide.md
  // Module._ja2_world_report() (engine patches 0006–0008) puts one JSON object into window.__ja2World: where
  // every person is, the quests, the facts, the secret places, the enemies, the items here. Read when the
  // player opens the guide or taps in it, and shortly after a screen change for the badges; never from inside
  // a call of the engine (the 'ja2state' event and the frame hook), where its data may be half loaded. Older engines have none.
  var live = null, liveTimer = 0;
  function liveSupported(){ return !!(window.Module && typeof Module._ja2_world_report === 'function'); }
  // Who stands in the loaded sector (here) is read without the switch, too: a tip that names somebody shows
  // where he is, on the player's tap (lookAt). Of the rest only the places found are used then.
  var here = [];
  // The items of the loaded sector, while they are marked or the live data is on: the list to jump from.
  var lying = null, lyingLeft = null;
  function readLive(){
    var world = null;
    live = null; here = []; lying = null;
    if (!liveSupported()) return;
    try { if (Module._ja2_world_report()) world = JSON.parse(window.__ja2World); } catch(e){ console.warn('[guide] live data', e); }
    if (!world) return;
    found = (world.secrets || []).filter(function(s){ return s.found; }).map(function(s){ return s.sector; });
    here = (world.people || []).filter(function(p){ return p.here && !p.team; });
    if (marksOn || st.live) lying = world.items || null;
    if (st.live) live = world;
  }
  function scheduleLive(){
    if (!liveSupported()) return;
    clearTimeout(liveTimer);
    liveTimer = setTimeout(function(){ liveTimer = 0; readLive(); refreshBadge(); drawField(); }, 500);
  }

  // --- Show a person on the battlefield: Module._ja2_look_at (engine patch 0034) brings the view to him, and
  // the game state has his place (look) for some seconds, for the ring with his name (drawLook).
  function lookSupported(){ return !!(window.Module && typeof Module._ja2_look_at === 'function'); }
  // The people a text names who stand in the loaded sector, by the game's own short names.
  function namedHere(text){
    if (!lookSupported() || window.__ja2Screen !== GAME) return [];
    return here.filter(function(p){
      var i = -1;
      while ((i = text.indexOf(p.name, i + 1)) >= 0)
        if (!/[A-Za-z\u00c0-\u024f-]/.test(text.charAt(i - 1)) && !/[A-Za-z\u00c0-\u024f-]/.test(text.charAt(i + p.name.length))) return true;
      return false;
    });
  }
  // The levels of a tip that are open, as one text.
  function openText(t){ return t.levels.slice(0, st.full ? t.levels.length : st.lvl[t.id] || 0).join(' '); }
  function lookButtons(people){
    return people.length ? '<div class="look">' + people.map(function(p){
      return '<button type="button" class="px-key on" data-look="' + p.id + '" title="Show on the battlefield">' + TARGET + esc(p.name) + '</button>';
    }).join('') + '</div>' : '';
  }
  // The panel and the buttons cover the bottom right corner, on a phone up to the middle: what is shown comes to
  // stand in the middle of what is free above them, so many framebuffer px higher.
  function lookUp(){
    var v = window.__ja2View, d = v && v.dock, tools = document.getElementById('ja2-tools'), r;
    if (!v || d && d.top || !tools || tools.hidden) return 0;
    r = tools.getBoundingClientRect();
    return r.height && r.left < v.left + v.width / 2 + 60 ? Math.max(0, Math.round((v.height / 2 - (r.top - v.top) / 2) / v.scale)) : 0;
  }
  // Near the map's edge the view cannot go on, and what is shown may lie under the list: then the list folds away.
  function uncover(){
    var gs = window.__ja2GameState, l = gs && gs.look, m = l && mapping(), list = fieldEl && !fieldEl.hidden && fieldEl.querySelector('.list'), r = list && list.getBoundingClientRect();
    if (!m || !r) return;
    var x = m.x(l.x), y = m.y(l.y);
    if (x > r.right + 20 || y > r.bottom + 40 || y < r.top - 10) return;
    if (fieldBattle) fieldInBattle = false; else st.fieldOpen = false;
    drawField();
  }
  function looked(ok, name){
    lookCentre = ok ? Date.now() + 900 : 0;
    clearTimeout(coverTimer);
    if (ok) coverTimer = setTimeout(uncover, 700);          // the view has arrived
    if (!ok && window.__ja2Toast) window.__ja2Toast(name + ' is not here any more');
    if (!ok) scheduleLive();
  }
  function lookAt(id){
    var p = here.filter(function(x){ return x.id === id; })[0], ok = 0;
    try { ok = Module._ja2_look_at(id, lookUp()); } catch(e){}
    looked(ok, p ? p.name : 'This person');
  }
  // The same for an item of the lists (itemRows), by the place it lies at: Module._ja2_look_at_tile (engine patch
  // 0037). Where the same thing lies at several places, each tap goes on to the next one.
  var spot = null, spotTurn = {};                           // what the ring is about: key, grid, roof, words
  function tileSupported(){ return !!(window.Module && typeof Module._ja2_look_at_tile === 'function'); }
  function showItem(key){
    readLive();
    var r = itemRows(lying ? lying.list : []).filter(function(x){ return x.key === key; })[0], ok = 0;
    if (r){
      var i = spotTurn[key] = key in spotTurn ? (spotTurn[key] + 1) % r.spots.length : 0, s = r.spots[i];
      spot = { key:key, grid:s, roof:!!r.roof, words:itemName(r) + ' · ' + KIND_TEXT[r.kind] + (r.spots.length > 1 ? ' (' + (i + 1) + ' of ' + r.spots.length + ')' : '') };
      try { ok = Module._ja2_look_at_tile(s, r.roof ? 1 : 0, lookUp()); } catch(e){}
    }
    looked(ok, r ? itemName(r) : 'This item');
  }
  var lookEl = null, lookCentre = 0, coverTimer = 0, LOOK_TILE = 38;          // a tile's ring stays round the item's mark
  function drawLook(){
    var gs = window.__ja2GameState, l = !box && window.__ja2Screen === GAME && gs && gs.look, m = l && mapping(), zm = window.__ja2Zoom;
    if (!m){ if (lookEl) lookEl.hidden = true; return; }
    if (lookCentre > Date.now() && zm && zm.level() > 1){       // zoomed in: he is in the middle of the frame, which may be out of view
      var z = zm.get(), v = window.__ja2View;
      if (z && v && !drawLook.busy){ drawLook.busy = true; try { zm.set(z.z, l.x - v.fbW / z.z / 2, l.y - v.bfH / z.z / 2); } finally { drawLook.busy = false; } m = mapping(); }
    }
    if (!lookEl){ lookEl = document.createElement('div'); lookEl.id = 'ja2-look'; lookEl.innerHTML = '<i></i><b></b>'; document.body.appendChild(lookEl); }
    lookEl.hidden = false;
    lookEl.style.clipPath = m.clip;
    var tile = l.grid !== undefined, size = tile ? Math.max(LOOK_TILE, 50 * m.k) : 76 * m.k;
    var x = m.x(l.x), y = m.y(tile ? l.y : l.y - 28);          // his middle: a standing man is some 60 px tall
    lookEl.firstChild.style.cssText = 'left:' + x.toFixed(1) + 'px;top:' + y.toFixed(1) + 'px;width:' + size.toFixed(1) + 'px;height:' + size.toFixed(1) + 'px';
    var words = tile ? (spot && spot.grid === l.grid ? spot.words : '') : l.name + (l.seen === false ? ' (out of sight)' : '');
    lookEl.lastChild.hidden = !words;
    var b = lookEl.lastChild, view = window.__ja2View, top = y - size / 2 - 6 * m.k;
    if (b.textContent !== words) b.textContent = words;
    // The words stand over the ring, but beside the list (drawField) and inside the battlefield.
    var from = (view ? Math.max(0, view.left) : 0) + 8, to = (view ? Math.min(innerWidth, view.left + view.width) : innerWidth) - 8;
    var list = fieldEl && !fieldEl.hidden && fieldEl.querySelector('.list'), r = list && list.getBoundingClientRect();
    if (r && r.width && top > r.top && top - 30 < r.bottom && x > r.right) from = r.right + 8;
    b.style.cssText = 'top:' + top.toFixed(1) + 'px;max-width:' + Math.max(80, to - from).toFixed(0) + 'px';
    var half = b.offsetWidth / 2;
    b.style.left = Math.max(from + half, Math.min(to - half, x)).toFixed(1) + 'px';
  }
  // Framebuffer px → window px on the battlefield as shown (page/layout.js: window.__ja2View; zoomed, part of
  // it), and the clip that keeps a layer to it.
  function mapping(){
    var canvas = window.Module && Module.canvas;
    if (!canvas) return null;
    var r = canvas.getBoundingClientRect(), sx = r.width / canvas.width, sy = r.height / canvas.height, v = window.__ja2View;
    return { k:sx, x:function(x){ return r.left + (x + .5) * sx; }, y:function(y){ return r.top + (y + .5) * sy; },
             clip:v ? 'inset(' + v.top + 'px ' + (innerWidth - v.left - v.width) + 'px ' + (innerHeight - v.top - v.height) + 'px ' + v.left + 'px)' : '' };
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
    return !!live && found.indexOf(sector) >= 0;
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
    '#ja2-guide-btn{position:fixed;z-index:50;top:calc(env(safe-area-inset-top) + 8px);right:calc(env(safe-area-inset-right) + 8px)}',
    '#ja2-guide-btn::before{content:"";position:absolute;inset:-8px}',              // room for a finger
    '#ja2-guide-btn .badges{position:absolute;top:100%;right:0;margin-top:3px;display:flex;gap:2px;pointer-events:none}',
    // Beside the book where the side panel's column has the merc's values below it.
    '#wrap.side:not(.full)~#ja2-guide-btn .badges{top:calc(7*var(--px));right:100%;margin:0 4px 0 0}',
    '#wrap.side:not(.full)~#ja2-guide-btn{top:calc(env(safe-area-inset-top) + var(--ja2-book,8px))}',
    // Left of the column where its pieces reach up to the book (page/side-panel.js, place), and left of the
    // panel in the dock at the top, or below it where it is as wide as the window (page/layout.js).
    '#wrap.side.full~#ja2-guide-btn,#wrap.docktop~#ja2-guide-btn{right:calc(var(--ja2-col) + 8px)}',
    '#wrap.docktop~#ja2-guide-btn,#wrap.docktop~#ja2-marks-off{top:var(--ja2-top)}',
    '#ja2-guide-btn .badges i{min-width:calc(13*var(--px));height:calc(13*var(--px));padding:0 calc(3*var(--px));box-sizing:border-box;color:#0c0a08;text-shadow:none;',
    ' font-style:normal;line-height:calc(13*var(--px));text-align:center;box-shadow:0 0 0 var(--px) #0d0b06}',
    '#ja2-marks{position:fixed;inset:0;z-index:40;pointer-events:none}',
    '#ja2-marks[hidden],#ja2-marks-off[hidden]{display:none}',
    '#ja2-marks i{position:absolute;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;box-sizing:border-box;border:2.5px solid;',
    ' box-shadow:0 0 0 1.5px rgba(12,10,8,.8),inset 0 0 0 1.5px rgba(12,10,8,.8);animation:ja2-mark 1.6s ease-in-out infinite}',
    '@keyframes ja2-mark{50%{transform:scale(1.3)}}',
    // The font and the height come from labelSize, which measures in the same one.
    '#ja2-marks b{position:absolute;box-sizing:border-box;padding:0 5px;font-weight:400;background:rgba(13,11,6,.8);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    // A person a tip names, shown on the battlefield (lookAt).
    '#ja2-look{position:fixed;inset:0;z-index:41;pointer-events:none}',
    '#ja2-look[hidden]{display:none}',
    '#ja2-look i{position:absolute;transform:translate(-50%,-50%);border-radius:50%;box-sizing:border-box;border:3px solid #dcb56c;',
    ' box-shadow:0 0 0 2px rgba(12,10,8,.7),inset 0 0 0 2px rgba(12,10,8,.7);animation:ja2-look 1.1s ease-in-out infinite}',
    '@keyframes ja2-look{50%{scale:1.18;opacity:.65}}',
    '#ja2-look b[hidden]{display:none}',
    '#ja2-look b{position:absolute;transform:translate(-50%,-100%);padding:4px 10px;background:rgba(13,11,6,.86);',
    ' border:var(--px) solid #dcb56c;color:#f3e2bd;font:400 calc(12*var(--px))/1.2 "ja2 text",system-ui,-apple-system,sans-serif;white-space:nowrap;box-sizing:border-box;overflow:hidden;text-overflow:ellipsis}',
    // The tips of the loaded sector on the battlefield (drawField).
    '#ja2-field{position:fixed;z-index:46;display:flex;flex-direction:column;align-items:flex-start;gap:6px;width:300px;pointer-events:none;',
    ' font:400 14px/1.35 system-ui,-apple-system,sans-serif;color:#c9bda0;-webkit-text-size-adjust:100%;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}',
    '#ja2-field[hidden]{display:none}',
    '#ja2-field button:not(.px-key){font:inherit}',
    '#ja2-field button{cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;pointer-events:auto}',
    '#ja2-field .tops{display:flex;flex:none;max-width:100%}',
    // Its buttons look like the others (page/pixels.js), its texts are for reading: in the system's font.
    '#ja2-field .top,#ja2-field .foot button{padding:0 calc(8*var(--px))}',
    '#ja2-field .top::before,#ja2-field .foot button::before{content:"";position:absolute;inset:-5px 0}',
    '#ja2-field .list{width:100%;min-height:0;overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;display:flex;flex-direction:column;align-items:flex-start;pointer-events:auto;scrollbar-width:none}',
    '#ja2-field .list[hidden]{display:none}',
    '#ja2-field .row{flex:none;max-width:100%;box-sizing:border-box;min-height:34px;padding:5px 11px 5px 9px;border:var(--px) solid #0d0b06;border-left:calc(4*var(--px)) solid var(--c);',
    ' background:rgba(24,22,13,.8);color:#e7dcc2;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '#ja2-field .row.new{color:#a5987e}',
    '#ja2-field .row.on{white-space:normal;width:100%;background:rgba(12,10,8,.88);cursor:pointer}',
    '#ja2-field .row.on p{margin:0 0 6px}',
    '#ja2-field .row .more{color:#c69a52;font-size:13px}',
    '#ja2-field .row .close{float:right;width:34px;height:34px;margin:-6px -11px 0 4px;padding:0;border:0;background:none;color:#a5987e;display:flex;align-items:center;justify-content:center}',
    '#ja2-field .row.it{display:flex;align-items:center;gap:7px;padding-right:9px}',
    '#ja2-field .row.it svg{color:var(--c)}',
    '#ja2-field .row.it span{overflow:hidden;text-overflow:ellipsis}',
    '#ja2-field .row.it small{flex:none;font-size:11px;color:#a5987e}',
    '#ja2-field .row.it.at{background:rgba(74,56,30,.9);border-color:#dcb56c}',
    '#ja2-field .foot{display:flex;flex-wrap:wrap}',
    '.look{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 6px}',
    // A button in the guide's texts and tips: as big as those over the battlefield, with room for a finger around it.
    '#ja2-guide .px-key,.look .px-key{padding:0 calc(8*var(--px))}',
    '#ja2-guide .px-key.small,.look .px-key{--px:1px;--key:27px}',
    '#ja2-guide .px-key.small::before,.look .px-key::before{content:"";position:absolute;inset:-5px 0}',
    '#ja2-marks-off{position:fixed;z-index:50;top:calc(env(safe-area-inset-top) + 8px);right:calc(env(safe-area-inset-right) + var(--key) + 16px);',
    ' padding:0 calc(9*var(--px));color:#e2cdf0}',
    // With the side panel, over the battlefield: beside the book in the column are its badges.
    // Left of the book, or of the switch for the exits where the book is over the column (page/exits.js).
    '#wrap.side~#ja2-marks-off,#wrap.docktop~#ja2-marks-off{right:calc(var(--ja2-col) + var(--key) + 16px)}',
    '#wrap.docktop.wide~#ja2-marks-off{left:8px;right:auto;top:calc(var(--ja2-top) + var(--key) + 26px)}',
    // The guide: a strip of metal at the top, the rest dark and quiet. Its headings and buttons are in pixels, its texts
    // are for reading: in the system's font.
    '#ja2-guide{position:fixed;z-index:9000;inset:0;display:flex;flex-direction:column;background:#0f0d0a;color:#c9bda0;',
    ' padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);',
    ' font:400 15px/1.4 system-ui,-apple-system,sans-serif;-webkit-text-size-adjust:100%}',
    '#ja2-guide .head{display:flex;align-items:center;padding:calc(5*var(--px)) calc(8*var(--px));flex-wrap:wrap;-webkit-user-select:none;user-select:none}',
    '#ja2-guide .head .title{display:flex;align-items:center;gap:calc(5*var(--px));color:#ece2c8;margin-right:calc(10*var(--px))}',
    '#ja2-guide .head .gap{flex:1}',
    '#ja2-guide .cats{display:flex;flex-wrap:wrap;gap:8px 18px;padding:12px 14px;background:#1a1611;box-shadow:inset 0 -2px 0 #0d0b06}',
    '#ja2-guide .cats[hidden]{display:none}',
    '#ja2-guide .cats label{display:flex;align-items:center;gap:8px;min-height:28px;cursor:pointer;-webkit-user-select:none;user-select:none}',
    '#ja2-guide .body{flex:1;min-height:0;display:flex;gap:14px;padding:8px 10px 10px}',
    '#ja2-guide .side{flex:none;display:flex;flex-direction:column;min-height:0}',
    '#ja2-guide .grid{height:calc(100% - 22px);max-width:100%;display:block;touch-action:manipulation;-webkit-user-select:none;user-select:none}',
    '#ja2-guide .grid text{font-family:"ja2 plain",system-ui,sans-serif;-webkit-font-smoothing:none}',
    '#ja2-guide .legend{--px:1px;height:22px;display:flex;align-items:center;gap:12px;color:#a5987e;white-space:nowrap;overflow:auto hidden;scrollbar-width:none;',
    ' width:0;min-width:100%}',                             // as wide as the map: it took the text's room on a phone
    '#ja2-guide .legend span{flex:none}',
    '#ja2-guide .legend i{display:inline-block;width:8px;height:8px;margin-right:5px;vertical-align:-1px}',
    '#ja2-guide .list{overflow:auto;-webkit-overflow-scrolling:touch;width:230px;display:flex;flex-direction:column}',
    '#ja2-guide .list button{flex:none;font:inherit;text-align:left;min-height:34px;margin:0;padding:6px 10px;border:0;border-left:4px solid transparent;border-radius:0;background:none;color:#c9bda0;',
    ' cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}',
    '#ja2-guide .list button.on{color:#f3e2bd;background:#2a2219;border-left-color:#dcae4e}',
    '#ja2-guide .entry{flex:1;min-width:0;overflow:auto;-webkit-overflow-scrolling:touch;padding-right:4px}',
    '#ja2-guide h2{margin:4px 0 4px;color:#ece2c8;text-wrap:balance}',
    '#ja2-guide .where{font-size:13px;color:#a5987e;margin-bottom:6px}',
    '#ja2-guide .here{color:#e9d39f}',
    '#ja2-guide .levels{display:flex;margin:8px 0}',
    '#ja2-guide .summary{margin:6px 0 10px}',
    '#ja2-guide .tipsbar{display:flex;align-items:center;justify-content:flex-end;gap:12px;margin:8px 0 0}',
    '#ja2-guide .tipsbar label{display:flex;align-items:center;gap:8px;font-size:13px;color:#c9bda0;cursor:pointer;-webkit-user-select:none;user-select:none}',
    // A group of tips and a tip: plates with the colour of their category at the left, as on the battlefield.
    '#ja2-guide .grphead,#ja2-guide .tip,#ja2-guide .live{margin:8px 0 0;padding:9px 11px;background:#1d1813;border-left:4px solid var(--c);box-shadow:inset -1px -1px 0 #0a0806,inset 0 1px 0 #3a3027}',
    '#ja2-guide .grphead{background:#2a2219;cursor:pointer;display:flex;align-items:center;gap:9px;-webkit-user-select:none;user-select:none}',
    '#ja2-guide .grphead:not([data-grp]){cursor:default}',
    '#ja2-guide .grphead .count{flex:1;color:#a5987e;font-size:13px}',
    '#ja2-guide .grphead .px-icon{color:#dcae4e}',
    '#ja2-guide .grphead:not([data-grp]) .px-icon{display:none}',
    '#ja2-guide .grp .tip{margin:2px 0 0 14px}',
    '#ja2-guide .tip .nr{font-size:12px;color:#857a64;margin-right:6px}',
    '#ja2-guide .tip{cursor:pointer}',
    '#ja2-guide .tip p{margin:6px 0 0}',
    '#ja2-guide .tip .l1{color:#e7dcc2}',
    '#ja2-guide .tip .more{margin-top:6px;font-size:13px;color:#d3a84e}',
    '#ja2-guide .tip .note{margin-top:6px;font-size:13px;color:#a5987e}',
    '#ja2-guide .tip .src{margin-top:6px;font-size:12px;color:#857a64}',
    '#ja2-guide .tip .src a{color:#a5987e}',
    '#ja2-guide .tip .hide{float:right;font-size:12px;color:#857a64;padding:0 0 4px 8px}',
    '#ja2-guide .chip,#ja2-guide .flag{--px:1px;display:inline-block;padding:0 5px;margin-right:5px;text-shadow:none}',
    '#ja2-guide .chip{color:#0c0a08}',
    '#ja2-guide .flag{box-shadow:inset 0 0 0 1px #d9734e;color:#e8a184}',
    '#ja2-guide .flag.done{box-shadow:inset 0 0 0 1px #9cbf72;color:#b9d79a}',
    '#ja2-guide .off{display:flex;flex-wrap:wrap;align-items:center;gap:9px;margin:14px 0;font-size:13px;color:#a5987e}',
    '#ja2-guide .empty{color:#a5987e;margin:10px 0}',
    '#ja2-guide .live{--c:#c09ad9;margin-bottom:10px;background:#1b1620}',
    '#ja2-guide .live h3{--px:1px;display:flex;align-items:center;justify-content:space-between;margin:0 0 4px;color:#c09ad9}',
    '#ja2-guide .person,#ja2-guide .quest{display:flex;flex-wrap:wrap;align-items:center;gap:2px 8px;padding:5px 0;border-top:1px solid #322a35}',
    '#ja2-guide .live h3 + .person,#ja2-guide .live h3 + .quest{border-top:0}',
    '#ja2-guide .person .nm{color:#f3e2bd;font-weight:600;min-width:6em}',
    '#ja2-guide .person .full{color:#857a64;font-size:13px;flex:1 1 8em;min-width:0}',
    '#ja2-guide .person .st{font-size:12px;color:#c09ad9;white-space:nowrap;margin-left:auto}',
    '#ja2-guide .person .st.dead{color:#e0835f}',
    '#ja2-guide .person.gone .nm{color:#a5987e;text-decoration:line-through}',
    '#ja2-guide .quest .qn{min-width:12em;flex:1 1 12em}',
    '#ja2-guide .quest .qp{display:flex;flex-wrap:wrap;gap:6px 0}',
    '#ja2-guide .livenote{font-size:12px;color:#857a64;margin:4px 0 10px}',
    '#ja2-guide .cats .limits{flex-basis:100%;margin:2px 0 0;font-size:12px;color:#a5987e;max-width:60em}',
    '@media (max-width:640px) and (orientation:portrait){',
    ' #ja2-guide .body{flex-direction:column}',
    ' #ja2-guide .grid{height:auto;width:100%}',
    ' #ja2-guide .list{width:auto;max-height:30vh}',
    '}',
    '@media (max-height:440px){#ja2-guide{font-size:14px}#ja2-guide .legend{gap:7px}#ja2-guide .head{padding:3px 6px}#ja2-guide .head .title{margin-right:8px}}'
  ].join('\n');
  var CAT_COLOR = { essential:'#dcb56c', warning:'#e0835f', recommended:'#9cbf72', subquest:'#7fb0d1', loot:'#d1b267',
                    recruit:'#c09ad9', secret:'#a6a39a', mechanic:'#a9b4bf' };
  var KIND = { town:'Town', sam:'SAM site', mine:'Mine', underground:'Underground', wilderness:'Wilderness',
               special:'Special place', screen:'Screen', topic:'Topic' };
  var TARGET = __ja2Pixels.icon('target');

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
        out.push('<rect x="' + (x + CW - 3.2) + '" y="' + (y + .8) + '" width="2.4" height="2.4" fill="#dcb56c" stroke="#0c0a08" stroke-width=".5" pointer-events="none"/>');
      var here = live ? peopleAt(sector).filter(function(q){ return !q.dead && !q.team && !q.left; }) : [];
      if (here.length)                                        // people here (live game data)
        out.push('<rect x="' + (x + .8) + '" y="' + (y + CH - 3.2) + '" width="2.4" height="2.4" fill="' +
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
    out.push('<div class="legend px-plain">' + (img
      ? '<span><i style="background:#dcb56c"></i>Hints</span>'
      : '<span><i style="background:rgba(198,154,82,.6)"></i>Town</span>' +
        '<span><i style="background:rgba(214,96,70,.6)"></i>SAM</span>' +
        '<span><i style="background:rgba(150,170,130,.45)"></i>Other</span>' +
        '<span><i style="background:linear-gradient(135deg,#e9d39f 40%,transparent 40%)"></i>Mine</span>') +
      '<span><i style="background:#c9bda0;clip-path:polygon(50% 20%,100% 100%,0 100%)"></i>Below ground</span>' +
      (live ? '<span><i style="background:' + CAT_COLOR.recruit + '"></i>Recruitable</span>' +
              '<span><i style="background:#e7dcc2"></i>People</span>' +
              '<span><b style="color:#ff6a4d;font-weight:400;margin-right:5px">3</b>Enemies</span>' : '') +
      '<span><i style="outline:1px dashed #fff;outline-offset:-2px"></i>You are here</span></div>');
    return out.join('');
  }

  var NEXT = ['Tap for a hint', 'Tap for more', 'Tap for the solution'];
  function tipHtml(t, nr){
    var open = st.full ? t.levels.length : Math.min(st.lvl[t.id] || 0, t.levels.length), cat = guide.categories[t.category];
    var h = ['<div class="tip" style="--c:' + (CAT_COLOR[t.category] || '#ccc') + '" data-tip="' + esc(t.id) + '">'];
    if (open && !st.full) h.push('<span class="hide" data-hide="' + esc(t.id) + '">Hide</span>');
    var num = nr ? '<span class="nr">' + nr + '.</span>' : '';      // inline in the first line, not a line of its own
    if (!nr) h.push('<span class="chip px-text" style="background:' + (CAT_COLOR[t.category] || '#ccc') + '">' + esc(cat ? cat.label : t.category) + '</span>');
    (t.flags || []).forEach(function(f){ h.push('<span class="flag px-text">' + esc(f.replace('-', ' ')) + '</span>'); });
    if (isDone(t)) h.push('<span class="flag done px-text">done</span>');
    for (var i = 0; i < open; i++) h.push('<p class="l' + (i + 1) + '">' + (i ? '' : num) + esc(t.levels[i]) + '</p>');
    h.push(lookButtons(namedHere(openText(t))));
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
      h.push('<h2 class="px-caps px-big">' + esc(p ? p.name : (visible(sectorOf(key)) && sp ? sp.name : 'Sector ' + sectorOf(key))) + '</h2>');
      h.push('<div class="where">' + esc(label(key)) + (p ? ' · ' + esc(KIND[p.kind] || p.kind) : '') +
             (here ? ' · <span class="here">you are here</span>' : '') + '</div>');
      if (levels && levels.length > 1 || (levels && levels.length === 1 && levels[0] !== sectorOf(key))){
        h.push('<div class="levels">');
        ['', '_B1', '_B2', '_B3'].forEach(function(s){
          var k = sectorOf(key) + s;
          if (s === '' || levels.indexOf(k) >= 0)
            h.push('<button type="button" class="px-key' + (k === key ? ' on' : '') + '" data-level="' + k + '">' + (s ? 'B' + s.slice(2) : 'Surface') + '</button>');
        });
        h.push('</div>');
      }
    } else if (p){
      h.push('<h2 class="px-caps px-big">' + esc(p.name) + '</h2><div class="where">' + esc(KIND[p.kind] || p.kind) + '</div>');
    }
    var liveHere = live && key.indexOf(':') < 0 ? hereHtml(key) : '';
    if (!p){ h.push(liveHere + '<p class="empty">No hints for this place.</p>'); return h.join(''); }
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
      h.push('<div class="tipsbar"><label><input type="checkbox" class="px-check" data-cat="*full"' + (st.full ? ' checked' : '') + '>Always show full contents</label>' +
             (shownNow.tips.length > 1 ? '<button type="button" class="px-key small" data-act="alltips">' + (allOpen() ? 'Close all' : 'Open all') + '</button>' : '') + '</div>');
    }
    groups.forEach(function(g){
      if (g.tips.length === 1) return h.push(tipHtml(g.tips[0]));
      var cat = guide.categories[g.cat], on = st.full || !!st.grp[g.id];
      h.push('<div class="grp" style="--c:' + (CAT_COLOR[g.cat] || '#ccc') + '"><div class="grphead"' + (st.full ? '' : ' data-grp="' + esc(g.id) + '"') + '><span class="chip px-text" style="background:' + (CAT_COLOR[g.cat] || '#ccc') + '">' +
             esc(cat ? cat.label : g.cat) + '</span><span class="count">' + g.tips.length + ' hints</span>' + __ja2Pixels.icon(on ? 'raise' : 'lower') + '</div>');
      if (on) g.tips.forEach(function(t, i){ h.push(tipHtml(t, i + 1)); });
      h.push('</div>');
    });
    if (done) h.push('<div class="off">' + done + (done === 1 ? ' hint is' : ' hints are') + ' done, says the game.' +
                     '<button type="button" class="px-key small" data-act="showdone">' + (st.showDone ? 'Hide' : 'Show') + '</button></div>');
    if (off) h.push('<div class="off">' + off + (off === 1 ? ' hint is' : ' hints are') + ' in categories that are switched off.' +
                    '<button type="button" class="px-key small" data-act="cats">Categories</button></div>');
    return h.join('');
  }
  // --- Live game data: who is in a sector, the People and Quests tabs ---------------------------------------
  function personHtml(p, withSector){
    var s = personState(p), k = personKey(p);
    return '<div class="person' + (p.dead || p.left ? ' gone' : '') + '"><span class="nm">' + esc(p.name) + '</span>' +
           '<span class="full">' + (p.full && p.full !== p.name ? esc(p.full) : '') + '</span>' +
           (s.length ? '<span class="st' + (p.dead ? ' dead' : '') + '">' + esc(s.join(', ')) + '</span>' : '') +
           (!withSector && p.here && lookSupported() && window.__ja2Screen === GAME
             ? '<button type="button" class="px-key small" data-look="' + p.id + '" title="Show on the battlefield">' + TARGET + 'Show</button>' : '') +
           (withSector && k ? '<button type="button" class="px-key small" data-goto="' + esc(k) + '">' + esc(k.replace('_B', ' B')) + '</button>' : '') + '</div>';
  }
  function hereHtml(key){
    var lv = +(key.split('_B')[1] || 0), sector = sectorOf(key), h = [];
    var ps = peopleAt(sector).filter(function(p){ return (p.level || 0) === lv && !p.team; });
    if (ps.length) h.push('<div class="live"><h3 class="px-caps">Who is here now</h3>' + ps.map(function(p){ return personHtml(p); }).join('') + '</div>');
    var e = enemiesAt(sector, lv);
    if (e) h.push('<div class="live enemies"><h3 class="px-caps">Enemies here now</h3>' + enemyLines(e).map(function(l){ return '<div class="quest">' + esc(l) + '</div>'; }).join('') + '</div>');
    var it = live.items, si = sectorItems;
    if (it && it.sector === sector && (it.level || 0) === lv) h.push(itemsHtml(it.list, true));
    else if (si && si.sector === sector && si.level === lv)
      h.push(si.list ? itemsHtml(si.list, false) : '<div class="live"><h3 class="px-caps">Items</h3><p class="livenote">' + NOT_ENTERED + '</p></div>');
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
  function kindOf(i){ return i.trap ? 'trap' : ITEM_KIND[i.vis] || 'unseen'; }
  // One row for the same thing lying in the same way, with all the places (grid numbers) it lies at.
  function itemRows(list){
    var rows = {}, order = [];
    list.forEach(function(i){
      var kind = kindOf(i), k = i.name + '|' + kind + '|' + (i.roof ? 1 : 0);
      if (!rows[k]){ rows[k] = { key:k, name:i.name, kind:kind, roof:i.roof, n:0, money:i.money, spots:[] }; order.push(rows[k]); }
      rows[k].n += i.n;
      if (i.grid !== undefined && rows[k].spots.indexOf(i.grid) < 0) rows[k].spots.push(i.grid);
    });
    return order.sort(function(a, b){ return KIND_RANK[a.kind] - KIND_RANK[b.kind] || a.name.localeCompare(b.name); });
  }
  // The engine gives no name for the level designer's triggers.
  function itemName(r){ return r.money ? '$' + r.n : (r.name || 'Trigger') + (r.n > 1 ? ' ×' + r.n : ''); }
  function itemsHtml(list, loaded){
    if (!list.length) return '<div class="live"><h3 class="px-caps">Items</h3><p class="livenote">Nothing lies here.</p></div>';
    var order = itemRows(list), field = loaded && window.__ja2Screen === GAME && sectorOf(current || '') === live.items.sector;
    var mark = field && marksSupported(), jump = field && tileSupported();
    return '<div class="live"><h3 class="px-caps">Items (' + list.length + ')' +
           (mark ? '<button type="button" class="px-key small" data-act="marks">' + (marksOn ? 'Hide the marks' : 'Mark on screen') + '</button>' : '') + '</h3>' + order.map(function(r){
      return '<div class="person"><span class="nm">' + esc(itemName(r)) + '</span>' +
             '<span class="st" style="color:' + KIND_COLOR[r.kind] + '">' + esc(KIND_TEXT[r.kind]) + (r.roof ? ', on a roof' : '') + '</span>' +
             (jump && r.spots.length ? '<button type="button" class="px-key small" data-spot="' + esc(r.key) + '" title="Show on the battlefield">' + TARGET + 'Show</button>' : '') + '</div>';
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
    if (on) st.fieldItems = true;                         // their list, on the battlefield
    save(); readLive();
    drawMarks(); drawField();
  }
  function drawMarks(){
    if (!document.body) return;
    var gs = window.__ja2GameState, canvas = window.Module && Module.canvas;
    if (gs && gs.itemMarks && gs !== marksStale) marksOn = true;   // the engine is the one that knows
    var show = marksOn && !box && window.__ja2Screen === GAME;
    if (!marksOff && show){
      marksOff = document.createElement('button');
      marksOff.id = 'ja2-marks-off'; marksOff.type = 'button'; marksOff.className = 'px-key'; marksOff.innerHTML = __ja2Pixels.icon('close') + '<span>Item marks</span>';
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
    var map = mapping();
    labelSize();
    marksEl.style.clipPath = map.clip;
    marksEl.style.font = nameTag.font;
    marksEl.style.lineHeight = nameTag.h + 'px';
    var at = list.map(function(m){ return { m:m, x:map.x(m.x), y:map.y(m.y) }; });
    marksEl.innerHTML = at.map(function(p){
      return '<i style="left:' + p.x.toFixed(1) + 'px;top:' + p.y.toFixed(1) + 'px;border-color:' + KIND_COLOR[p.m.k] + '"></i>';
    }).join('') + labels(at);
  }
  // What lies there, beside each ring: the most telling item's name and how many others are on the tile. A
  // label that would cover a ring or another label goes to another side; where all are taken it stays away until
  // the player zooms in. The order is the marks' own, so nothing jumps while the battlefield scrolls.
  // Drawn in the game's own small letters, as big as our controls' (--px): measured in just that, and anew when
  // the size changes or the letters arrive (page/letters.js reads them from the game's data).
  var nameTag = { px:0, h:16, max:190, font:'' }, widths = {}, ruler = null;
  function labelSize(){
    var px = window.__ja2Pixels ? __ja2Pixels.px : 1;
    if (nameTag.px === px) return;
    nameTag = { px:px, h:Math.max(16, Math.round(13 * px)), max:190 * px, font:'400 ' + 12 * px + 'px "ja2 small",system-ui,-apple-system,sans-serif' };
    widths = {};
  }
  function onFonts(){ nameTag.px = 0; drawOver(); }
  function labelText(m){
    if (m.name === undefined) return '';                     // an engine before patch 0034
    var name = m.name.length > 22 ? m.name.slice(0, 20).trim() + '…' : m.name;
    var s = m.money ? '$' + m.n : name ? name + (m.n > 1 ? ' ×' + m.n : '') : KIND_TEXT[m.k];
    return m.more ? s + ' +' + m.more : s;
  }
  function labelWidth(s){
    if (widths[s]) return widths[s];
    if (!ruler) ruler = document.createElement('canvas').getContext('2d');
    ruler.font = nameTag.font;
    return widths[s] = Math.min(nameTag.max, Math.ceil(ruler.measureText(s).width) + 12);
  }
  function labels(at){
    var taken = at.map(function(p){ return [p.x - 11, p.y - 11, p.x + 11, p.y + 11]; }), out = [];
    var gs = window.__ja2GameState, l = gs && gs.look && gs.look.grid !== undefined && spot ? gs.look : null, map = l && mapping(), lx, ly, lw;
    if (l){                                                // the item shown (drawLook) has a bigger label of its own, above its ring
      lx = map.x(l.x); ly = map.y(l.y); lw = labelWidth(spot.words) * .7;
      taken.push([lx - lw, ly - 62, lx + lw, ly - 20]);
    }
    at.slice().sort(function(a, b){ return KIND_RANK[a.m.k] - KIND_RANK[b.m.k]; }).forEach(function(p){
      var s = labelText(p.m);
      if (!s || l && Math.abs(p.x - lx) < 2 && Math.abs(p.y - ly) < 2) return;
      var w = labelWidth(s), h = nameTag.h, R = p.x + 13, L = p.x - 13 - w, C = p.x - w / 2, M = p.y - h / 2;
      [[R, M], [L, M], [C, p.y + 13], [C, p.y - 13 - h], [R, M + 14], [R, M - 14], [L, M + 14], [L, M - 14]].some(function(c){
        var q = [c[0], c[1], c[0] + w, c[1] + h];
        if (taken.some(function(o){ return q[0] < o[2] && q[2] > o[0] && q[1] < o[3] && q[3] > o[1]; })) return false;
        taken.push(q);
        out.push('<b style="left:' + q[0].toFixed(1) + 'px;top:' + q[1].toFixed(1) + 'px;width:' + w + 'px;color:' + KIND_COLOR[p.m.k] + '">' + esc(s) + '</b>');
        return true;
      });
    });
    return out.join('');
  }

  // --- The tips of the loaded sector on the battlefield, top left: a button with their number, below it one row
  // a tip. A tap opens a tip level by level, as in the guide; one is open at a time. Where an open level names
  // somebody who stands here, a button shows him (lookAt). Folded away in combat and, to begin with, on a phone;
  // gone while somebody talks, whose words the engine writes there. decisions/2026-12-29-tips-on-the-battlefield.md.
  // While the items are marked, a second button opens their list instead, and a tap on one goes there (showItem).
  var fieldEl = null, fieldSel = null, fieldKey = '', fieldBattle = false, fieldInBattle = false;
  function fieldTips(){
    if (!st.field || !guide || !st.cats || !current || !visible(current)) return [];
    return place(current).tips.filter(function(t){ return st.cats[t.category] && !isDone(t); });
  }
  // What the marks are about: the items not seen yet and the traps; null while they are not marked.
  function fieldItems(){
    if (!marksOn || !tileSupported() || !lying || !current || lying.sector + (lying.level ? '_B' + lying.level : '') !== current) return null;
    return lying.list.filter(function(i){ return kindOf(i) !== 'seen'; });
  }
  function roomy(){ return Math.min(innerWidth, innerHeight) >= 600; }
  function fieldUnfolded(){
    if (fieldBattle) return fieldInBattle;
    return st.fieldOpen == null ? roomy() : st.fieldOpen;
  }
  function drawField(){
    if (!document.body) return;
    var gs = window.__ja2GameState, battle = !!(gs && gs.battle);
    if (battle !== fieldBattle){ fieldBattle = battle; fieldInBattle = false; }
    var there = !box && window.__ja2Booted && window.__ja2Screen === GAME && gs && gs.sector && !gs.talking;
    // Found or picked up: read the list anew, but not from here, inside the engine's frame.
    var left = there && marksOn && gs.itemsLeft != null ? current + ' ' + gs.itemsLeft : null;
    if (left && left !== lyingLeft){ lyingLeft = left; scheduleLive(); }
    var tips = there ? fieldTips() : [], items = there ? fieldItems() : null;
    if (!tips.length && !items){ if (fieldEl) fieldEl.hidden = true; fieldKey = ''; return; }
    if (!fieldEl){
      fieldEl = document.createElement('div'); fieldEl.id = 'ja2-field';
      fieldEl.addEventListener('click', onField);
      ['mousedown', 'mouseup', 'touchstart', 'touchend', 'wheel'].forEach(function(n){ fieldEl.addEventListener(n, function(e){ e.stopPropagation(); }, { passive:true }); });   // SDL listens on document
      document.body.appendChild(fieldEl);
    }
    var open = fieldUnfolded(), which = items && (st.fieldItems || !tips.length) ? 'items' : 'tips';
    var off = tips.length ? place(current).tips.filter(function(t){ return !st.cats[t.category] && !isDone(t); }).length : 0;
    if (!tips.some(function(t){ return t.id === fieldSel; })) fieldSel = null;
    var key = JSON.stringify([current, open && which, fieldSel, off, st.full, st.live, marksOn, tips.map(function(t){ return [t.id, st.lvl[t.id] || 0]; }), here.map(function(p){ return p.id; }),
                              items && items.map(function(i){ return [i.name, i.n, i.vis, i.grid]; }), spot && [spot.key, spotTurn[spot.key]]]);
    if (key !== fieldKey){
      var list = fieldEl.querySelector('.list'), top = list && list.dataset.of === which ? list.scrollTop : 0;
      fieldKey = key;
      fieldEl.innerHTML = '<div class="tops">' + (tips.length ? fieldTop('tips', 'bulb', tips.length, 'hint', open && which === 'tips', 'Hints for this sector') : '') +
        (items ? fieldTop('items', 'crate', items.length, 'item', open && which === 'items', 'What lies here and you have not seen yet') : '') + '</div>' +
        (!open ? '' : '<div class="list" data-of="' + which + '">' + (which === 'items' ? items.length ? itemRows(items).map(fieldItem).join('') : '<div class="row">Nothing left that you have not seen</div>' :
          tips.map(fieldTip).join('') + '<div class="foot"><button type="button" class="px-key" data-field="guide">' + (off ? off + ' more in the guide' : 'Guide') + '</button>' +
          (st.live && marksSupported() ? '<button type="button" class="px-key" data-field="marks">' + (marksOn ? 'Hide the item marks' : 'Mark the items') + '</button>' : '') + '</div>') + '</div>');
      if (open) fieldEl.querySelector('.list').scrollTop = top;
    }
    fieldEl.hidden = false;
    placeField();
  }
  function fieldTop(of, icon, n, word, on, title){
    return '<button type="button" class="top px-key' + (on ? ' on' : '') + '" data-field="' + of + '" title="' + (on ? 'Fold away' : title) + '">' + __ja2Pixels.icon(icon) +
           '<span>' + n + ' ' + word + (n === 1 ? '' : 's') + '</span></button>';
  }
  function fieldItem(r){
    var at = spot && spot.key === r.key, n = r.spots.length;
    var more = n > 1 ? (at ? spotTurn[r.key] + 1 + ' of ' + n : n + ' places') : roomy() ? KIND_TEXT[r.kind] + (r.roof ? ', roof' : '') : '';   // on a phone the name needs the room; the colour says it
    return '<button type="button" class="row it' + (at ? ' at' : '') + '" style="--c:' + KIND_COLOR[r.kind] + '" data-spot="' + esc(r.key) + '" title="Show on the battlefield">' + __ja2Pixels.icon('target') +
           '<span>' + esc(itemName(r)) + '</span>' + (more ? '<small>' + esc(more) + '</small>' : '') + '</button>';
  }
  function fieldTip(t){
    var cat = guide.categories[t.category], n = st.full ? t.levels.length : Math.min(st.lvl[t.id] || 0, t.levels.length);
    var css = ' style="--c:' + (CAT_COLOR[t.category] || '#ccc') + '" data-tip="' + esc(t.id) + '"', name = cat ? cat.label : t.category;
    if (t.id !== fieldSel)
      return '<button type="button" class="row' + (n ? '' : ' new') + '"' + css + '>' + esc(n ? t.levels[0] : name + ': tap for a hint') + '</button>';
    return '<div class="row on"' + css + '><button type="button" class="close" data-field="close" aria-label="Close this hint">' + __ja2Pixels.icon('close') + '</button>' +
           t.levels.slice(0, n).map(function(l){ return '<p>' + esc(l) + '</p>'; }).join('') + lookButtons(namedHere(openText(t))) +
           (n < t.levels.length ? '<span class="more">' + NEXT[n] + '</span>' : '') + '</div>';
  }
  // Top left of the battlefield, under what is there already (the switch for the marks, a panel at the top that
  // is as wide as the window), in combat under the engine's bar there, and only down to what is below (the
  // buttons, the panel).
  function placeField(){
    var v = window.__ja2View, M = 8, TOP_BAR = window.TOP_BAR || 0;    // page/layout.js
    if (!v) return;
    fieldEl.style.width = Math.min(300, Math.round(v.width * .42)) + 'px';
    var w = fieldEl.offsetWidth, left = Math.max(0, v.left) + M, top = Math.max(0, v.top) + M + (fieldBattle ? TOP_BAR * v.scale : 0), end = Math.min(innerHeight, v.top + v.height) - M;
    fieldEl.style.left = 'max(calc(env(safe-area-inset-left) + ' + M + 'px), ' + left + 'px)';
    left = fieldEl.getBoundingClientRect().left;
    var rects = (v.keep || []).map(function(k){ return { l:k.left, t:k.top, r:k.left + k.width, b:k.top + k.height }; });
    ['ja2-marks-off', 'ja2-tools', 'ja2-guide-btn', 'ja2-msgs', 'ja2-zoom'].forEach(function(id){
      var el = document.getElementById(id), r = el && !el.hidden && el.getBoundingClientRect();
      if (r && r.width && r.height) rects.push({ l:r.left, t:r.top, r:r.right, b:r.bottom });
    });
    rects = rects.filter(function(r){ return r.l < left + w + M && r.r > left; }).sort(function(a, b){ return a.t - b.t; });
    rects.forEach(function(r){ if (r.t < top + 40) top = Math.max(top, r.b + M); });
    rects.forEach(function(r){ if (r.t >= top) end = Math.min(end, r.t - M); });
    fieldEl.style.top = 'max(calc(env(safe-area-inset-top) + ' + M + 'px), ' + Math.round(top) + 'px)';
    fieldEl.style.maxHeight = Math.max(36, Math.round(end - top)) + 'px';
  }
  function onField(e){
    var el = e.target.closest ? e.target.closest('[data-look],[data-spot],[data-field],[data-tip]') : null;
    e.stopPropagation();
    if (!el) return;
    if (document.activeElement && fieldEl.contains(document.activeElement)) document.activeElement.blur();   // Space and Enter belong to the game
    var d = el.dataset;
    if (d.look){
      if (!roomy()){ if (fieldBattle) fieldInBattle = false; else st.fieldOpen = false; drawField(); }   // the tip would cover him
      return lookAt(+d.look);
    }
    if (d.spot) showItem(d.spot);
    else if (d.field === 'tips' || d.field === 'items'){      // the button of the list that is open folds it, the other one changes over
      var unfold = !el.classList.contains('on');
      if (fieldBattle) fieldInBattle = unfold; else st.fieldOpen = unfold;
      st.fieldItems = d.field === 'items';
      save(); readLive();
    } else if (d.field === 'guide') return open();
    else if (d.field === 'marks') setMarks(!marksOn);
    else if (d.field === 'close') fieldSel = null;
    else {
      var t = place(current).tips.filter(function(x){ return x.id === d.tip; })[0], n = st.lvl[t.id] || 0;
      if (t.id !== fieldSel){ fieldSel = t.id; if (!n) st.lvl[t.id] = 1; }
      else if (n < t.levels.length) st.lvl[t.id] = n + 1;
      save(); readLive();                                    // who is here now, for the buttons
    }
    drawField();
  }
  function drawOver(){ drawMarks(); drawLook(); drawField(); }
  window.addEventListener('ja2state', drawOver);
  window.addEventListener('resize', drawOver);
  window.addEventListener('ja2view', drawOver);         // the battlefield was zoomed or moved
  window.addEventListener('ja2fonts', onFonts);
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
      if (ps.length) h.push('<div class="live"><h3 class="px-caps">' + g[0] + ' (' + ps.length + ')</h3>' + ps.map(function(p){ return personHtml(p, true); }).join('') + '</div>');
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
      if (list.length) h.push('<div class="live"><h3 class="px-caps">' + QUEST_STATE[state] + ' (' + list.length + ')</h3>' + list.map(function(q){
        var names = guide.quests || {}, places = questPlaces(q.id);
        return '<div class="quest"><span class="qn">' + esc(names[q.id] || q.name) + '</span>' + (places.length ? '<span class="qp">' +
               places.map(function(k){ return '<button type="button" class="px-key small" data-open="' + esc(k) + '">' + esc(placeLabel(k)) + '</button>'; }).join('') + '</span>' : '') + '</div>';
      }).join('') + '</div>');
    });
    h.push('<p class="livenote">The buttons open the places with hints for the quest.</p>');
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
      return '<label><input type="checkbox" class="px-check" data-cat="' + c + '"' + (st.cats[c] ? ' checked' : '') + '>' +
             '<span class="chip px-text" style="background:' + CAT_COLOR[c] + '">' + esc(guide.categories[c].label) + '</span></label>';
    }).join('') + '<label><input type="checkbox" class="px-check" data-cat="*hidden"' + (st.hidden ? ' checked' : '') + '>Places not found yet</label>' +
      '<label><input type="checkbox" class="px-check" data-cat="*field"' + (st.field ? ' checked' : '') + '>Hints on the battlefield</label>' +
      (liveSupported() ? '<label class="spoiler"><input type="checkbox" class="px-check" data-cat="*live"' + (st.live ? ' checked' : '') + '>Live game data (spoilers)</label>' +
                         '<p class="limits">' + LIVE_LIMITS + '</p>' : '');
  }
  var LIVE_TABS = ['people', 'quests'];
  // What the live game data cannot show, by the way the game works, not because something is missing here
  // (decisions/2026-12-19-live-game-data-in-the-guide.md, "Limits").
  var LIVE_LIMITS = 'Live game data reads the running game: where everyone is, the quests, the enemies, the items. ' +
    'Two things nobody can show, by the way the game works: the items of sectors you have never entered (the game ' +
    'takes them from the map only then, and decides then which of them exist), and what only exists during a ' +
    'conversation (who speaks, who stands nearby). A hint folds away as done only where the guide knows what ends it.';

  function onClick(e){
    var el = e.target.closest ? e.target.closest('[data-look],[data-spot],[data-act],[data-tab],[data-s],[data-level],[data-entry],[data-goto],[data-open],[data-hide],[data-tip],[data-grp],a') : null;
    if (!el) return;
    if (el.tagName === 'BUTTON') el.blur();                // Space/Enter belong to the game, not this button
    if (el.tagName === 'A') return;                       // a source link opens in a new tab
    var d = el.dataset;
    if (d.act === 'close') return close();
    if (d.look){ close(); lookAt(+d.look); return; }
    if (d.spot){ close(); showItem(d.spot); return; }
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
    if (c === '*hidden') st.hidden = e.target.checked; else if (c === '*live') st.live = e.target.checked; else if (c === '*full') st.full = e.target.checked; else if (c === '*field') st.field = e.target.checked; else st.cats[c] = e.target.checked;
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
  // The numbers on the book: the tips of the entry the overlay would open at (sectorHere, or the
  // laptop page / shop / autoresolve entry), one badge per category that is switched on, in the category's
  // colour. Hidden places count nothing, so the numbers cannot give them away.
  var hintText = '';
  function hintKey(){
    var screen = window.__ja2Screen, key = SCREEN_ENTRY[screen];
    if (!key) return sectorHere();
    if (screen === LAPTOP && laptopPage()) key += '/' + laptopPage();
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
    box.innerHTML = '<div class="head px-metal px-dark px-big"><span class="title px-caps">' + __ja2Pixels.icon('book') + 'Guide</span>' +
      '<button type="button" class="px-key" data-tab="map">Map</button><button type="button" class="px-key" data-tab="screens">Screens</button>' +
      '<button type="button" class="px-key" data-tab="topics">Topics</button>' +
      '<button type="button" class="px-key" data-tab="people" hidden>People</button><button type="button" class="px-key" data-tab="quests" hidden>Quests</button><span class="gap"></span>' +
      '<button type="button" class="px-key" data-act="cats">Categories</button><button type="button" class="px-key" data-act="close">' + __ja2Pixels.icon('close') + 'Close</button></div>' +
      '<div class="cats" hidden></div><div class="body"><p class="empty">Loading the guide…</p></div>';
    // SDL listens for mouseup on the whole document: a click here is not one for the game.
    box.addEventListener('mouseup', function(e){ e.stopPropagation(); });
    box.addEventListener('click', onClick);
    box.addEventListener('change', onChange);
    document.body.appendChild(box);
    hold(true);
    ['keydown', 'keypress', 'keyup'].forEach(function(t){ window.addEventListener(t, onKey, true); });
    // Open where the player is: the laptop and the shop at their screen entry, otherwise the map at the
    // sector loaded last, or at the one selected on the strategic map.
    var entry = SCREEN_ENTRY[window.__ja2Screen];
    if (!keep){                                            // reloaded while open: stay where the player was
      if (entry && window.__ja2Screen === LAPTOP && laptopPage()) entry += '/' + laptopPage();
      if (entry){ st.tab = 'screens'; st.entry.screens = entry; }
      else if (window.__ja2Screen === GAME || window.__ja2Screen === MAP){ st.tab = 'map'; if (sectorHere()) st.sel = sectorHere(); }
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
    hold(false);
    save();
    update();
  }
  // The game waits while the guide is open (page/engine.js).
  function hold(on){ if (window.__ja2Hold) window.__ja2Hold(on); }

  var lastScreen = -1;
  function update(){
    var screen = window.__ja2Screen;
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
      btn.id = 'ja2-guide-btn'; btn.type = 'button'; btn.className = 'px-key'; btn.title = titleText(); btn.setAttribute('aria-label', titleText());
      btn.innerHTML = __ja2Pixels.icon('book') + '<span class="badges"></span>';
      btn.addEventListener('mouseup', function(e){ e.stopPropagation(); });
      btn.addEventListener('click', function(e){ e.stopPropagation(); btn.blur(); open(); });
      document.body.appendChild(btn);
      load().then(function(){ refreshBadge(); drawField(); }, function(){});
    }
    refreshBadge();
    btn.hidden = !!box || !window.__ja2Booted || BUTTON_SCREENS.indexOf(window.__ja2Screen) < 0;
    drawOver();
    scheduleLive();
  }

  window.addEventListener('keydown', onShortcut, true);

  // Ends this copy for a reload: the box, button and style go, the settings are saved. True if it was open.
  function destroy(){
    var was = !!box;
    ['keydown', 'keypress', 'keyup'].forEach(function(t){ window.removeEventListener(t, onKey, true); });
    window.removeEventListener('keydown', onShortcut, true);
    window.removeEventListener('ja2state', onState);
    window.removeEventListener('ja2state', drawOver);
    window.removeEventListener('resize', drawOver);
    window.removeEventListener('ja2view', drawOver);
    window.removeEventListener('ja2fonts', onFonts);
    clearTimeout(liveTimer); clearTimeout(coverTimer);
    if (marksEl){ marksEl.remove(); marksEl = null; }
    if (marksOff){ marksOff.remove(); marksOff = null; }
    if (lookEl){ lookEl.remove(); lookEl = null; }
    if (fieldEl){ fieldEl.remove(); fieldEl = null; }
    if (box){ box.remove(); box = null; hold(false); }
    if (btn){ btn.remove(); btn = null; }
    if (styleEl){ styleEl.remove(); styleEl = null; }
    mapCopy.save(); mapCopy.leave();
    save();
    return was;
  }

  window.__ja2Guide = { update:update, open:open, close:close, destroy:destroy,
                        frame:function(x, y, w, h, px){ mapCopy.frame(x, y, w, h, px); },
                        current:function(){ return current; }, laptopPage:laptopPage,
                        marks:function(){ return marksOn; } };
  if (prev){ update(); if (wasOpen) open(true); }
})();
