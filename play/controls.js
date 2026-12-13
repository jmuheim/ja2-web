// SPDX-License-Identifier: GPL-3.0-or-later
// Part of ja2-web. Touch controls layered over the canvas - the engine is untouched.
//
// Module contract (index.html loads this with controlsHost, and with ?dev swaps it while the game
// keeps running): run once, set window.__ja2Controls = { update, destroy }.
//  • update()  - called on every screen change and once the game is ready.
//  • destroy() - remove every element, style, listener and timer this file added, and release any
//                mouse button still held, so the next version starts from a clean page.
// From the host page: window.__ja2Screen (current ScreenID), window.__ja2Booted, window.__ja2Toast(msg).
(function(){
  'use strict';
  var GAME_SCREEN = 5;                     // ScreenIDs.h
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
  }
  function add(el, parent){
    (parent || document.body).appendChild(el);
    cleanups.push(function(){ el.remove(); });
    return el;
  }

  add(Object.assign(document.createElement('style'), { textContent: [
    '#selbtn{position:fixed;z-index:50;top:calc(env(safe-area-inset-top) + 10px);right:calc(env(safe-area-inset-right) + 10px);',
    ' width:44px;height:44px;padding:0;border-radius:8px;border:1px solid rgba(201,189,160,.35);',
    ' background:rgba(12,10,8,.55);color:#c9bda0;display:flex;align-items:center;justify-content:center;',
    ' -webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:manipulation;',
    ' transition:background .15s ease,border-color .15s ease,color .15s ease}',
    '#selbtn[hidden]{display:none}',
    '#selbtn.on{background:rgba(198,154,82,.35);border-color:#c69a52;color:#f3e2bd}',
    '#selbtn svg{width:26px;height:26px;display:block}'
  ].join('\n') }), document.head);

  // Select several mercs by dragging a box. Stracciatella's own touch mode has no multi-select (a
  // one-finger drag just moves the cursor, two fingers pan) - its rubber band lives only in the
  // mouse path (Real_Time_Input.cc, QueryRTLeftButton). So while #selbtn is armed, the next
  // one-finger gesture on the canvas is kept from SDL's touch handlers and replayed as a mouse drag.
  // The press is held back a few frames after the first move: the engine decides "rubber band vs.
  // select merc / adjust stance" from what is under the cursor, which it only learns from a move.
  // Only works in real time - the engine never starts a rubber band during turn-based combat.
  var selectTool = (function(){
    var STEP_MS = 100;                     // ≈ several engine frames between move → press → drag
    var btn = add(document.createElement('button'));
    btn.id = 'selbtn'; btn.type = 'button'; btn.hidden = true;
    btn.setAttribute('aria-pressed', 'false');
    btn.title = 'Mehrere Söldner auswählen';
    btn.setAttribute('aria-label', btn.title);
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">' +
      '<rect x="3" y="3" width="14" height="12" stroke-dasharray="3 2.5"/><path d="M14 12l7 3-3 1.2-1.2 3z" fill="currentColor"/></svg>';
    var armed = false, g = null;           // g: the gesture being replayed {id, x0, y0, x, y, dragging, ended}

    function arm(v){
      armed = v;
      btn.classList.toggle('on', v);
      btn.setAttribute('aria-pressed', v ? 'true' : 'false');
    }
    function mouse(type, buttons, x, y){
      if (x === undefined){ x = g.x; y = g.y; }
      canvas.dispatchEvent(new MouseEvent(type, { bubbles:true, cancelable:true, view:window,
        clientX:x, clientY:y, screenX:x, screenY:y, button:0, buttons:buttons }));
    }
    function finish(){ mouse('mouseup', 0); g = null; arm(false); }
    function press(){
      g.pressed = true;
      mouse('mousedown', 1, g.x0, g.y0);   // anchor the box where the finger landed
      later(function(){
        g.dragging = true;
        mouse('mousemove', 1);              // catch up with the finger
        if (g.ended) later(finish, STEP_MS);
      }, STEP_MS);
    }
    function onTouch(e){
      if ((!armed && !g) || e.target !== canvas) return;
      e.preventDefault(); e.stopImmediatePropagation();
      var i, t = null;
      if (e.type === 'touchstart'){
        if (g) return;                      // extra fingers are swallowed
        t = e.changedTouches[0];
        g = { id:t.identifier, x0:t.clientX, y0:t.clientY, x:t.clientX, y:t.clientY, dragging:false, ended:false };
        mouse('mousemove', 0);
        later(press, STEP_MS);
        return;
      }
      for (i = 0; i < e.changedTouches.length; i++) if (e.changedTouches[i].identifier === g.id) t = e.changedTouches[i];
      if (!t || g.ended) return;
      g.x = t.clientX; g.y = t.clientY;
      if (e.type === 'touchmove'){ if (g.dragging) mouse('mousemove', 1); return; }
      g.ended = true;                       // touchend / touchcancel
      if (g.dragging){ mouse('mousemove', 1); later(finish, STEP_MS); }
    }

    if (touch && canvas){
      ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function(type){
        on(window, type, onTouch, { capture:true, passive:false });
        // A tap on the button must not reach the game as a touch.
        on(btn, type, function(e){ e.stopPropagation(); });
      });
      on(btn, 'click', function(){ if (!g) arm(!armed); });
    }
    return {
      update: function(){
        var show = touch && window.__ja2Booted && window.__ja2Screen === GAME_SCREEN;
        btn.hidden = !show;
        if (!show && armed && !g) arm(false);
      },
      // Don't leave the engine with a left button held down by a half-replayed drag.
      release: function(){ if (g && g.pressed) mouse('mouseup', 0); g = null; }
    };
  })();

  window.__ja2Controls = {
    update: function(){ selectTool.update(); },
    destroy: function(){
      selectTool.release();
      dead = true;
      timers.forEach(clearTimeout); timers.clear();
      cleanups.reverse().forEach(function(f){ try { f(); } catch(e){} });
      cleanups = [];
    }
  };
  window.__ja2Controls.update();
})();
