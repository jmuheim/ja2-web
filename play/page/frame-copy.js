// Pieces of the engine's frame in canvases of the page's own: the bottom panel (page/side-panel.js) and the menus
// on the battlefield (page/menus.js) are shown elsewhere and in another size than the engine draws them. Here is
// what both need: the frame as the engine uploads it, and touches and clicks on such a canvas, which the engine gets
// at the same spot of the piece in its own frame.

// The engine uploads each frame it draws in one texSubImage2D call (the whole frame, BGRA, straight from the wasm
// heap), so nothing is read back from the GPU. add(fn): fn(px, w, h) for every frame from now on.
// last(): the latest one, still in the heap: {px, w, h}, or null.
var engineFrame = (function(){
  var hooked = false, painters = [], latest = null;
  function hook(){
    var gl = window.Module && Module.ctx;
    if (hooked || !gl) return;
    hooked = true;
    var orig = gl.texSubImage2D;
    gl.texSubImage2D = function(target, level, x, y, w, h, format, type, px){
      var r = orig.apply(this, arguments), c = Module.canvas;
      if (px && px.buffer && !x && !y && w === c.width && h === c.height){
        latest = { px:px, w:w, h:h };
        painters = painters.filter(function(fn){
          try { fn(px, w, h); return true; }
          catch(e){ console.error('[frame copy] stopped', e); return false; }
        });
      }
      return r;
    };
  }
  return {
    hook: hook,
    add: function(fn){ painters.push(fn); },
    last: function(){ return latest; },
    // The piece at (x, y) of the frame, as large as img, into that ImageData: BGRA → RGBA.
    copy: function(px, w, x, y, img){
      var src = new Uint32Array(px.buffer, px.byteOffset, px.byteLength >> 2), dst = new Uint32Array(img.data.buffer);
      for (var row = 0, i = 0; row < img.height; row++){
        for (var s = (y + row) * w + x, end = s + img.width; s < end; s++, i++){
          var v = src[s];
          dst[i] = (v & 0xff00ff00) | ((v >>> 16) & 0xff) | ((v & 0xff) << 16);
        }
      }
    }
  };
})();

// Touches and clicks on el go to the game's canvas instead. toCanvas(x, y): the client point on el → the client point
// on the canvas where the engine has that spot, or null where there is none. Returns cancel(): lets go of the fingers.
var handOver = (function(){
  // A release reaches the canvas at least this long after its press: the engine looks at the button once a frame, and
  // a quicker tap could come and go in between.
  var UP_MS = 50, downAt = 0, nextId = 1;
  function dispatch(ev, down, up){
    var wait = up ? downAt + UP_MS - performance.now() : 0;
    if (down) downAt = performance.now();
    if (wait > 0) setTimeout(function(){ Module.canvas.dispatchEvent(ev); }, wait);
    else Module.canvas.dispatchEvent(ev);
  }
  // Replayed touches are plain objects: Emscripten's handler only reads these fields, controls.js also panel.
  // Their own ids, so they never mix with fingers on the battlefield.
  function finger(id, p){
    return { panel:true, identifier:id, clientX:p.x, clientY:p.y, screenX:p.x, screenY:p.y, pageX:p.x + scrollX, pageY:p.y + scrollY };
  }
  return function(el, toCanvas){
    var touches = new Map(), lastMouse = null;          // finger on el → the touch replayed on the canvas
    function touchEvent(type, changed){
      var all = Array.from(touches.values()), ev = new Event(type, { bubbles:true, cancelable:true });
      Object.defineProperties(ev, { touches:{ value:all }, targetTouches:{ value:all }, changedTouches:{ value:changed } });
      return ev;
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
    // Mouse (desktop): the same, button for button. SDL takes mouseup on the whole document, so el's own events
    // stop here.
    function onMouse(e){
      e.stopPropagation();
      var p = toCanvas(e.clientX, e.clientY) || (e.type === 'mouseup' ? lastMouse : null);
      if (!p) return;
      lastMouse = p;
      dispatch(new MouseEvent(e.type, { bubbles:true, cancelable:true, view:window,
        clientX:p.x, clientY:p.y, screenX:p.x, screenY:p.y, button:e.button, buttons:e.buttons }),
        e.type === 'mousedown', e.type === 'mouseup');
    }
    ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function(type){
      el.addEventListener(type, onTouch, { passive:false });
    });
    ['mousedown', 'mousemove', 'mouseup'].forEach(function(type){ el.addEventListener(type, onMouse); });
    el.addEventListener('contextmenu', function(e){ e.preventDefault(); });
    return function(){
      if (!touches.size) return;
      var held = Array.from(touches.values());
      touches.clear();
      Module.canvas.dispatchEvent(touchEvent('touchcancel', held));
    };
  };
})();
