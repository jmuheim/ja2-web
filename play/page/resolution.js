
// Starting internal resolution, written into ja2.json's `res` at boot (JA2 can't
// change resolution at runtime). layoutCanvas() then presents per-screen.
//
// DEFAULT = the browser window size: the tactical/battle screen renders at full
// resolution (native, more battlefield visible), while layoutCanvas() zooms the
// fixed 640x480 art screens (menu, laptop, A.I.M., map…) back up to fill so they
// look exactly as before.
//
// On wide screens the default makes room for the side panel instead (sideRes).
//
//   ?res=classic  old behavior: 640x480 everywhere, upscaled to fill.
//   ?res=WxH      pin a specific internal resolution.
//   ?res=window   force browser-window size, never the side panel.
var DEFAULT_RES = '640x480';
// Cap the internal resolution so an oversized window doesn't make JA2's per-frame
// software surface blits expensive. Adjustable.
var MAX_RES_W = 2560, MAX_RES_H = 1440;
// What a player starts with who has chosen nothing on the options screen (user, 2026-12-31): the map a little bigger
// than its pixels, what one taps and reads bigger still.
var MAP_SCALE = 1.25, CONTROLS_SIZE = 1.5;
// ?scale=1.5 renders at window/1.5 and lets the engine upscale: the map gets bigger, with less of it in view.
// Remembered (a home-screen web app starts without the query).
function uiScale(){
  var m = location.search.match(/[?&]scale=(\d+(?:\.\d+)?)/), s;
  if (m){ s = +m[1]; try { localStorage.setItem('ja2_scale', String(s)); } catch(e){} }
  else { try { s = +localStorage.getItem('ja2_scale'); } catch(e){} }
  return Math.max(1, s || MAP_SCALE);
}
// The size of what one taps and reads on the battlefield, apart from the map's: the panel, our buttons, the engine's
// menus (page/menus.js). CSS px per pixel of the game, 1 to 2, remembered. ?controls=1.5 sets it too. Unlike the
// scale it holds at once, the page shows all of these itself.
// decisions/2026-12-31-controls-size-apart-from-the-map.md.
var controlsSize = (function(){
  var m = location.search.match(/[?&]controls=(\d+(?:\.\d+)?)/), size = CONTROLS_SIZE;
  function set(f){
    size = Math.max(1, Math.min(2, f));
    try { localStorage.setItem('ja2_controls', String(size)); } catch(e){}
  }
  if (m) set(+m[1]);
  else try { size = +localStorage.getItem('ja2_controls') || CONTROLS_SIZE; } catch(e){}
  return {
    get: function(){ return size; },
    set: set,
    // Where a pixel of the map takes k CSS px. 1x is the game's own size, on a phone that is less than 1 CSS px.
    at: function(k){ return size > 1 ? size : Math.min(1, k); }
  };
})();
function windowRes(){
  var vw = window.innerWidth, vh = window.innerHeight;
  if (!vw || !vh) return DEFAULT_RES;                        // 0x0 (headless) → safe default
  // Never below 640x480: shrink the factor instead, so the aspect ratio still matches the window.
  var s = Math.min(uiScale(), vw / 640, vh / 480);
  if (s > 1){ vw = Math.round(vw / s); vh = Math.round(vh / s); }
  vw = Math.max(640, Math.min(MAX_RES_W, vw));
  vh = Math.max(480, Math.min(MAX_RES_H, vh));
  return (vw - vw % 2) + 'x' + (vh - vh % 2);
}
// The resolution for the side panel (sidePanel), or null where it doesn't pay. Battlefield and panel
// share one zoom k: the battlefield fills the height above the panel, the column takes SIDE_COL_W
// beside it and needs SIDE_COL_H of that height, and the engine needs 640 px across. So it suits wide
// screens, like a phone in landscape. Taken when battlefield and panel come out at least as large as
// with windowRes(), and either larger or with more battlefield in view. ?side=1 forces it, ?side=0
// turns it off (neither is remembered).
function sideRes(){
  var m = location.search.match(/[?&]side=([01])(?:&|$)/), force = m ? m[1] : '';
  var vw = window.innerWidth, vh = window.innerHeight;
  if (force === '0' || !vw || !vh) return null;
  var s = uiScale(), f = Math.min(s, vw / 640, vh / 480);             // as windowRes() does it
  var ww = Math.max(640, Math.min(MAX_RES_W, f > 1 ? vw / f : vw)), hw = Math.max(480, Math.min(MAX_RES_H, f > 1 ? vh / f : vh));
  var kw = Math.min(vw / ww, vh / hw);                                // zoom with windowRes()
  var k = Math.min(s, vw / (640 + SIDE_COL_W), vh / SIDE_COL_H);       // zoom with the side panel
  var w = Math.max(640, Math.min(MAX_RES_W, Math.floor(vw / k) - SIDE_COL_W));
  var h = Math.max(SIDE_COL_H + PANEL_ROWS, Math.min(MAX_RES_H, Math.floor(vh / k) + PANEL_ROWS));
  w -= w % 2; h -= h % 2;
  var better = k >= kw * 0.99 && (k > kw * 1.01 || w * (h - PANEL_ROWS) > ww * (hw - PANEL_ROWS));
  return better || force === '1' ? w + 'x' + h : null;
}
// The resolution for the overlay: the battlefield (the frame above the bottom panel's PANEL_ROWS) fills
// the window, the panel lies below it, off screen, and the page draws it over the battlefield's edge
// (sidePanel, decisions/2026-12-20-panel-over-the-map.md). Like windowRes(), ?scale makes everything
// bigger; the engine needs 640 across and 480 down in all, so 340 for the battlefield. ?overlay=0 turns
// it off (not remembered).
function overlayRes(){
  var vw = window.innerWidth, vh = window.innerHeight;
  if (!vw || !vh || /[?&]overlay=0(?:&|$)/.test(location.search)) return null;
  var k = Math.min(uiScale(), vw / 640, vh / (480 - PANEL_ROWS));
  var w = Math.max(640, Math.min(MAX_RES_W, Math.floor(vw / k)));
  var h = Math.max(480, Math.min(MAX_RES_H, Math.floor(vh / k) + PANEL_ROWS));
  return (w - w % 2) + 'x' + (h - h % 2);
}
function computeStartResolution(){
  var m = (location.search.match(/[?&]res=(\d+)x(\d+)/i));
  if (m) return Math.max(640, +m[1]) + 'x' + Math.max(480, +m[2]);
  if (/[?&]res=classic\b/.test(location.search)) return DEFAULT_RES;  // old 640x480 everywhere
  if (/[?&]res=window\b/.test(location.search)) return windowRes();
  var side = sideRes();
  if (side){ sidePanel.enable(); return side; }
  var over = overlayRes();
  if (over){ sidePanel.setOverlay(true); return over; }
  return windowRes();                                                 // browser size, the panel below the battlefield
}

