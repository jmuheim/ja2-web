// SPDX-License-Identifier: GPL-3.0-or-later
// The ways out of a sector as buttons on the battlefield: the edges of the map, ladders, mines and caves, and the
// vehicles, to get in and out. The engine lists them while the switch is on (the game state's exits, ja2_mark_exits) and does what a tap means
// (ja2_exit): bring the view there, send the selected mercs, or open the menu that asks who leaves. What the
// page adds is where the buttons stand: never under the panel, the button bar or the guide's buttons.
// The switch is a button under the guide's book: one more key would break the button bar into two rows on an iPad.
// Beside it a second one: shots and throws at both levels or only the one shown (aimSetting, page/options.js).
// decisions/2026-12-30-exit-icons.md. window.__ja2Exits: supported(), on(), toggle(), update().
(function(){
  var KEY = 'ja2_exits', GAME = 5;          // GAME: ScreenID GAME_SCREEN
  var H = 27, GAP = 6, PIN = 26, ROOF = 42; // a button's height (as our others: update), its distance from the rest, from the place; how high a vehicle is
  var DIRS = { north:[0, -1], south:[0, 1], west:[-1, 0], east:[1, 0] };
  // What a button must not cover, or be under: the page's own controls over the battlefield, and the engine's menus
  // and speeches as the page shows them (page/menus.js)
  var OTHERS = '#ja2-tools,#ja2-right,#ja2-zoom,#ja2-guide-btn,#ja2-marks-off,#ja2-exits-btn,#ja2-aim-btn,#ja2-field .top,#ja2-field .row,#ja2-field .foot button,#ja2-menus canvas';

  var pixels = window.__ja2Pixels, icon = pixels.icon;     // page/pixels.js
  var TURN = { north:0, east:90, south:180, west:270 };

  var on = false, told = null, box = null, btn = null, aim = null, items = {}, follow = null, boarded = 0;
  try { on = localStorage.getItem(KEY) === '1'; } catch(e){}

  function supported(){ return !!(window.Module && typeof Module._ja2_mark_exits === 'function'); }

  // An ellipse on the tile, pixel by pixel
  var RING = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 29 15" shape-rendering="crispEdges">' +
    '<path fill="#0d0b06" d="M9 0h11v1h4v1h3v2h2v7h-2v2h-3v1h-4v1H9v-1H5v-1H2v-2H0V4h2V2h3V1h4z"/>' +
    '<path fill="#dcb56c" fill-rule="evenodd" d="M9 1h11v1h4v1h2v2h2v5h-2v2h-2v1h-4v1H9v-1H5v-1H3v-2H1V5h2V3h2V2h4zM9 3v1H6v1H4v2H3v1h1v2h2v1h3v1h11v-1h3v-1h2V8h1V7h-1V5h-2V4h-3V3z"/></svg>';

  var style = document.createElement('style');
  style.textContent = [
    '#ja2-exits{position:fixed;inset:0;z-index:43;pointer-events:none}',
    '#ja2-exits[hidden],#ja2-exits-btn[hidden],#ja2-aim-btn[hidden]{display:none}',
    '#ja2-exits button{position:absolute;left:0;top:0;padding:0 calc(8*var(--px)) 0 calc(7*var(--px));font-family:"ja2 text",system-ui,sans-serif;background-position:0 0}',
    '#ja2-exits button::before{content:"";position:absolute;inset:-9px}',             // room for a finger
    '#ja2-exits .px-icon{color:#dcb56c}',
    '#ja2-exits .away .px-icon{color:#a5894f}',
    '#ja2-exits .to{display:flex}',
    // The place itself: a ring on the tile, and a line to it from its button
    '#ja2-exits i{position:absolute;left:0;top:0;width:calc(29*var(--px));height:calc(15*var(--px));margin:calc(-7*var(--px)) 0 0 calc(-14*var(--px));background:url("data:image/svg+xml,' + encodeURIComponent(RING) + '") 0 0/100% 100%}',
    '#ja2-exits u{position:absolute;left:0;top:0;height:2px;margin-top:-1px;background:#dcb56c;transform-origin:0 50%;box-shadow:0 0 0 1px rgba(12,10,8,.6)}',
    '#ja2-exits i[hidden],#ja2-exits u[hidden]{display:none}',
    '#ja2-exits-btn,#ja2-aim-btn{position:fixed;z-index:50;left:0;top:0}',
    '#ja2-exits-btn::before,#ja2-aim-btn::before{content:"";position:absolute;inset:-8px}'
  ].join('\n');
  document.head.appendChild(style);

  // SDL listens on document: nothing of a press on these buttons may reach the game
  function shield(el){
    ['mousedown', 'mouseup', 'touchstart', 'touchend', 'touchmove'].forEach(function(t){ el.addEventListener(t, function(e){ e.stopPropagation(); }); });
  }

  // The battlefield as shown and how framebuffer px come onto it, with the zoom
  function mapping(){
    var c = window.Module && Module.canvas, v = window.__ja2View;
    if (!c || !v || !c.width) return null;
    var r = c.getBoundingClientRect(), s = r.width / c.width, vw = window.innerWidth, vh = window.innerHeight;
    return { s:s, x:function(x){ return r.left + (x + .5) * s; }, y:function(y){ return r.top + (y + .5) * s; },
             left:Math.max(0, v.left), top:Math.max(0, v.top), right:Math.min(vw, v.left + v.width), bottom:Math.min(vh, v.top + v.height) };
  }
  function inset(){                                       // the notch and the home bar
    if (!inset.el){
      inset.el = document.createElement('div');
      inset.el.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;top:env(safe-area-inset-top);left:env(safe-area-inset-left);right:env(safe-area-inset-right);bottom:env(safe-area-inset-bottom)';
      document.body.appendChild(inset.el);
    }
    return inset.el.getBoundingClientRect();
  }
  function taken(but, but2){
    var list = ((window.__ja2View || {}).keep || []).map(function(k){ return [k.left, k.top, k.left + k.width, k.top + k.height]; });
    document.querySelectorAll(OTHERS).forEach(function(el){
      if (el === but || el === but2) return;
      // The box round the button bar is wider than its buttons; they are what counts
      var parts = el.id === 'ja2-tools' || el.id === 'ja2-right' ? el.querySelectorAll('button') : [el];
      Array.prototype.forEach.call(parts, function(p){
        var r = p.getBoundingClientRect();
        if (r.width && r.height) list.push([r.left, r.top, r.right, r.bottom]);
      });
    });
    return list;
  }
  // The player's mercs and their names: they gather at a ladder, and its button must not hide them
  function mercs(st, m){
    var s = m.s;
    return (st.mercs || []).filter(function(p){ return p.pos; }).map(function(p){
      var x = m.x(p.pos.x), y = m.y(p.pos.y);
      return [x - 16 * s, y - 62 * s, x + 16 * s, y + 6 * s];
    });
  }
  function isFree(x, y, w, area, list){                   // the switch is as high as an exit's button
    if (x < area[0] || y < area[1] || x + w > area[2] || y + H > area[3]) return false;
    return !list.some(function(r){ return x < r[2] + GAP && x + w > r[0] - GAP && y < r[3] + GAP && y + H > r[1] - GAP; });
  }
  // The free place nearest to the wanted one; along: only that way first (0 left and right, 1 up and down), so a
  // button of an edge stays at its edge
  function place(x, y, w, area, list, along){
    x = Math.max(area[0], Math.min(area[2] - w, x)); y = Math.max(area[1], Math.min(area[3] - H, y));
    if (isFree(x, y, w, area, list)) return [x, y];
    var STEP = 8, best = null, bestD = Infinity, d, s;
    if (along !== undefined){
      for (d = STEP; d < 2000; d += STEP) for (s = -1; s < 2; s += 2){
        var ax = along ? x : x + s * d, ay = along ? y + s * d : y;
        if (isFree(ax, ay, w, area, list)) return [ax, ay];
      }
    }
    for (var gy = area[1]; gy <= area[3] - H; gy += STEP) for (var gx = area[0]; gx <= area[2] - w; gx += STEP){
      d = (gx - x) * (gx - x) + (gy - y) * (gy - y);
      if (d < bestD && isFree(gx, gy, w, area, list)){ bestD = d; best = [gx, gy]; }
    }
    return best || [x, y];
  }

  // The buttons of one vehicle stand in a row: the next one right of it, left of it, above or below it; where
  // it was before while that is free
  function beside(it, row, area, list){
    var at = [[row.right + GAP, row.top], [row.left - GAP - it.w, row.top], [row.left, row.top - GAP - H], [row.left, row.top + GAP + H]];
    var free = [it.side || 0, 0, 1, 2, 3].filter(function(n){ return isFree(at[n][0], at[n][1], it.w, area, list); });
    if (!free.length) return place(at[0][0], at[0][1], it.w, area, list);
    it.side = free[0];
    return at[it.side];
  }

  function isCar(e){ return e.dir === 'in' || e.dir === 'out' || e.dir === 'drive'; }
  function words(e){
    var here = (window.__ja2GameState || {}).sector || '', to = e.to.replace(/_.*$/, '');
    var level = e.level ? 'Level ' + e.level : 'Surface';
    if (isCar(e)) return e.dir === 'drive' ? 'Drive' : 'Get ' + e.dir;
    if (DIRS[e.dir] || (e.dir === 'through')) return to;
    return to === here.replace(/_.*$/, '') ? level : to + ' · ' + level;
  }
  function title(e){
    if (e.dir === 'in') return 'The selected mercs get into this vehicle';
    if (e.dir === 'out') return 'Everybody gets out of this vehicle';
    if (e.dir === 'drive') return 'Opens the map: tap the sector this vehicle drives to';
    return (DIRS[e.dir] ? 'To the ' + e.dir + ': ' : e.dir === 'up' ? 'Up to: ' : e.dir === 'down' ? 'Down to: ' : 'Through to: ') + words(e) +
      '. The selected mercs walk there; once there, again to leave';
  }
  function make(e){
    var it = { el:document.createElement('button'), ring:null, line:null, w:0, born:Date.now() };
    it.el.type = 'button'; it.el.className = 'px-key';
    it.el.dataset.exit = e.id;
    if (!DIRS[e.dir]){
      it.line = box.appendChild(document.createElement('u'));
      if (!isCar(e)) it.ring = box.appendChild(document.createElement('i'));
    }
    box.appendChild(it.el);
    return it;
  }
  function drop(id){
    var it = items[id];
    [it.el, it.ring, it.line].forEach(function(x){ if (x) x.remove(); });
    if (it.el.dataset.dir === 'in') boarded = Date.now();
    delete items[id];
  }

  function tap(id){
    var st = window.__ja2GameState, e = st && st.exits && st.exits.filter(function(x){ return x.id === id; })[0], zm = window.__ja2Zoom;
    if (!e || !supported()) return;
    // Where "Get in" was the others stand then: a double tap must not go on to one of them
    if ((e.dir === 'out' || e.dir === 'drive') && Date.now() - Math.max(items[id].born, boarded) < 700) return;
    // Zoomed in, a place on the engine's view can still be outside what is shown: only the page knows
    if (e.dir === 'drive'){ Module._ja2_exit(id); return; }     // the map opens: no need to see the vehicle first
    if (zm && zm.level() > 1 && e.on && !isShown(e, mapping())){ centre(e); return; }
    if (Module._ja2_exit(id) && !e.on) follow = { id:id, until:Date.now() + 900 };
  }
  function isShown(e, m){
    var d = DIRS[e.dir], x = m.x(e.x), y = m.y(e.y), S = 70 * m.s;      // the view stops up to 60 px before an edge
    if (!e.on) return false;
    if (d) return d[0] ? x > m.left - S && x < m.right + S : y > m.top - S && y < m.bottom + S;
    return x > m.left && x < m.right && y > m.top && y < m.bottom;
  }
  // Zoomed in: move what is shown to the exit, or along to its edge
  function centre(e){
    var zm = window.__ja2Zoom, z = zm.get(), v = window.__ja2View, d = DIRS[e.dir];
    if (!v) return;
    zm.set(z.z, d && !d[0] ? z.ox : e.x - v.fbW / z.z / 2, d && !d[1] ? z.oy : e.y - v.bfH / z.z / 2);
  }

  var busy = false, resized = false;
  function draw(){
    var st = window.__ja2GameState, zm = window.__ja2Zoom;
    var list = on && window.__ja2Booted && window.__ja2Screen === GAME && st && st.exits && !st.assignMenu && !st.touchMenu &&
      !document.getElementById('ja2-guide') ? st.exits : null;
    if (list && follow && zm && zm.level() > 1){
      var f = follow.until > Date.now() && list.filter(function(e){ return e.id === follow.id; })[0];
      if (f){ busy = true; try { centre(f); } finally { busy = false; } } else follow = null;
    }
    var m = list && mapping();
    if (!m){ if (box) box.hidden = true; return; }
    if (!box){
      box = document.createElement('div'); box.id = 'ja2-exits';
      shield(box);
      box.addEventListener('click', function(ev){
        ev.stopPropagation();
        var b = ev.target.closest('button');
        if (b){ b.blur(); tap(+b.dataset.exit); }
      });
      document.body.appendChild(box);
    }
    box.hidden = false;
    var ids = {};
    list.forEach(function(e){ ids[e.id] = 1; });
    Object.keys(items).forEach(function(id){ if (!ids[id]) drop(id); });

    var safe = inset(), M = 4;
    var area = [Math.max(m.left, safe.left) + M, Math.max(m.top, safe.top) + M, Math.min(m.right, safe.right) - M, Math.min(m.bottom, safe.bottom) - M];
    var cx = (m.left + m.right) / 2, cy = (m.top + m.bottom) / 2, full = taken(), ours = mercs(st, m), row = null;
    // The edges first: they have their fixed place, the others go round them
    list.forEach(function(e){
      var it = items[e.id] || (items[e.id] = make(e)), d = DIRS[e.dir], shown = e.dir === 'drive' || isShown(e, m), x = m.x(e.x), y = m.y(e.y) - (isCar(e) ? ROOF * m.s : 0), at, joined = false;
      var key = [e.dir, e.to, e.level, st.sector].join();
      if (it.key !== key){
        it.key = key;
        it.el.innerHTML = (d ? '<span class="to">' + icon('north') + '</span>' : icon({ up:1, down:1, through:1, in:1, out:1 }[e.dir] ? e.dir : e.dir === 'drive' ? 'wheel' : 'door')) + '<span></span>';
        it.el.lastChild.textContent = words(e);
        it.el.title = title(e);
        it.el.dataset.dir = e.dir;
        if (d) it.el.firstChild.style.transform = 'rotate(' + TURN[e.dir] + 'deg)';
        it.w = 0;
      }
      if (it.cls !== !shown) { it.cls = !shown; it.el.classList.toggle('away', !shown); it.el.classList.toggle('px-off', !shown); }
      if (!it.w) it.w = it.el.offsetWidth;
      if (d) at = place(d[0] < 0 ? area[0] : d[0] > 0 ? area[2] - it.w : cx - it.w / 2, d[1] < 0 ? area[1] : d[1] > 0 ? area[3] - H : cy - H / 2, it.w, area, full, d[0] ? 1 : 0);
      else if (row && isCar(e) && row.x === e.x && row.y === e.y){ at = beside(it, row, area, full.concat(ours)); joined = true; }
      else if (shown){
        // It stays where it stood beside its place as long as that is free: a button that jumps is hard to tap
        var all = full.concat(ours);
        at = it.off && isFree(x + it.off[0], y + it.off[1], it.w, area, all) ? [x + it.off[0], y + it.off[1]] : place(x - it.w / 2, y - PIN - H, it.w, area, all);
        it.off = [at[0] - x, at[1] - y];
      }
      else {                                              // out of view: at the border, on the way there
        var dx = x - cx, dy = y - cy, k = Math.min(Math.abs(dx) > 1 ? (area[2] - area[0]) / 2 / Math.abs(dx) : 1e9, Math.abs(dy) > 1 ? (area[3] - area[1]) / 2 / Math.abs(dy) : 1e9);
        at = place(cx + dx * k - it.w / 2, cy + dy * k - H / 2, it.w, area, full);
      }
      if (!shown) it.off = null;
      full.push([at[0], at[1], at[0] + it.w, at[1] + H]);
      if (isCar(e)) row = joined ? { x:e.x, y:e.y, left:Math.min(row.left, at[0]), right:Math.max(row.right, at[0] + it.w), top:row.top } : { x:e.x, y:e.y, left:at[0], right:at[0] + it.w, top:at[1] };
      it.el.style.transform = 'translate(' + Math.round(at[0]) + 'px,' + Math.round(at[1]) + 'px)';
      if (!it.line) return;
      it.line.hidden = !shown || joined;
      if (it.ring) it.ring.hidden = !shown;
      if (!shown) return;
      if (it.ring) it.ring.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      var bx = Math.max(at[0] + 14, Math.min(at[0] + it.w - 14, x)), by = y > at[1] + H ? at[1] + H : y < at[1] ? at[1] : at[1] + H / 2;
      it.line.style.width = Math.max(0, Math.hypot(x - bx, y - by) - (it.ring ? 8 : 0)).toFixed(1) + 'px';
      it.line.style.transform = 'translate(' + bx.toFixed(1) + 'px,' + by.toFixed(1) + 'px) rotate(' + Math.atan2(y - by, x - bx).toFixed(4) + 'rad)';
    });
  }

  // The switch: under the guide's book and its badges, or left of it where the panel's arrow is there (the dock at
  // the top), else further down. Where the book stands over the side panel's column, in the battlefield's corner.
  function placeButton(){
    var book = document.getElementById('ja2-guide-btn'), wrap = document.getElementById('wrap'), m = mapping();
    if (!book || book.hidden || !m) return;
    var b = book.getBoundingClientRect(), safe = inset(), area = [safe.left, safe.top, safe.right, safe.bottom], W = H, at = [];
    if (wrap.classList.contains('side') && !wrap.classList.contains('full')) at.push([m.right - W - 8, safe.top + 8]);
    at.push([b.left, b.bottom + 28], [b.left - W - 8, b.top]);
    for (var y = b.bottom + 36; y < safe.bottom - H; y += 8) at.push([b.left, y]);
    var list = taken(btn, aim), free = at.filter(function(p){ return isFree(p[0], p[1], W, area, list); })[0] || at[0];
    btn.style.transform = 'translate(' + Math.round(free[0]) + 'px,' + Math.round(free[1]) + 'px)';
  }
  function drawButton(){
    var show = supported() && window.__ja2Booted && window.__ja2Screen === GAME && !document.getElementById('ja2-guide');
    if (!btn && show){
      btn = document.createElement('button'); btn.id = 'ja2-exits-btn'; btn.type = 'button'; btn.className = 'px-key';
      btn.innerHTML = icon('door');
      shield(btn);
      btn.addEventListener('click', function(e){ e.stopPropagation(); btn.blur(); toggle(); });
      document.body.appendChild(btn);
    }
    if (!btn) return;
    btn.hidden = !show;
    if (show) placeButton();
    btn.classList.toggle('on', on);
    btn.title = on ? 'Hide the ways out of the sector and the vehicles' : 'Show the ways out of the sector and the vehicles';
  }
  // The other switch: below the first one, or left of it, else further down. Not in mines: there is one level only.
  function drawAim(){
    var set = window.aimSetting, st = window.__ja2GameState;
    var show = !!btn && !btn.hidden && !!set && set.supported() && !!st && st.level === 0;
    if (!aim && show){
      aim = document.createElement('button'); aim.id = 'ja2-aim-btn'; aim.type = 'button'; aim.className = 'px-key';
      aim.innerHTML = icon('aim');
      shield(aim);
      aim.addEventListener('click', function(e){
        e.stopPropagation(); aim.blur();
        set.set(!set.both());
        // Short, or on a phone the message covers the switch
        if (window.__ja2Toast) window.__ja2Toast(set.both() ? 'Aim at both levels' : 'Aim at the level shown only');
        update();
      });
      document.body.appendChild(aim);
    }
    if (!aim) return;
    aim.hidden = !show;
    if (!show) return;
    var b = btn.getBoundingClientRect(), safe = inset(), area = [safe.left, safe.top, safe.right, safe.bottom], list = taken(aim), far = 16, at = [[b.left, b.bottom + far], [b.left - H - far, b.top]];
    for (var y = b.bottom + far + 8; y < safe.bottom - H; y += 8) at.push([b.left, y]);
    var free = at.filter(function(p){ return isFree(p[0], p[1], H, area, list); })[0] || at[0];
    aim.style.transform = 'translate(' + Math.round(free[0]) + 'px,' + Math.round(free[1]) + 'px)';
    aim.classList.toggle('on', set.both());
    aim.title = set.both() ? 'Shots and throws reach both levels; tap for the level shown only' : 'Shots and throws stay on the level shown; tap for both levels';
  }

  function update(){
    if (busy || !document.body) return;
    // Another size, or the letters are there now: the buttons are as wide as their words
    if (H !== pixels.key || resized){ H = pixels.key; resized = false; Object.keys(items).forEach(function(id){ items[id].w = 0; }); }
    if (supported() && window.__ja2Booted && told !== on){ told = on; Module._ja2_mark_exits(on ? 1 : 0); }
    drawButton();
    drawAim();
    draw();
  }
  function toggle(){
    on = !on;
    try { if (on) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch(e){}
    if (on && window.__ja2Toast) window.__ja2Toast('Tap an exit: your mercs walk there. Once there, tap again to leave. A tap on a vehicle gets in.');
    update();
  }

  window.__ja2Exits = { supported:supported, on:function(){ return on; }, toggle:toggle, update:update };
  window.addEventListener('ja2fonts', function(){ resized = true; update(); });
  ['ja2state', 'ja2view', 'resize'].forEach(function(t){ window.addEventListener(t, update); });
  setInterval(update, 1000);                               // the guide or the panel opened: no event says so
})();
