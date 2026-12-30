
// Per-screen canvas presentation. The engine runs at ONE global internal
// resolution (the browser size, see computeStartResolution) - but each screen is
// presented differently:
//
//  • BATTLE (tactical, GAME_SCREEN=5): the engine renders the whole framebuffer
//    (the tactical viewport fills the screen minus the HUD bar), so we present the
//    whole framebuffer fit-to-window → native/crisp, more battlefield visible.
//    On wide screens the side panel (sidePanel) shows the battlefield down to the HUD
//    bar only and the HUD bar in a column beside it - also in the shop.
//  • Every other screen (menu, laptop, A.I.M., strategic map, save/load…): the
//    engine draws fixed 640x480 art CENTERED in the big framebuffer (STD_SCREEN
//    offset). We zoom that centered 640x480 sub-region up to fill the window, so
//    those screens look exactly as they did at native 640x480 - no black island.
//
// Only the canvas *element's* CSS box changes (framebuffer untouched). SDL2's
// emscripten mouse handler maps  mx = targetX * window->w / cssW ; with the
// UI-zoom box below a click lands on the exact framebuffer pixel the game expects,
// so input is accurate in both modes with no engine change.
var EDIT_SCREEN = 0, GAME_SCREEN = 5, MAP_SCREEN = 9, LOADSAVE_SCREEN = 11, FADE_SCREEN = 13, MSG_BOX_SCREEN = 14, SHOPKEEPER_SCREEN = 19;  // ScreenIDs.h
// Dev/debug screens that also draw across the whole framebuffer: PALEDIT 7, DEBUG 8, MAPUTILITY 12, QUEST_DEBUG 25.
var FULL_FRAME_DEV = [7, 8, 12, 25];
// Screens drawn across the WHOLE framebuffer (not centered 640x480 art): tactical, the shopkeeper
// (panel at 0,0 over the tactical view + the full-width HUD bar - issue #6), and the map editor with
// its file dialog (LOADSAVE_SCREEN, fixed coords over the editor; NOT the game's SAVE_LOAD_SCREEN).
// Keep in sync with VisibleUIArea() in source-ja2/src/game/UILayout.cc (the engine clamps popups to it).
function isFullFrame(screen){ return screen === GAME_SCREEN || screen === SHOPKEEPER_SCREEN || screen === EDIT_SCREEN || screen === LOADSAVE_SCREEN || FULL_FRAME_DEV.indexOf(screen) >= 0; }
window.__ja2Screen = (typeof window.__ja2Screen === 'number') ? window.__ja2Screen : -1;

// Side panel, for wide screens (a phone in landscape): the battlefield takes the whole height and the
// bottom panel goes into a column on its right, cut into three pieces stacked at its bottom. The
// engine still draws the panel at the bottom of its framebuffer. The page clips the canvas at the
// panel's top edge and, on every frame the engine draws, copies the pieces into the column - from the
// frame the engine uploads to WebGL (texSubImage2D: the whole frame, BGRA, straight from the wasm
// heap, so nothing is read back from the GPU). Touches and clicks on the column are replayed on the
// canvas at the same spot of the panel, so the engine takes them as touches on its own panel.
// Switched on at boot together with the resolution (sideRes); see
// decisions/2026-12-15-side-panel-on-wide-screens.md.
var SIDE_COL_W = 247;   // framebuffer px: the column, as wide as the widest piece
var SIDE_COL_H = 420;   // framebuffer px: the three pieces of the single-merc panel
var PANEL_ROWS = 140;   // framebuffer px: with the side panel or the overlay, the rows below what is shown of the
                        // battlefield - the taller panel's, so that the view is the same under both
