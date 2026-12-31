// Pinch zoom of the battlefield (decisions/2026-12-20-pinch-zoom.md). The engine keeps drawing the
// same frame; the page shows part of its battlefield enlarged, through the canvas's CSS size, position
// and clip-path. SDL measures the canvas's CSS box, so touches and clicks land where they should, as
// with the zoomed menu screens. Where the bottom panel is in the frame (not with the side panel), it
// stays at its size in a strip at its usual place (sidePanel.placeStrip). controls.js drives it with
// two fingers. Back to 1x on any other screen, and never remembered.
var ZOOM_MAX = 2.5;
var zoom = { z: 1, ox: 0, oy: 0, view: null };   // ox, oy: top left of what is shown, framebuffer px
// window.__ja2View: the battlefield as shown at 1x (CSS px), its scale (CSS px per framebuffer px), the
// framebuffer's width and the battlefield's height; null off the tactical screen. For controls.js.
window.__ja2View = null;
function clampZoom(){
  var v = zoom.view;
  zoom.z = Math.max(1, Math.min(ZOOM_MAX, zoom.z));
  if (!v || zoom.z <= 1){ zoom.ox = zoom.oy = 0; return; }
  zoom.ox = Math.max(0, Math.min(v.fbW - v.fbW / zoom.z, zoom.ox));
  zoom.oy = Math.max(0, Math.min(v.bfH - v.bfH / zoom.z, zoom.oy));
}
window.__ja2Zoom = {
  level: function(){ return zoom.z; },
  // Zoom by factor f around the client point (cx, cy), which keeps its spot of the battlefield.
  by: function(f, cx, cy){
    var v = zoom.view;
    if (!v) return;
    var S = v.scale * zoom.z, px = (cx - v.left) / S + zoom.ox, py = (cy - v.top) / S + zoom.oy;
    zoom.z = Math.max(1, Math.min(ZOOM_MAX, zoom.z * f));
    if (zoom.z < 1.02) zoom.z = 1;
    var S2 = v.scale * zoom.z;
    zoom.ox = px - (cx - v.left) / S2; zoom.oy = py - (cy - v.top) / S2;
    clampZoom();
    zoomed();
  },
  // Move what is shown with the fingers by (dx, dy) CSS px. Returns the part it could not take (at the
  // edge of the frame, or at 1x), for the map to scroll instead.
  pan: function(dx, dy){
    var v = zoom.view;
    if (!v || zoom.z <= 1) return [dx, dy];
    var S = v.scale * zoom.z, ox = zoom.ox, oy = zoom.oy;
    zoom.ox -= dx / S; zoom.oy -= dy / S;
    clampZoom();
    zoomed();
    return [dx + (zoom.ox - ox) * S, dy + (zoom.oy - oy) * S];
  },
  // The zoom and what is shown, to put back later (controls.js zooms out while someone speaks).
  get: function(){ return { z: zoom.z, ox: zoom.ox, oy: zoom.oy }; },
  set: function(z, ox, oy){ zoom.z = z; zoom.ox = ox; zoom.oy = oy; clampZoom(); zoomed(); },
  reset: function(){ if (zoom.z === 1) return; zoom.z = 1; clampZoom(); zoomed(); }
};
// Lay out anew and tell the page's overlays (the guide's item marks): a 'ja2view' event on window.
function zoomed(){
  layoutCanvas();
  try { window.dispatchEvent(new CustomEvent('ja2view')); } catch(e){}
}

var SIDE_UI = 1.5;               // beside the side panel (a phone) bigger buttons would hide the map, and each other
var SHOP_W = 536, SHOP_H = 340;  // framebuffer px: the trader's part of the shop, at the top left (WebMenus.cc)

// On a touch device the strategic map keeps a margin on its right for the page's buttons (the guide's
// book, quick save, Left/Esc: guide.js, controls.js), CSS px: 48 for the widest, 8 on either side.
var RAIL_W = 64;
function rail(screen){ return screen === MAP_SCREEN && !!window.__ja2Controls && !!window.__ja2Controls.touch; }

