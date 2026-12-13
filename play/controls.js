// SPDX-License-Identifier: GPL-3.0-or-later
// Part of ja2-web. Touch controls layered over the canvas - the engine is untouched.
//
// Module contract (index.html loads this with controlsHost, and with ?dev swaps it while the game
// keeps running): run once, set window.__ja2Controls = { update, destroy }.
//  • update()  - called on every screen change and once the game is ready.
//  • destroy() - remove every element, style, listener and timer this file added, and release any
//                mouse button or key still held, so the next version starts from a clean page.
// From the host page: window.__ja2Screen (current ScreenID), window.__ja2Booted, window.__ja2Toast(msg).
(function(){
  'use strict';
  var GAME_SCREEN = 5;                     // ScreenIDs.h
  var PANEL_H = 140;                       // framebuffer px: INV_INTERFACE_HEIGHT, the taller bottom panel
  var STEP_MS = 60;                        // ≥ 1 engine frame per mouse button state (it polls once a frame)
  var touch = navigator.maxTouchPoints > 0;
  var canvas = document.getElementById('canvas');
  var cleanups = [], timers = new Set(), dead = false;

  function on(target, type, fn, opts){
    target.addEventListener(type, fn, opts);
    cleanups.push(function(){ target.removeEventListener(type, fn, opts); });
  }
  function later(fn, ms){
    var id = setTimeout(function(){ timers.delete(id); if (!dead) fn(); }, ms);
    timers.add(id);
    return id;
  }
  function cancel(id){ clearTimeout(id); timers.delete(id); }
  function add(el, parent){
    (parent || document.body).appendChild(el);
    cleanups.push(function(){ el.remove(); });
    return el;
  }
  function inBattle(){ return touch && !!canvas && window.__ja2Booted && window.__ja2Screen === GAME_SCREEN; }

  // The battlefield: the canvas minus the bottom panel, in CSS px.
  function battlefield(){
    var r = canvas.getBoundingClientRect();
    var h = r.height * (canvas.height - PANEL_H) / canvas.height;
    return { left:r.left, top:r.top, width:r.width, height:h, cx:r.left + r.width / 2, cy:r.top + h / 2 };
  }
  // Synthetic input on the canvas: SDL's emscripten handlers take it like a real mouse/keyboard, and
  // the engine then runs its mouse code path (gfIsUsingTouch off until the next real touch).
  function mouseAt(type, buttons, x, y, button){
    canvas.dispatchEvent(new MouseEvent(type, { bubbles:true, cancelable:true, view:window,
      clientX:x, clientY:y, screenX:x, screenY:y, button:button || 0, buttons:buttons, shiftKey:button === 1 }));
  }
  var KEYS = { Shift:[16, 'ShiftLeft'] };
  var keysDown = new Set();
  function keyEvent(type, key){
    if (type === 'keydown') keysDown.add(key); else keysDown.delete(key);
    canvas.dispatchEvent(new KeyboardEvent(type, { key:key, code:KEYS[key][1], keyCode:KEYS[key][0], which:KEYS[key][0],
      location:key === 'Shift' ? 1 : 0, shiftKey:key === 'Shift' && type === 'keydown', bubbles:true, cancelable:true }));
  }
  cleanups.push(function(){ Array.from(keysDown).forEach(function(k){ keyEvent('keyup', k); }); });

  add(Object.assign(document.createElement('style'), { textContent: [
    '.ja2-ring{position:fixed;z-index:41;pointer-events:none;width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:50%;',
    ' border:2px solid rgba(243,226,189,.9);box-shadow:0 0 12px rgba(198,154,82,.6);animation:ja2-ring .42s ease-out forwards}',
    '@keyframes ja2-ring{from{transform:scale(.35);opacity:1}to{transform:scale(1.15);opacity:0}}',
    '#ja2-pad{position:fixed;z-index:50;top:calc(env(safe-area-inset-top) + 8px);right:calc(env(safe-area-inset-right) + 8px);',
    ' width:120px;height:120px;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:none}',
    '#ja2-pad[hidden]{display:none}',
    '#ja2-pad button{position:absolute;width:40px;height:40px;padding:0;border-radius:8px;border:1px solid rgba(201,189,160,.35);',
    ' background:rgba(12,10,8,.55);color:#c9bda0;display:flex;align-items:center;justify-content:center;touch-action:none;',
    ' transition:background .12s ease,border-color .12s ease,color .12s ease}',
    '#ja2-pad button.on{background:rgba(198,154,82,.35);border-color:#c69a52;color:#f3e2bd}',
    '#ja2-pad button svg{width:22px;height:22px;display:block}',
    '#ja2-pad [data-key=ArrowUp]{left:40px;top:0}#ja2-pad [data-key=ArrowDown]{left:40px;top:80px}',
    '#ja2-pad [data-key=ArrowLeft]{left:0;top:40px}#ja2-pad [data-key=ArrowRight]{left:80px;top:40px}'
  ].join('\n') }), document.head);

  // Map panning through the engine's mouse pan: Shift + middle button (TacticalViewPortTouchCallback
  // RT/TB → PAN_MODE; only from move mode, so not while pointing at an enemy). The engine adds each
  // frame's pointer movement to an offset (UIHandlePPanMode) and ScrollWorld scrolls whole 20 px
  // steps of it. The pointer goes to the engine in whole 40 px (horizontal) and 20 px (vertical)
  // steps only: its iso conversion floors (FromScreenToCellCoordinates), so a 20 px horizontal
  // scroll lands on a diagonal tile and also moves the view 10 px up - panning sideways used to
  // creep vertically.
  var pan = (function(){
    var QX = 40, QY = 20;       // framebuffer px per pointer step sent to the engine
    var PRESS_GAP_MS = 35;      // ≥ 2 frames at 60 fps
    var p = null;               // {x0, y0: start; vx, vy: wanted pointer (CSS px); down}
    var shiftUp = null;         // pending Shift release after end(); a begin() right after keeps it

    function send(type){
      var r = canvas.getBoundingClientRect(), k = r.width ? canvas.width / r.width : 1;
      var x = p.x0 + Math.round((p.vx - p.x0) * k / QX) * QX / k;
      var y = p.y0 + Math.round((p.vy - p.y0) * k / QY) * QY / k;
      mouseAt(type, type === 'mouseup' ? 0 : 4, x, y, 1);
    }
    function end(){
      if (!p) return;
      if (p.down) send('mouseup');
      p = null;
      shiftUp = later(function(){ shiftUp = null; keyEvent('keyup', 'Shift'); }, STEP_MS);
    }
    cleanups.push(function(){ if (p && p.down) send('mouseup'); p = null; });   // Shift: keysDown cleanup
    return {
      QX: QX, QY: QY,
      // Hover, then press a couple of frames later (the engine needs a frame on the new spot to be in
      // move mode, else the press doesn't pan); the frame that takes the press enters PAN_MODE and
      // records its first pointer position, so movement counts from READY_MS on.
      READY_MS: 2 * PRESS_GAP_MS + 10,
      begin: function(x, y){
        if (p) return;
        p = { x0:x, y0:y, vx:x, vy:y, down:false };
        if (shiftUp){ cancel(shiftUp); shiftUp = null; } else keyEvent('keydown', 'Shift');
        send('mousemove');
        later(function(){ if (p){ p.down = true; send('mousedown'); } }, PRESS_GAP_MS);
      },
      move: function(x, y){ if (!p) return; p.vx = x; p.vy = y; if (p.down) send('mousemove'); },
      end: end,
      active: function(){ return !!p; }
    };
  })();

  // Scroll the map by an amount of content movement (CSS px) through pan: one smallest clean step
  // (pan.QX/QY) per engine frame, then let go once the engine has caught up. In steps, the way shows
  // instead of a jump, and near a map edge it gets as far as it can - the engine refuses a whole
  // scroll step that would leave the map, so one big step there did nothing. More can be added while
  // it runs (repeated arrow taps); when the pointer runs out of battlefield it lets go and carries on
  // from the far side.
  var scroller = (function(){
    var STEP = 20;              // ms ≈ an engine frame: a step every frame keeps its scroll inertia
    var SETTLE_MS = 200;        // after the last step, before letting go
    var MARGIN = 12;            // px the pointer keeps from the battlefield's edge
    var job = null;             // {sx, sy: pan start; x, y: offset sent; tx, ty: offset wanted; ready, ticking, endTimer}

    function fits(b, x, y){
      return x >= b.left + MARGIN && x <= b.left + b.width - MARGIN && y >= b.top + MARGIN && y <= b.top + b.height - MARGIN;
    }
    // Where the pointer has the most room to travel by (dx, dy).
    function farSide(b, dx, dy){
      return { x: dx < 0 ? b.left + b.width - MARGIN : dx > 0 ? b.left + MARGIN : b.cx,
               y: dy < 0 ? b.top + b.height - MARGIN : dy > 0 ? b.top + MARGIN : b.cy };
    }
    function start(sx, sy){
      job.sx = sx; job.sy = sy; job.x = job.y = 0; job.ready = false;
      pan.begin(sx, sy);
      later(function(){ if (job){ job.ready = true; tick(); } }, pan.READY_MS);
    }
    function finish(){ pan.end(); job = null; }
    function tick(){
      if (!job) return;
      job.ticking = false;
      var b = battlefield(), k = b.width ? canvas.width / b.width : 1;
      var ex = job.tx - job.x, ey = job.ty - job.y;
      var n = Math.max(Math.abs(ex) * k / pan.QX, Math.abs(ey) * k / pan.QY);   // steps still to go
      if (n < 0.5){ job.endTimer = later(finish, SETTLE_MS); return; }
      var mx = ex / Math.max(1, n), my = ey / Math.max(1, n);                    // straight toward it
      if (!fits(b, job.sx + job.x + mx, job.sy + job.y + my)){
        job.tx = ex; job.ty = ey;
        pan.end();
        var f = farSide(b, ex, ey);
        start(f.x, f.y);
        return;
      }
      job.x += mx; job.y += my;
      pan.move(job.sx + job.x, job.sy + job.y);
      job.ticking = true;
      later(tick, STEP);
    }
    return {
      STEP: STEP,
      // (sx, sy): where the pointer starts; by default the side with the most room.
      add: function(dx, dy, sx, sy){
        if (!job){
          job = { tx:dx, ty:dy };
          var f = sx === undefined ? farSide(battlefield(), dx, dy) : { x:sx, y:sy };
          start(f.x, f.y);
          return;
        }
        job.tx += dx; job.ty += dy;
        if (job.endTimer){ cancel(job.endTimer); job.endTimer = null; }
        if (job.ready && !job.ticking) tick();
      },
      // Stop where it is: drop what is still to go.
      stop: function(){ if (job){ job.tx = job.x; job.ty = job.y; } },
      active: function(){ return !!job; }
    };
  })();

  // Long press: the pressed spot scrolls to the middle; a ring at the finger says the press was taken.
  var jump = (function(){
    function ring(x, y){
      var el = add(document.createElement('div'));
      el.className = 'ja2-ring'; el.style.left = x + 'px'; el.style.top = y + 'px';
      later(function(){ el.remove(); }, 500);
    }
    return function(x, y){
      var b = battlefield(), dx = b.cx - x, dy = b.cy - y;
      ring(x, y);
      scroller.add(dx, dy, x, y);
    };
  })();

  // Arrow pad (top right), through the scroller: pressing starts at once with a quarter of the view
  // (so a tap moves exactly that much), holding keeps feeding it one step per frame, letting go
  // after a hold stops right there. The engine's own keyboard scroll (arrow keys) would keep a
  // multi-selection, but it starts only on its next 200 ms STARTSCROLL tick and then runs as many
  // steps as frames fit into the press - taps came out uneven and sometimes did nothing.
  var pad = (function(){
    var TAP_MS = 180;           // shorter presses are taps: their quarter view runs to the end
    var QUARTER = 0.25;
    var DIR = { ArrowLeft:[1, 0], ArrowRight:[-1, 0], ArrowUp:[0, 1], ArrowDown:[0, -1] };   // content moves
    var el = add(document.createElement('div'));
    el.id = 'ja2-pad'; el.hidden = true;
    var CHEVRON = { ArrowUp:'M6 15l6-6 6 6', ArrowDown:'M6 9l6 6 6-6', ArrowLeft:'M15 6l-6 6 6 6', ArrowRight:'M9 6l6 6-6 6' };
    var LABEL = { ArrowUp:'Karte nach oben', ArrowDown:'Karte nach unten', ArrowLeft:'Karte nach links', ArrowRight:'Karte nach rechts' };
    var held = {};              // key → {id, t0, timer}
    Object.keys(CHEVRON).forEach(function(key){
      var b = document.createElement('button');
      b.type = 'button'; b.dataset.key = key; b.setAttribute('aria-label', LABEL[key]); b.title = LABEL[key];
      b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + CHEVRON[key] + '"/></svg>';
      el.appendChild(b);
    });
    function button(key){ return el.querySelector('[data-key=' + key + ']'); }
    function press(key, id, t0){
      if (held[key]) return;
      var d = DIR[key], b = battlefield();
      button(key).classList.add('on');
      scroller.add(d[0] * b.width * QUARTER, d[1] * b.height * QUARTER);
      held[key] = { id:id, t0:t0, timer:later(function feed(){
        if (!held[key]) return;
        var r = battlefield(), k = r.width ? canvas.width / r.width : 1;
        scroller.add(d[0] * pan.QX / k, d[1] * pan.QY / k);   // as much as one step uses up
        held[key].timer = later(feed, scroller.STEP);
      }, TAP_MS) };
    }
    function release(key, t1){
      var h = held[key];
      if (!h) return;
      delete held[key];
      button(key).classList.remove('on');
      cancel(h.timer);
      if (t1 === undefined || t1 - h.t0 > TAP_MS) scroller.stop();
    }
    function onPadTouch(e){
      // Our own: neither SDL (whatever its listener target) nor a click may follow.
      e.preventDefault(); e.stopPropagation();
      if (e.type === 'touchmove') return;
      for (var i = 0; i < e.changedTouches.length; i++){
        var t = e.changedTouches[i];
        if (e.type === 'touchstart'){
          var btn = t.target.closest && t.target.closest('button');
          if (btn) press(btn.dataset.key, t.identifier, e.timeStamp);
        } else {
          Object.keys(held).forEach(function(key){
            if (held[key].id === t.identifier) release(key, e.type === 'touchend' ? e.timeStamp : undefined);
          });
        }
      }
    }
    if (touch){
      ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function(type){
        on(el, type, onPadTouch, { passive:false });
      });
    }
    return {
      update: function(){
        el.hidden = !inBattle();
        if (el.hidden) Object.keys(held).forEach(function(key){ release(key); });
      }
    };
  })();

  // Gestures on the battlefield. Stracciatella's own touch mode makes a drag "move the cursor under
  // the finger" (where nothing can be seen) and a double tap "walk". Here:
  //  • tap         → reaches the engine as the same touch, just after the finger lifts
  //                  (select merc, plot the path, Do/Run/X menu - all unchanged)
  //  • drag        → mouse drag: the engine's rubber band selects several mercs. Real time only:
  //                  Real_Time_Input.cc keeps the rubber band in the mouse path.
  //  • double tap  → mouse double click: sets fUIMovementFast, so standing mercs run, crouched or
  //                  prone ones keep their stance (the Run button / R key would stand them up), and a
  //                  multi-selection runs together. Also in turn-based combat, where like a mouse
  //                  double click it moves at once - and on an enemy it fires.
  //  • long press  → the spot scrolls to the middle (jump; the engine's own long press, stance on
  //                  the selected merc, is given up for this - the panel has stance buttons).
  //  • two fingers → pan the map with their midpoint (pan).
  // Everything on the bottom panel and on the engine's Do/Run/X column passes through untouched.
  // To tell these apart, the touchstart is held back until the finger moves, lifts, rests or a
  // second finger lands. A held touch is replayed by dispatching the same event object again
  // (allowed once its first dispatch has finished; SDL doesn't look at isTrusted).
  (function gestures(){
    var MOVE_SLOP = 10;   // px before a touch counts as a drag
    var TAP_SLOP = 30;    // px: both taps of a double tap on the same spot (the engine wants one tile)
    var TAP_MS = 600;     // MSYS_DOUBLETAP_DELAY: second touch down within 600 ms of the first
    var LONG_MS = 500;    // resting this long is a long press
    var TAP_UP_MS = 50;   // replayed touchend trails its touchstart by ≥ 1 engine frame, so the
                          // engine has looked at what's under the finger before the up arrives
    var PRESS_MS = 100;   // drag: hover → press → follow, so the press sees what's under the cursor

    var g = null;         // the gesture we hold: {mode:'hold'|'drag'|'jump'|'pan', id, start, x0, y0, x, y, ...}
    var last = null;      // previous plain tap {t, x, y} - a candidate first tap of a double tap
    var passAll = false;  // not ours: let every event through until the last finger lifts
    var replaying = new WeakSet();

    function onBattlefield(x, y){
      var r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      var fx = (x - r.left) * canvas.width / r.width, fy = (y - r.top) * canvas.height / r.height;
      var bottom = canvas.height - PANEL_H;
      if (fy < 0 || fy >= bottom || fx < 0 || fx >= canvas.width) return false;
      // Touch_UI.cc stacks up to four 32 px buttons at the viewport's bottom-right corner.
      return !(fx >= canvas.width - 40 && fy >= bottom - 4 * 32 - 8);
    }
    function near(x, y, px, py, slop){ return Math.abs(x - px) <= slop && Math.abs(y - py) <= slop; }
    function swallow(e){ e.preventDefault(); e.stopImmediatePropagation(); }
    function replay(e){ replaying.add(e); canvas.dispatchEvent(e); }
    function midpoint(list){
      var x = 0, y = 0, ids = [];
      for (var i = 0; i < list.length; i++){ x += list[i].clientX; y += list[i].clientY; ids.push(list[i].identifier); }
      return { x: x / list.length, y: y / list.length, ids: ids.sort().join() };
    }

    function startDrag(){
      cancel(g.longTimer);
      g.mode = 'drag';
      mouseAt('mousemove', 0, g.x0, g.y0);
      later(function(){
        g.pressed = true;
        mouseAt('mousedown', 1, g.x0, g.y0);       // anchor the box where the finger landed
        later(function(){
          g.dragging = true;
          mouseAt('mousemove', 1, g.x, g.y);        // catch up with the finger
          if (g.ended) later(endDrag, STEP_MS);
        }, PRESS_MS);
      }, PRESS_MS);
    }
    function endDrag(){ mouseAt('mouseup', 0, g.x, g.y); g = null; }

    function doubleClick(x, y){
      var steps = [['mousemove', 0], ['mousedown', 1], ['mouseup', 0], ['mousedown', 1], ['mouseup', 0]];
      (function next(i){
        mouseAt(steps[i][0], steps[i][1], x, y);
        if (i + 1 < steps.length) later(function(){ next(i + 1); }, STEP_MS);
      })(0);
    }

    function startPan(touches){
      if (g && g.longTimer) cancel(g.longTimer);
      var m = midpoint(touches);
      g = { mode:'pan', mx:m.x, my:m.y, ids:m.ids, vx:m.x, vy:m.y };
      last = null;
      pan.begin(m.x, m.y);
    }
    function onPanTouch(e){
      swallow(e);
      if (e.touches.length === 0){ pan.end(); g = null; return; }
      var m = midpoint(e.touches);
      if (e.type === 'touchmove' && m.ids === g.ids){ g.vx += m.x - g.mx; g.vy += m.y - g.my; pan.move(g.vx, g.vy); }
      g.mx = m.x; g.my = m.y; g.ids = m.ids;        // a finger came or went: no jump, just a new midpoint
    }

    function onTouch(e){
      if (replaying.has(e)) return;                  // our own replay: SDL gets it
      if (passAll){ if (e.type !== 'touchstart' && e.touches.length === 0) passAll = false; return; }
      if (g && g.mode === 'pan'){ onPanTouch(e); return; }
      var i, t = null;

      if (e.type === 'touchstart'){
        if (g){
          if (g.mode === 'hold'){ swallow(e); startPan(e.touches); return; }   // second finger
          swallow(e); return;                             // mid-drag or jump: extra fingers are ignored
        }
        t = e.changedTouches[0];
        if (e.target !== canvas || window.__ja2Screen !== GAME_SCREEN || !onBattlefield(t.clientX, t.clientY)){
          last = null; passAll = true; return;
        }
        swallow(e);
        if (pan.active() || scroller.active()){ g = { mode:'jump', id:t.identifier }; return; }   // map still scrolling
        if (e.touches.length > 1){ startPan(e.touches); return; }
        var second = !!last && e.timeStamp - last.t <= TAP_MS && near(t.clientX, t.clientY, last.x, last.y, TAP_SLOP);
        g = { mode:'hold', id:t.identifier, start:e, t0:e.timeStamp, x0:t.clientX, y0:t.clientY, x:t.clientX, y:t.clientY,
              second:second, pressed:false, dragging:false, ended:false };
        last = null;
        g.longTimer = later(function(){
          if (!g || g.mode !== 'hold') return;
          g.mode = 'jump';
          jump(g.x0, g.y0);
        }, LONG_MS);
        return;
      }

      if (!g) return;
      for (i = 0; i < e.changedTouches.length; i++) if (e.changedTouches[i].identifier === g.id) t = e.changedTouches[i];
      swallow(e);
      if (!t) return;                                // another finger we already ignore
      g.x = t.clientX; g.y = t.clientY;

      if (g.mode === 'jump'){ if (e.type !== 'touchmove') g = null; return; }   // finger rests or lifts
      if (e.type === 'touchmove'){
        if (g.mode === 'hold' && !near(g.x, g.y, g.x0, g.y0, MOVE_SLOP)) startDrag();
        else if (g.dragging) mouseAt('mousemove', 1, g.x, g.y);
        return;
      }

      // touchend / touchcancel
      if (g.mode === 'drag'){
        g.ended = true;
        if (g.dragging){ mouseAt('mousemove', 1, g.x, g.y); later(endDrag, STEP_MS); }
        return;
      }
      var h = g; g = null;
      cancel(h.longTimer);
      if (e.type === 'touchcancel') return;          // the engine never saw it - nothing to undo
      if (h.second){ doubleClick(h.x0, h.y0); return; }
      replay(h.start);                               // plain tap
      later(function(){ replay(e); }, TAP_UP_MS);
      last = { t:h.t0, x:h.x0, y:h.y0 };
    }

    if (touch && canvas){
      ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function(type){
        on(window, type, onTouch, { capture:true, passive:false });
      });
      // Don't leave the engine with a left button held down by a half-replayed drag.
      cleanups.push(function(){ if (g && g.pressed) mouseAt('mouseup', 0, g.x, g.y); g = null; });
    }
  })();

  window.__ja2Controls = {
    update: function(){ pad.update(); },
    destroy: function(){
      dead = true;
      timers.forEach(clearTimeout); timers.clear();
      cleanups.reverse().forEach(function(f){ try { f(); } catch(e){} });
      cleanups = [];
    }
  };
  window.__ja2Controls.update();
})();