var sidePanel = (function(){
  // The engine's two bottom panels (640 px wide, centred), each cut between its groups. Team panel:
  // three mercs | three mercs | buttons and radar. Single-merc panel: portrait, stats and actions |
  // body | pockets and radar. The cuts leave out the rim of the whole panel at the right and,
  // beside the first three mercs, at the left (4 px): the column is that much narrower and the battlefield
  // wider. Between the body and the pockets the panel goes on without an edge, so the body
  // gets the dark one of its left side once more, mirrored: the third number is how many columns (finish).
  var PANELS = {
    team: { h:120, cuts:[[5, 252], [255, 502], [502, 636]] },
    sm:   { h:140, cuts:[[0, 214], [214, 389, 3], [389, 636]] }
  };
  // Which panel is up: the game state says so (panel, engine patch 0030). Its pixels do not: the engine ends
  // its view above the taller panel under both (tellEngine), so the single-merc panel's top rows stay on the
  // frame over the team panel. They are for an engine or a screen that reports no state: the single-merc
  // panel's top border is the same for every merc. [x, B, G, R] in row SM_PROBE_Y of
  // that panel, as the engine uploads them; x clear of 214..534, where the item description box and
  // the stack popups cover the panel. The pieces switch once two frames in a row agree.
  var SM_PROBE_Y = 2, SM_PROBE_MIN = 12;
  // Behind the pieces and under the battlefield, instead of black: a seamless tile of darker patches
  // and a light brown grain over the panel's average brown (#wrap.side in the CSS).
  var TEXTURE = "<svg xmlns='http://www.w3.org/2000/svg' width='192' height='192'>" +
    "<filter id='p' x='0' y='0' width='1' height='1' color-interpolation-filters='sRGB'>" +
    "<feTurbulence type='fractalNoise' baseFrequency='.03' numOctaves='3' stitchTiles='stitch'/>" +
    "<feColorMatrix values='0 0 0 0 .08 0 0 0 0 .06 0 0 0 0 .03 1.8 0 0 0 -.75'/></filter>" +
    "<filter id='g' x='0' y='0' width='1' height='1' color-interpolation-filters='sRGB'>" +
    "<feTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='2' stitchTiles='stitch'/>" +
    "<feColorMatrix values='0 0 0 0 .37 0 0 0 0 .3 0 0 0 0 .2 1.4 0 0 0 -.55'/></filter>" +
    "<rect width='100%' height='100%' filter='url(#p)'/><rect width='100%' height='100%' filter='url(#g)'/></svg>";
  var SM_PROBE = [[6,57,97,123], [30,90,141,172], [55,82,149,180], [80,98,141,164], [105,57,72,98], [130,41,56,82],
                  [155,41,56,82], [180,123,133,148], [200,32,40,49], [548,41,56,82], [565,41,56,82], [582,32,56,82],
                  [599,41,60,90], [616,41,60,90], [630,32,56,82], [637,90,97,106]];
  var on = false, el = null, ctx = null, hooked = false, broken = false;
  // Strip: the whole panel in one piece at the bottom, where the zoomed battlefield would cover it
  // (zoom, below). Same copying and the same replayed touches as the column.
  var strip = false;
  // Overlay (setOverlay, at boot): the engine's resolution makes the battlefield fill the screen, the
  // panel's rows lie below it, off screen, and the strip floats in the battlefield's bottom right
  // corner - or its top right one: the arrow button beside it moves the whole dock up and down
  // (remembered per device). The engine keeps drawing the panel, so the page keeps copying it and
  // knows which panel is up. See decisions/2026-12-20-panel-over-the-map.md and
  // decisions/2026-12-29-dock-right-messages-lifted.md.
  var over = false, dockTop = false, toggle = null;
  try { dockTop = localStorage.getItem('ja2_dock') === 'top'; } catch(e){}
  var mode = 'team', seen = null, told = false;
  var images = {};               // mode → ImageData of that panel, reused every frame
  var pieces = null;             // where they go: [{a, b, x, y, w, h, end}], for this mode and column height
  var touches = new Map();       // finger on the column → the touch replayed on the canvas
  var nextId = 1, lastMouse = null;
  // A release reaches the canvas at least this long after its press: the engine looks at the button
  // once a frame, and a quicker tap could come and go in between.
  var UP_MS = 50, downAt = 0;

  function sideScreen(screen){ return on && (screen === GAME_SCREEN || screen === SHOPKEEPER_SCREEN); }
  function active(){ return !!window.__ja2Booted && sideScreen(window.__ja2Screen); }
  // The panel is copied for the column or for the strip (also while the overlay's strip is hidden).
  function copying(){ return active() || ((strip || over) && !!window.__ja2Booted && window.__ja2Screen === GAME_SCREEN); }
  function floating(screen){ return over && screen === GAME_SCREEN; }

  function isSM(px, w, h){
    var row = (h - 140 + SM_PROBE_Y) * w + ((w - 640) >> 1), hit = 0;
    SM_PROBE.forEach(function(p){
      var o = (row + p[0]) * 4;
      if (px[o] === p[1] && px[o + 1] === p[2] && px[o + 2] === p[3]) hit++;
    });
    return hit >= SM_PROBE_MIN;
  }
  // The pieces stacked at the bottom, each centred across, pixel for pixel: scaled up they looked
  // blurred.
  function arrange(){
    var p = PANELS[mode], top = el.height - p.cuts.length * p.h;
    if (!on){                                         // the strip: one piece, the whole panel
      pieces = [{ a:0, b:640, x:0, y:0, w:640, h:p.h }];
      ctx.clearRect(0, 0, el.width, el.height);
      return;
    }
    pieces = p.cuts.map(function(c, j){
      var w = c[1] - c[0], end = c[2] || 0;
      return { a:c[0], b:c[1], x:(SIDE_COL_W - w - end) >> 1, y:top + j * p.h, w:w, h:p.h, end:end };
    });
    ctx.clearRect(0, 0, el.width, el.height);
  }
  // The right edge of a piece that has none of its own (PANELS): its left one, column by column.
  function finish(img, r){
    for (var i = 0; i < r.end; i++){
      var from = r.a + r.end - 1 - i;
      ctx.putImageData(img, r.x + r.w + i - from, r.y, from, 0, 1, r.h);
    }
  }
  function paint(px, w, h){
    var st = window.__ja2GameState, up = st && st.panel;
    var want = PANELS[up] ? up : isSM(px, w, h) ? 'sm' : 'team';
    if (want === mode) seen = null;
    else if (want !== seen) seen = want;
    else { mode = want; seen = null; pieces = null; layoutCanvas(); }   // new clip
    if (!pieces) arrange();
    var p = PANELS[mode], img = images[mode] || (images[mode] = ctx.createImageData(640, p.h));
    var src = new Uint32Array(px.buffer, px.byteOffset, w * h), dst = new Uint32Array(img.data.buffer);
    for (var y = 0, i = 0; y < p.h; y++){
      for (var s = (h - p.h + y) * w + ((w - 640) >> 1), end = s + 640; s < end; s++, i++){
        var v = src[s];
        dst[i] = (v & 0xff00ff00) | ((v >>> 16) & 0xff) | ((v & 0xff) << 16);   // BGRA → RGBA
      }
    }
    pieces.forEach(function(r){
      ctx.putImageData(img, r.x - r.a, r.y, r.a, 0, r.w, r.h);
      finish(img, r);
    });
  }
  // The engine uploads each frame it draws in one texSubImage2D call; paint from it while it's there.
  function hook(){
    var gl = window.Module && Module.ctx;
    if (hooked || !gl) return;
    hooked = true;
    var orig = gl.texSubImage2D;
    gl.texSubImage2D = function(target, level, x, y, w, h, format, type, px){
      var r = orig.apply(this, arguments), c = Module.canvas;
      if (!broken && px && px.buffer && !x && !y && w === c.width && h === c.height && copying()){
        try { paint(px, w, h); }
        catch(e){ broken = true; console.error('[side panel] stopped', e); }
      }
      return r;
    };
  }

  // A point on the column (client px) → the same spot of the panel on the canvas, or null between
  // the pieces.
  function toCanvas(cx, cy){
    var r = el.getBoundingClientRect(), c = Module.canvas, cr = c.getBoundingClientRect();
    if (!r.width || !r.height || !cr.width || !cr.height) return null;
    var u = (cx - r.left) * el.width / r.width, v = (cy - r.top) * el.height / r.height;
    var p = PANELS[mode], hit = (pieces || []).filter(function(q){
      return u >= q.x && u < q.x + q.w && v >= q.y && v < q.y + q.h;
    })[0];
    if (!hit) return null;
    var fx = ((c.width - 640) >> 1) + hit.a + (u - hit.x) * (hit.b - hit.a) / hit.w;
    var fy = c.height - p.h + (v - hit.y) * p.h / hit.h;
    return { x: cr.left + fx * cr.width / c.width, y: cr.top + fy * cr.height / c.height };
  }
  // Replayed touches are plain objects: Emscripten's handler only reads these fields, controls.js also panel.
  // Their own ids, so they never mix with fingers on the battlefield.
  function finger(id, p){
    return { panel:true, identifier:id, clientX:p.x, clientY:p.y, screenX:p.x, screenY:p.y, pageX:p.x + scrollX, pageY:p.y + scrollY };
  }
  function onTouch(e){
    e.preventDefault(); e.stopPropagation();
    var changed = [];
    for (var i = 0; i < e.changedTouches.length; i++){
      var t = e.changedTouches[i], p = toCanvas(t.clientX, t.clientY), cur = touches.get(t.identifier);
      if (e.type === 'touchstart'){
        if (!p) continue;                                // between the pieces: nothing
        cur = finger(1000000 + nextId++, p);
        touches.set(t.identifier, cur);
      } else {
        if (!cur) continue;
        if (p) touches.set(t.identifier, cur = finger(cur.identifier, p));   // off the pieces: stays put
        if (e.type !== 'touchmove') touches.delete(t.identifier);
      }
      changed.push(cur);
    }
    if (changed.length) dispatch(touchEvent(e.type, changed), e.type === 'touchstart', e.type === 'touchend');
  }
  function touchEvent(type, changed){
    var all = Array.from(touches.values()), ev = new Event(type, { bubbles:true, cancelable:true });
    Object.defineProperties(ev, { touches:{ value:all }, targetTouches:{ value:all }, changedTouches:{ value:changed } });
    return ev;
  }
  // The column went away under a finger (another screen): let go of it, so the engine holds nothing.
  function cancelTouches(){
    if (!touches.size) return;
    var held = Array.from(touches.values());
    touches.clear();
    Module.canvas.dispatchEvent(touchEvent('touchcancel', held));
  }
  // Mouse (desktop): the same, button for button. SDL takes mouseup on the whole document, so the
  // column's own events stop here.
  function onMouse(e){
    e.stopPropagation();
    var p = toCanvas(e.clientX, e.clientY) || (e.type === 'mouseup' ? lastMouse : null);
    if (!p) return;
    lastMouse = p;
    dispatch(new MouseEvent(e.type, { bubbles:true, cancelable:true, view:window,
      clientX:p.x, clientY:p.y, screenX:p.x, screenY:p.y, button:e.button, buttons:e.buttons }),
      e.type === 'mousedown', e.type === 'mouseup');
  }
  function dispatch(ev, down, up){
    var wait = up ? downAt + UP_MS - performance.now() : 0;
    if (down) downAt = performance.now();
    if (wait > 0) setTimeout(function(){ Module.canvas.dispatchEvent(ev); }, wait);
    else Module.canvas.dispatchEvent(ev);
  }
  function build(){
    el = document.createElement('canvas');
    el.id = 'ja2-side'; el.hidden = true; el.width = SIDE_COL_W;
    var wrap = document.getElementById('wrap');
    wrap.appendChild(el);
    wrap.style.setProperty('--side-texture', 'url("data:image/svg+xml,' + encodeURIComponent(TEXTURE) + '")');
    ctx = el.getContext('2d');
    ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function(type){
      el.addEventListener(type, onTouch, { passive:false });
    });
    ['mousedown', 'mousemove', 'mouseup'].forEach(function(type){ el.addEventListener(type, onMouse); });
    el.addEventListener('contextmenu', function(e){ e.preventDefault(); });
    toggle = document.createElement('button');
    toggle.id = 'ja2-panel-x'; toggle.type = 'button'; toggle.className = 'px-key'; toggle.hidden = true;
    toggle.addEventListener('click', function(){
      dockTop = !dockTop;
      try { if (dockTop) localStorage.setItem('ja2_dock', 'top'); else localStorage.removeItem('ja2_dock'); } catch(e){}
      layoutCanvas();
    });
    // SDL takes mouse buttons on the whole document: they stop here.
    ['mousedown', 'mouseup'].forEach(function(type){ toggle.addEventListener(type, function(e){ e.stopPropagation(); }); });
    wrap.appendChild(toggle);
  }

  return {
    enable: function(){ on = true; },
    sideScreen: sideScreen,
    active: active,
    setOverlay: function(v){ over = v; },
    floating: floating,
    panelHeight: function(){ return PANELS[mode].h; },
    // Have the engine end its view at PANEL_ROWS with the team panel too (menus and messages stay above it).
    // Before the first panel comes up; engine patch 0030.
    tellEngine: function(){
      if (told || !(on || over) || !window.Module || typeof Module._ja2_view_cut !== 'function') return;
      told = true;
      Module._ja2_view_cut(PANEL_ROWS - PANELS.team.h);
    },
    // The dock is at the battlefield's top right corner, not its bottom right one (the arrow button).
    dockTop: function(){ return dockTop; },
    // The dock's arrow button: its left edge x and its top y (CSS px), beside the strip; null off the
    // tactical screen.
    placeToggle: function(x, y){
      if (x == null && !toggle) return;
      if (!el) build();
      hook();
      toggle.hidden = x == null;
      if (x == null) return;
      if (toggle.dataset.to !== (dockTop ? 'lower' : 'raise')) toggle.innerHTML = __ja2Pixels.icon(toggle.dataset.to = dockTop ? 'lower' : 'raise');
      toggle.title = dockTop ? 'Move the panel and the buttons to the bottom' : 'Move the panel and the buttons to the top';
      toggle.style.left = x + 'px'; toggle.style.top = y + 'px';
    },
    // layoutCanvas: the column at (left, top) CSS px, k CSS px per framebuffer px - or hidden (no args).
    place: function(left, top, k, fbH){
      if (!on) return;
      if (!el) build();
      hook();
      el.parentNode.classList.toggle('side', left != null);
      if (left == null){ el.hidden = true; cancelTouches(); return; }
      if (el.height !== fbH - PANEL_ROWS){ el.height = fbH - PANEL_ROWS; pieces = null; }
      el.style.left = left + 'px'; el.style.top = top + 'px';
      el.style.width = SIDE_COL_W * k + 'px'; el.style.height = (fbH - PANEL_ROWS) * k + 'px';
      el.hidden = false;
      // For the guide's book (guide.js, as big as our other buttons): does it fit into the column above its pieces? 8 px from the top
      // edge, less where it is tight (--ja2-book). On a long, low phone the pieces fill the column; then the
      // book goes left of it.
      var free = top + (fbH - PANEL_ROWS - SIDE_COL_H) * k, book = __ja2Pixels.key;
      el.parentNode.classList.toggle('full', free < book + 2);
      document.documentElement.style.setProperty('--ja2-book', Math.max(0, Math.min(8, (free - book) / 2)) + 'px');
      document.documentElement.style.setProperty('--ja2-col', window.innerWidth - left + 'px');
    },
    // The strip (zoom): on or off, and placed at (left, top) CSS px, k CSS px per framebuffer px.
    setStrip: function(v){
      if (strip === v) return;
      strip = v;
      if (!v && !on && el){ el.hidden = true; cancelTouches(); }
    },
    placeStrip: function(left, top, k){
      if (!el) build();
      hook();
      var h = PANELS[mode].h;
      if (el.width !== 640 || el.height !== h){ el.width = 640; el.height = h; pieces = null; }
      el.style.left = left + 'px'; el.style.top = top + 'px';
      el.style.width = 640 * k + 'px'; el.style.height = h * k + 'px';
      el.hidden = false;
    }
  };
})();
window.__ja2SidePanel = sidePanel;