var _fitBusy = false;
function layoutCanvas(){
  var c = document.getElementById('canvas');
  if (!c) return;
  // CRITICAL: put NO CSS size on the canvas until AFTER SDL has created its
  // window. Emscripten_CreateWindow probes the canvas CSS size and, if it already
  // has one (external_size) on a resizable window, sizes the backing store from
  // CSS instead of the requested resolution - a feedback loop that collapses the
  // framebuffer. Gating on the boot flag keeps external_size=false at creation, so
  // the backing store = the resolution we asked for.
  if (!window.__ja2Booted) return;
  sidePanel.tellEngine();
  engineFrame.hook();
  var fbW = c.width || 640, fbH = c.height || 480;  // framebuffer SDL set
  var vw = window.innerWidth, vh = window.innerHeight;
  if (!vw || !vh) return;                           // 0x0 (headless) → skip
  // The clip box at the window's size in px (see #wrap in the CSS): runs every 500 ms, so a size
  // the browser got wrong while the app was in the background is mended within half a second.
  var wrap = c.parentNode;
  if (wrap && wrap.id === 'wrap' && (wrap.style.width !== vw + 'px' || wrap.style.height !== vh + 'px')){
    wrap.style.width = vw + 'px'; wrap.style.height = vh + 'px';
  }
  var shop = window.__ja2Screen === SHOPKEEPER_SCREEN;
  var left, top, cssW, cssH, clip = 'none', side = sidePanel.sideScreen(window.__ja2Screen), ov = sidePanel.floating(window.__ja2Screen);
  if (ov){
    // Overlay: the battlefield (the frame above the bottom panel's rows) fills the window; the panel
    // lies below it in the frame and is shown in a strip over the battlefield's bottom edge.
    var ko = Math.min(vw / fbW, vh / (fbH - PANEL_ROWS));
    cssW = fbW * ko; cssH = fbH * ko;
    left = (vw - cssW) / 2; top = (vh - (fbH - PANEL_ROWS) * ko) / 2;
    clip = 'inset(0 0 ' + PANEL_ROWS * ko + 'px 0)';
  } else if (side){
    // Battlefield and the side panel's column right of it, as large as both fit; the canvas is
    // clipped at the top of the bottom panel.
    var k = Math.min(vw / (fbW + SIDE_COL_W), vh / (fbH - PANEL_ROWS));
    cssW = fbW * k; cssH = fbH * k;
    left = (vw - (fbW + SIDE_COL_W) * k) / 2; top = (vh - (fbH - PANEL_ROWS) * k) / 2;
    clip = 'inset(0 0 ' + PANEL_ROWS * k + 'px 0)';
    sidePanel.place(left + cssW, top, k, fbH);
  } else if (isFullFrame(window.__ja2Screen)){
    // Battle/shop: present whole framebuffer, fit-to-window (letter/pillarbox).
    var s = Math.min(vw / fbW, vh / fbH);
    cssW = fbW * s; cssH = fbH * s;
    left = (vw - cssW) / 2; top = (vh - cssH) / 2;
  } else {
    // Fixed UI: zoom the centered 640x480 sub-region to fill the window. With the page's buttons on the
    // right (rail), it leaves them a margin: moved to the left as far as needed, smaller only if that is
    // not enough.
    var uiX = (fbW - 640) / 2, uiY = (fbH - 480) / 2;
    var need = rail(window.__ja2Screen) ? RAIL_W : 0;
    var z = Math.min((vw - need) / 640, vh / 480);
    var offX = Math.min((vw - 640 * z) / 2, vw - need - 640 * z), offY = (vh - 480 * z) / 2;
    cssW = fbW * z; cssH = fbH * z;
    left = offX - uiX * z; top = offY - uiY * z;
  }
  // ui: CSS px per pixel of what one taps and reads there, the panel, our buttons and the engine's menus; the map
  // has its own (controlsSize, page/resolution.js). On other screens our buttons are as big as the game's.
  var field = window.__ja2Screen === GAME_SCREEN || shop, ui = field ? controlsSize.at(cssW / fbW) : cssW / fbW;
  if (side) ui = Math.min(ui, SIDE_UI);
  __ja2Pixels.fit(ui);                                 // page/pixels.js
  // The battlefield as shown at 1x, and the zoom on top of it.
  // With the side panel and the overlay it ends at the same row under both panels. Else which one is up
  // (120 or 140 px) is known only while it is copied (the zoom's strip); at 1x the taller one, as
  // controls.js always assumed.
  var view = null, strip = false;
  if (window.__ja2Screen === GAME_SCREEN){
    // Overlay: the whole battlefield; the panel's strip floats over its bottom (or top) edge.
    var sc = cssW / fbW, bfH = fbH - (ov || side ? PANEL_ROWS : zoom.z > 1 ? sidePanel.panelHeight() : 140);
    view = { left: left, top: top, width: cssW, height: bfH * sc, scale: sc, fbW: fbW, bfH: bfH };
  } else zoom.z = 1;
  zoom.view = view; window.__ja2View = view;
  clampZoom();
  if (view && zoom.z > 1){
    var S = view.scale * zoom.z;
    left = view.left - zoom.ox * S; top = view.top - zoom.oy * S; cssW = fbW * S; cssH = fbH * S;
    clip = 'inset(' + (zoom.oy * S) + 'px ' + (cssW - (zoom.ox + fbW / zoom.z) * S) + 'px ' +
           (cssH - (zoom.oy + view.bfH / zoom.z) * S) + 'px ' + (zoom.ox * S) + 'px)';
    strip = !side;
  }
  var tx = null, ty = 0;                              // the dock's arrow button: left edge, top
  var keepStrip = null;                               // where the strip is while it is up (view.keep)
  var dock = null;                                    // the dock, for controls.js (view.dock)
  if (ov && view){
    // The dock: the panel strip in the battlefield's bottom right corner, or its top right one
    // (sidePanel.dockTop, the arrow button). The page's buttons stack beside it (controls.js). The
    // engine's menus are shown above it (page/menus.js); with an engine that does not report them, the strip
    // steps aside while the Do/Run/X menu overlaps it. decisions/2026-12-29-dock-right-messages-lifted.md.
    var pk = Math.min(ui, view.width / 640), ph = sidePanel.panelHeight(), sw = 640 * pk, sl = view.left + view.width - sw;
    var dtop = sidePanel.dockTop();
    // At the top: flush with the edge, in combat below the engine's bar there (whose turn it is).
    var bar = window.__ja2GameState && window.__ja2GameState.battle ? TOP_BAR * view.scale : 0;
    var st = view.top + (dtop ? bar : view.height - ph * pk);
    var gs = window.__ja2GameState, m = gs && !gs.menus && gs.touchMenu;
    var menuCovered = !!m && left + (m.x + m.w) * cssW / fbW > sl && left + m.x * cssW / fbW < sl + sw &&
                      top + (m.y + m.h) * cssH / fbH > st && top + m.y * cssH / fbH < st + ph * pk;
    strip = true;
    // The arrow left of the strip; where the strip is as wide as the window, at the button bar's left end,
    // which leaves it room (dock.room, controls.js). At the top the guide's book is there too, above the
    // arrow or right of it (guide.js: --ja2-col from the window's right edge, --ja2-top).
    var K = __ja2Pixels.key, beside = sl >= K + 16, sb = st + ph * pk;    // K: the arrow and the book
    if (dtop){
      var root = document.documentElement.style;
      root.setProperty('--ja2-col', vw - (beside ? sl : 2 * K + 32) + 'px');
      root.setProperty('--ja2-top', (beside ? st : sb) + 8 + 'px');
    }
    tx = beside ? sl - K - 8 : 8; ty = beside ? (dtop ? sb - K : st) : dtop ? sb + 8 : st - K - 8;
    sidePanel.setStrip(!menuCovered);
    if (!menuCovered) sidePanel.placeStrip(sl, st, pk);
    keepStrip = { left: sl, top: st, width: sw, height: ph * pk };   // also while it steps aside
    dock = { top: dtop, strip: keepStrip, panelH: ph, room: beside ? 0 : dtop ? 2 * K + 40 : K + 16 };
  } else if (ov){
    // The shop: the trader's part in the top left corner, his customer's panel in the bottom right one, both as big
    // as the controls, or as fits.
    var tk = Math.min(ui, vw / 640, vh / (SHOP_H + PANEL_ROWS));
    sidePanel.setStrip(true);
    sidePanel.placeStrip(left + cssW - 640 * tk, vh - top - sidePanel.panelHeight() * tk, tk);
  } else {
    sidePanel.setStrip(strip);
    if (strip){
      keepStrip = { left: view.left + (fbW - 640) / 2 * view.scale, top: view.top + view.bfH * view.scale,
                    width: 640 * view.scale, height: sidePanel.panelHeight() * view.scale };
      sidePanel.placeStrip(keepStrip.left, keepStrip.top, view.scale);
    }
  }
  sidePanel.placeToggle(tx, ty);
  wrap.classList.toggle('docktop', !!dock && dock.top);
  wrap.classList.toggle('wide', !!dock && dock.top && dock.room > 0);
  // What the page's controls over the battlefield (controls.js: zoom slider, button bar) keep clear of,
  // in CSS px: the panel's strip and the dock's arrow (44 px to tap). decisions/2026-12-29-controls-
  // beside-the-panel.md.
  if (view){
    view.keep = [];
    view.dock = dock;
    if (keepStrip) view.keep.push(keepStrip);
    var slack = Math.max(0, (44 - __ja2Pixels.key) / 2);
    if (tx != null) view.keep.push({ left: tx - slack, top: ty - slack, width: __ja2Pixels.key + 2 * slack, height: __ja2Pixels.key + 2 * slack });
  }
  _fitBusy = true;
  c.style.setProperty('width',  cssW + 'px', 'important');
  c.style.setProperty('height', cssH + 'px', 'important');
  c.style.setProperty('left',   left + 'px', 'important');
  c.style.setProperty('top',    top  + 'px', 'important');
  c.style.setProperty('clip-path', clip, 'important');
  _fitBusy = false;
  if (!side) sidePanel.place();
  // The menus: the shop beside the page's buttons at the right edge, and above the panel or left of its column.
  var k1 = cssW / fbW, shopW = (side ? left + cssW : vw - __ja2Pixels.key - 16) - Math.max(0, left);
  var shopH = ov ? vh - PANEL_ROWS * (tk || 0) : (fbH - PANEL_ROWS) * k1;
  engineMenus.layout(field ? { left: left, top: top, k: k1, size: ui, shopK: Math.min(ui, shopW / SHOP_W, shopH / SHOP_H) } : null);
  // The battlefield or what to keep clear changed (a resize, the × hid the strip, the other panel came up):
  // a 'ja2view' event, as after a zoom, so controls.js and the guide's marks follow.
  var vkey = view ? JSON.stringify([view.left, view.top, view.width, view.height, view.keep]) : '';
  if (vkey !== _viewKey){
    _viewKey = vkey;
    try { window.dispatchEvent(new CustomEvent('ja2view')); } catch(e){}
  }
}
var _viewKey = '';
// onGameReady still calls fitCanvas() - keep the name as an alias.
function fitCanvas(){ layoutCanvas(); }
window.addEventListener('resize', layoutCanvas);
(function watchCanvas(){
  var c = document.getElementById('canvas');
  if (!c) return;
  // SDL resets the framebuffer/style when it creates the window; re-layout then.
  try { new MutationObserver(function(){ if (!_fitBusy) layoutCanvas(); })
        .observe(c, { attributes:true, attributeFilter:['style','width','height'] }); } catch(e){}
})();
setInterval(layoutCanvas, 500);
// The engine (ja2_pump_frame) calls this on every screen change. Overlay/transition
// screens (message box, fade) keep the current presentation mode so a dialog over
// the battle screen doesn't suddenly zoom the whole view.
function presentation(screen){ return (screen === SHOPKEEPER_SCREEN ? 'shop ' : '') + kind(screen); }
function kind(screen){ return sidePanel.sideScreen(screen) ? 'side' : sidePanel.floating(screen) ? 'over' : isFullFrame(screen) ? 'full' : rail(screen) ? 'rail' : 'ui'; }
// The overlay's strip steps aside while the engine's touch menu is up, if they overlap, and at the top it
// makes room for the engine's bar in combat (layoutCanvas).
var TOP_BAR = 20;                // framebuffer px: Interface.cc, CreateTopMessage
var _overState = '';
window.addEventListener('ja2state', function(e){
  var s = !!(e.detail && e.detail.touchMenu) + ',' + !!(e.detail && e.detail.battle);
  if (s !== _overState){ _overState = s; if (sidePanel.floating(window.__ja2Screen)) layoutCanvas(); }
});
window.__ja2SetScreen = function(screen){
  if (screen === FADE_SCREEN || screen === MSG_BOX_SCREEN) return;  // keep mode
  var was = presentation(window.__ja2Screen);
  window.__ja2Screen = screen;
  if (presentation(screen) !== was || (screen !== GAME_SCREEN && zoom.z > 1)) layoutCanvas();  // mode change, or the zoom ends
  if (window.__ja2Controls) window.__ja2Controls.update();
  saveTransfer.update();
  scaleSetting.update();
  if (window.__ja2Guide) window.__ja2Guide.update();
};

// The game state the engine reports on every change (engine/patches, WebState.cc): screen, sector and
// level, battle and turn, the touch menu's rect, the laptop page, our mercs with their place on the
// screen. In window.__ja2GameState, and as a 'ja2state' event on window. Null until the first frame,
// and with an engine from before patch 0003 (?engine=…), which reports nothing.
window.__ja2GameState = null;
window.__ja2State = function(json){
  try { window.__ja2GameState = JSON.parse(json); } catch(e){ return; }
  try { window.dispatchEvent(new CustomEvent('ja2state', { detail: window.__ja2GameState })); } catch(e){}
};

// Short notice at the top of the screen; kind 'err' is red-edged and stays longer.
var _toastTimer = 0;
window.__ja2Toast = function(msg, kind){
  var el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.toggle('err', kind === 'err');
  el.classList.add('show');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(function(){ el.classList.remove('show'); }, kind === 'err' ? 6000 : 2200);
};

