// The engine's menus and boxes on the battlefield (the movement menu, Do/Aim/Mode, doors, picking up, a conversation,
// messages, the shop ...) in the size of the panel and our buttons, not of the battlefield: the player can keep the
// map fine and everything one taps or reads big (options screen, "Controls"). The engine draws them small in its frame
// and says where they are (menus in the game state, WebMenus.cc); each of their boxes is copied into a canvas of the
// page's own, enlarged around the middle of the menu's first box (the shot's beside its target), kept in the window,
// and above the panel and our buttons, which used to hide a menu under them. The enlarged copy covers the small one.
// Touches on it go back to the engine (page/frame-copy.js).
// decisions/2026-12-31-controls-size-apart-from-the-map.md.
var engineMenus = (function(){
  var WAIT_MS = 60;              // a menu the engine reports is in its next frame; without one, the last frame has it
  var root = null, plate = null, pool = [];    // pool: [{el, ctx, img, r, wait, cancel}], the first `used` of them are shown
  var used = 0, geo = null, timer = 0;

  function list(){
    var st = window.__ja2GameState, s = window.__ja2Screen;
    return window.__ja2Booted && geo && st && st.menus && (s === GAME_SCREEN || s === SHOPKEEPER_SCREEN) ? st.menus : [];
  }
  function union(boxes){
    var l = Infinity, t = Infinity, r = 0, b = 0;
    boxes.forEach(function(q){ l = Math.min(l, q[0]); t = Math.min(t, q[1]); r = Math.max(r, q[0] + q[2]); b = Math.max(b, q[1] + q[3]); });
    return { x:l, y:t, w:r - l, h:b - t };
  }
  function clamp(v, lo, hi){ return Math.max(lo, Math.min(hi, v)); }
  // Do/Aim/Mode stand beside their target, which the enlarged buttons must not cover: they keep the engine's distance
  // to it (gap, in frame px of scale k), on its right, or on its left where the window ends.
  function beside(x, gap, k, w, vw){
    gap = Math.max(0, gap) * k;
    return x + gap + w <= vw ? x + gap : x - gap - w;
  }
  // Client point on a copy → the same spot on the game's canvas.
  function toCanvas(p){
    return function(cx, cy){
      var r = p.el.getBoundingClientRect(), c = Module.canvas, cr = c.getBoundingClientRect();
      if (!r.width || !r.height || !cr.width) return null;
      var u = (cx - r.left) / r.width, v = (cy - r.top) / r.height;
      if (u < 0 || u >= 1 || v < 0 || v >= 1) return null;
      return { x: cr.left + (p.r[0] + u * p.r[2]) * cr.width / c.width, y: cr.top + (p.r[1] + v * p.r[3]) * cr.height / c.height };
    };
  }
  function piece(i){
    if (pool[i]) return pool[i];
    var p = pool[i] = { el:document.createElement('canvas'), ctx:null, img:null, r:null, wait:false, cancel:null };
    p.el.hidden = true;
    p.ctx = p.el.getContext('2d');
    p.cancel = handOver(p.el, toCanvas(p));
    root.appendChild(p.el);
    return p;
  }
  // The boxes of the menu in place i of the pool and on, at (left, top) client px, k client px per frame px.
  function show(boxes, u, left, top, k){
    boxes.forEach(function(r){
      var p = piece(used++), s = p.el.style;
      if (!p.r || p.r.join() !== r.join()){
        p.r = r.slice();
        if (p.el.width !== r[2] || p.el.height !== r[3] || !p.img){
          p.el.width = r[2]; p.el.height = r[3];
          p.img = p.ctx.createImageData(r[2], r[3]);
        }
        p.el.hidden = true;                              // until the engine has drawn it
      }
      s.left = left + (r[0] - u.x) * k + 'px'; s.top = top + (r[1] - u.y) * k + 'px';
      s.width = r[2] * k + 'px'; s.height = r[3] * k + 'px';
      s.cursor = Module.canvas.style.cursor;             // the engine draws its own
    });
  }
  // Boxes of different heights leave a gap in their enlarged group, and the engine's small ones can show there: a
  // dark plate behind the group then (a speech, whose portrait is shorter than its text). base: the frame's corner
  // on the screen and its scale. Returns the plate's place, or null where the copies cover everything.
  function gap(boxes, u, left, top, k, base){
    function covered(x, y){
      return boxes.some(function(r){
        var l = left + (r[0] - u.x) * k, t = top + (r[1] - u.y) * k;
        return x >= l - 1 && x <= l + r[2] * k + 1 && y >= t - 1 && y <= t + r[3] * k + 1;
      });
    }
    var N = 8, open = boxes.length > 1 && boxes.some(function(r){
      for (var i = 0; i <= N; i++) for (var j = 0; j <= N; j++)
        if (!covered(base.x + (r[0] + r[2] * i / N) * base.k, base.y + (r[1] + r[3] * j / N) * base.k)) return true;
      return false;
    });
    return open ? { left:left, top:top, width:u.w * k, height:u.h * k } : null;
  }
  function paint(px, w, h){
    for (var i = 0; i < used; i++){
      var p = pool[i], r = p.r;
      if (r[0] + r[2] > w || r[1] + r[3] > h) continue;  // the frame changed its size
      engineFrame.copy(px, w, r[0], r[1], p.img);
      p.ctx.putImageData(p.img, 0, 0);
      p.el.hidden = false;
    }
  }
  function place(){
    var menus = list(), i;
    if (!menus.length && !used) return;
    if (!root){
      root = document.createElement('div');
      root.id = 'ja2-menus';
      plate = root.appendChild(document.createElement('div'));
      plate.hidden = true;
      document.body.appendChild(root);
      engineFrame.add(paint);
    }
    var vw = window.innerWidth, vh = window.innerHeight, was = used, base = { x:geo.left, y:geo.top, k:geo.k }, inShop = null, behind = null;
    used = 0;
    menus.forEach(function(m){
      var u = union(m.r), f = m.r[0], k, left, top;
      if (m.k === 'shop'){
        // In the corner where the engine has it, as big as the panel leaves room for (page/layout.js). What the
        // engine draws within it is in this copy already; what reaches beyond it stays beside it.
        k = Math.max(base.k, geo.shopK); left = Math.max(0, geo.left); top = Math.max(0, geo.top);
        base = { x:left, y:top, k:k }; inShop = u;
      } else {
        if (inShop && u.x + u.w <= inShop.w && u.y + u.h <= inShop.h) return;
        k = Math.min(Math.max(base.k, geo.size), vw / u.w, vh / u.h);
        // Around the middle of its first box, which so keeps its place when another one opens beside it.
        left = base.x + (f[0] + f[2] / 2) * base.k - (f[0] + f[2] / 2 - u.x) * k;
        if (m.at) left = beside(base.x + m.at[0] * base.k, m.at[0] < u.x ? u.x - m.at[0] : m.at[0] - u.x - u.w, base.k, u.w * k, vw);
        left = clamp(left, 0, vw - u.w * k);
        top = clamp(base.y + (f[1] + f[3] / 2) * base.k - (f[1] + f[3] / 2 - u.y) * k, 0, vh - u.h * k);
        behind = gap(m.r, u, left, top, k, base) || behind;
      }
      show(m.r, u, left, top, k);
    });
    plate.hidden = !behind;
    if (behind) for (i in behind) plate.style[i] = behind[i] + 'px';
    for (i = used; i < was; i++){ pool[i].el.hidden = true; pool[i].r = null; pool[i].cancel(); }
    clearTimeout(timer);
    if (used) timer = setTimeout(function(){
      var f = engineFrame.last();
      if (f && pool.some(function(p, j){ return j < used && p.el.hidden; })) paint(f.px, f.w, f.h);
    }, WAIT_MS);
  }
  window.addEventListener('ja2state', place);
  return {
    // From layoutCanvas: the frame's corner on the screen (left, top) and its scale k, both with the zoom; size: CSS
    // px per pixel for the menus; shopK: the same for the shop. Null off the battlefield and the shop.
    layout: function(g){ geo = g; place(); }
  };
})();