// Pre-create the Web Audio context BEFORE SDL opens audio. SDL2's emscripten
// backend reuses Module.SDL2.audioContext if it already exists (else it calls a
// bare `new AudioContext()`, which on some devices yields a low-latency
// "interactive" context bound to a degraded mono / low-sample-rate device path -
// audio comes out garbled and blaring). Requesting a 48 kHz 'playback' context
// (what media players use) routes game audio through the browser's normal
// high-quality resampler regardless of the hardware device rate. SoundMan reads
// back this context's sample rate, so decoders target it correctly.
// A mono (1-channel) output device - e.g. a Bluetooth headset in hands-free/HFP
// mode - leaves the AudioContext destination in an INVALID state: channelCount=2
// (default stereo) with channelCountMode 'explicit' but maxChannelCount=1. The
// engine's stereo output is then forced through a 1-channel device, which comes
// out garbled/clipped. Clamp the destination to the device's real channel count
// so the 2→1 downmix is well-defined and clean. No-op on a normal stereo device.
function clampDestChannels(ctx){
  try {
    var d = ctx && ctx.destination;
    if (d && d.maxChannelCount >= 1 && d.channelCount > d.maxChannelCount) {
      d.channelCount = d.maxChannelCount;
    }
  } catch(e){}
}
// Music from other apps plays along with the game (Safari 17+). The price: silent mode mutes the game. The type
// that plays in silent mode, 'playback', stops that music, and iOS has none that does both.
// decisions/2026-12-30-music-from-other-apps.md.
function mixWithOtherApps(){
  if (!navigator.audioSession) return;
  try { navigator.audioSession.type = 'ambient'; } catch(e){}
  flight.add('audio', 'session ' + navigator.audioSession.type);
}
function presetAudioContext(){
  mixWithOtherApps();                                   // before the context: its first sound would stop the music
  try {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    var ctx;
    try { ctx = new AC({ latencyHint: 'playback', sampleRate: 48000 }); }
    catch(e){ ctx = new AC({ latencyHint: 'playback' }); }   // some devices reject a forced rate
    clampDestChannels(ctx);
    Module.SDL2 = Module.SDL2 || {};
    Module.SDL2.audioContext = ctx;
    console.log('ja2 audio ctx:', ctx.sampleRate, 'Hz, maxCh',
                ctx.destination && ctx.destination.maxChannelCount);
  } catch(e){ console.warn('audio ctx preset failed:', e); }
}

