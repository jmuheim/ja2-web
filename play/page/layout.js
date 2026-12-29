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
  var fbW = c.width || 640, fbH = c.height || 480;  // framebuffer SDL set
  var vw = window.innerWidth, vh = window.innerHeight;
  if (!vw || !vh) return;                           // 0x0 (headless) → skip
  // The clip box at the window's size in px (see #wrap in the CSS): runs every 500 ms, so a size
  // the browser got wrong while the app was in the background is mended within half a second.
  var wrap = c.parentNode;
  if (wrap && wrap.id === 'wrap' && (wrap.style.width !== vw + 'px' || wrap.style.height !== vh + 'px')){
    wrap.style.width = vw + 'px'; wrap.style.height = vh + 'px';
  }
  var left, top, cssW, cssH, clip = 'none', side = sidePanel.sideScreen(window.__ja2Screen), ov = sidePanel.floating(window.__ja2Screen);
  if (ov){
    // Overlay: the battlefield (the frame above the bottom panel's 120 rows) fills the window; the panel
    // lies below it in the frame and is shown in a strip over the battlefield's bottom edge.
    var ko = Math.min(vw / fbW, vh / (fbH - 120));
    cssW = fbW * ko; cssH = fbH * ko;
    left = (vw - cssW) / 2; top = (vh - (fbH - 120) * ko) / 2;
    clip = 'inset(0 0 ' + sidePanel.panelHeight() * ko + 'px 0)';
  } else if (side){
    // Battlefield and the side panel's column right of it, as large as both fit; the canvas is
    // clipped at the top of the bottom panel.
    var k = Math.min(vw / (fbW + SIDE_COL_W), vh / (fbH - 120));
    cssW = fbW * k; cssH = fbH * k;
    left = (vw - (fbW + SIDE_COL_W) * k) / 2; top = (vh - (fbH - 120) * k) / 2;
    clip = 'inset(0 0 ' + sidePanel.panelHeight() * k + 'px 0)';
    sidePanel.place(left + cssW, top, k, fbH);
  } else if (isFullFrame(window.__ja2Screen)){
    // Battle/shop: present whole framebuffer, fit-to-window (letter/pillarbox).
    var s = Math.min(vw / fbW, vh / fbH);
    cssW = fbW * s; cssH = fbH * s;
    left = (vw - cssW) / 2; top = (vh - cssH) / 2;
  } else {
    // Fixed UI: zoom the centered 640x480 sub-region to fill the window.
    var uiX = (fbW - 640) / 2, uiY = (fbH - 480) / 2;
    var z = Math.min(vw / 640, vh / 480);
    var offX = (vw - 640 * z) / 2, offY = (vh - 480 * z) / 2;
    cssW = fbW * z; cssH = fbH * z;
    left = offX - uiX * z; top = offY - uiY * z;
  }
  // The battlefield as shown at 1x, and the zoom on top of it.
  // Which panel is up (120 or 140 px) is known only while it is copied (side panel, strip); else the
  // taller one, as controls.js always assumed.
  var view = null, strip = false;
  if (window.__ja2Screen === GAME_SCREEN){
    // Overlay: the whole battlefield while the panel covers its bottom edge; without it, as far as the
    // canvas is cut.
    var sc = cssW / fbW, bfH = fbH - (ov ? (sidePanel.visible() ? 120 : sidePanel.panelHeight())
                                         : side || zoom.z > 1 ? sidePanel.panelHeight() : 140);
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
  var tx = null, ty = 0;                              // the overlay's ×: left edge, top
  var keepStrip = null;                               // where the strip is while it is up (view.keep)
  if (ov && view){
    // The strip over the battlefield's bottom edge, right edge level with the panel's. The engine's
    // Do/Run/X menu is drawn in the canvas, under the strip: while it overlaps the strip, the strip steps
    // aside.
    var ph = sidePanel.panelHeight(), sl = view.left + (fbW - 640) / 2 * view.scale, sw = 640 * view.scale;
    var st = view.top + (view.bfH - ph) * view.scale, m = window.__ja2GameState && window.__ja2GameState.touchMenu;
    var menuCovered = !!m && left + (m.x + m.w) * cssW / fbW > sl && left + m.x * cssW / fbW < sl + sw &&
                      top + (m.y + m.h) * cssH / fbH > st;
    strip = sidePanel.visible();
    tx = sl + sw - 30; ty = strip ? st - 28 : vh - 36;
    sidePanel.setStrip(strip && !menuCovered);
    if (strip && !menuCovered) sidePanel.placeStrip(sl, st, view.scale);
    if (strip) keepStrip = { left: sl, top: st, width: sw, height: ph * view.scale };   // also while it steps aside
  } else {
    sidePanel.setStrip(strip);
    if (strip){
      keepStrip = { left: view.left + (fbW - 640) / 2 * view.scale, top: view.top + view.bfH * view.scale,
                    width: 640 * view.scale, height: sidePanel.panelHeight() * view.scale };
      sidePanel.placeStrip(keepStrip.left, keepStrip.top, view.scale);
    }
  }
  sidePanel.placeToggle(tx, ty);
  // What the page's controls over the battlefield (controls.js: zoom slider, stance buttons) keep clear of,
  // in CSS px: the panel's strip and the overlay's × (30 px, 44 px to tap). decisions/2026-12-29-controls-
  // beside-the-panel.md.
  if (view){
    view.keep = [];
    if (keepStrip) view.keep.push(keepStrip);
    if (tx != null) view.keep.push({ left: tx - 7, top: ty - 7, width: 44, height: 44 });
  }
  _fitBusy = true;
  c.style.setProperty('width',  cssW + 'px', 'important');
  c.style.setProperty('height', cssH + 'px', 'important');
  c.style.setProperty('left',   left + 'px', 'important');
  c.style.setProperty('top',    top  + 'px', 'important');
  c.style.setProperty('clip-path', clip, 'important');
  _fitBusy = false;
  if (!side) sidePanel.place();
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
function presentation(screen){ return sidePanel.sideScreen(screen) ? 'side' : sidePanel.floating(screen) ? 'over' : isFullFrame(screen) ? 'full' : 'ui'; }
// The overlay's strip steps aside while the engine's touch menu is up, if they overlap (layoutCanvas).
var _menuUp = false;
window.addEventListener('ja2state', function(e){
  var up = !!(e.detail && e.detail.touchMenu);
  if (up !== _menuUp){ _menuUp = up; if (sidePanel.floating(window.__ja2Screen)) layoutCanvas(); }
});
// While the player keeps the overlay's panel hidden, it peeks out whenever a merc gets selected and goes
// again with the next tap on the battlefield that does not select a merc (decisions/2026-12-20-panel-
// over-the-map.md). The selection is the engine's (game state, mercs[].sel). _sel: the ids selected, ''
// for none, null while unknown (off the tactical screen, before the first state).
var _sel = null, _tap = null, _tapSeen = new WeakSet();
function selection(){
  var st = window.__ja2GameState;
  return st && st.mercs ? st.mercs.filter(function(m){ return m.sel; }).map(function(m){ return m.id; }).join() : null;
}
window.addEventListener('ja2state', function(){
  if (!sidePanel.floating(window.__ja2Screen)){
    _sel = null; _tap = null;
    if (sidePanel.peeking()){ sidePanel.setPeek(false); }
    return;
  }
  var k = selection();
  if (_sel !== null && k && k !== _sel && !sidePanel.visible()){ sidePanel.setPeek(true); layoutCanvas(); }
  if (k !== null) _sel = k;
});
// A finger or the mouse on the battlefield while the panel peeks: a tap, a drag, anything of one finger.
// Once it ends, and the engine has had time to act, the panel goes unless the selection changed to
// another merc. Two fingers (zoom, scroll) leave it alone. controls.js replays the touches it holds back,
// so each event is looked at once (_tapSeen); its replayed mouse events are not trusted.
(function peekSelection(){
  var SETTLE_MS = 600;
  function down(multi){
    if (_tap) { if (multi) _tap.multi = true; return; }
    if (sidePanel.floating(window.__ja2Screen) && sidePanel.peeking()) _tap = { before: selection(), multi: false };
  }
  function up(){
    var t = _tap; _tap = null;
    if (!t || t.multi) return;
    setTimeout(function(){
      var now = selection();
      if (sidePanel.peeking() && (!now || now === t.before)){ sidePanel.setPeek(false); layoutCanvas(); }
    }, SETTLE_MS);
  }
  function touch(e){
    if (_tapSeen.has(e)) return;
    _tapSeen.add(e);
    if (e.type === 'touchstart'){ if (e.target === document.getElementById('canvas')) down(e.touches.length > 1); else if (_tap && e.touches.length > 1) _tap.multi = true; }
    else if (_tap && e.touches.length === 0) up();
    else if (_tap && e.touches.length > 1) _tap.multi = true;
  }
  ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function(type){ window.addEventListener(type, touch, true); });
  window.addEventListener('mousedown', function(e){
    if (e.isTrusted && e.button === 0 && e.target === document.getElementById('canvas')) down(false);
  }, true);
  window.addEventListener('mouseup', function(e){ if (e.isTrusted && e.button === 0 && _tap) up(); }, true);
})();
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

