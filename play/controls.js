// SPDX-License-Identifier: GPL-3.0-or-later
// Part of ja2-web. Touch controls layered over the canvas - the engine is untouched.
//
// Module contract (page/hosts.js loads this with controlsHost, and with ?dev swaps it while the game
// keeps running): run once, set window.__ja2Controls = { update, destroy }.
//  • update()  - called on every screen change and once the game is ready.
//  • destroy() - remove every element, style, listener and timer this file added, and release any
//                mouse button or key still held, so the next version starts from a clean page.
// From the host page: window.__ja2Screen (current ScreenID), window.__ja2Booted, window.__ja2Toast(msg),
// window.__ja2SidePanel.active() (the bottom panel is in a column beside the battlefield; the canvas is
// clipped at the panel's top edge).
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
  // fn after ms, and not before the engine has run FRAMES (or n) frames since now (window.__ja2Frame, page/engine.js):
  // it reads the pointer once a frame, so when it stutters, a fixed time can pass between two events without a
  // frame that sees the first one. FRAMES_MS: no longer than that, should the engine stand still.
  var FRAMES = 3, FRAMES_MS = 2000;
  function afterFrames(fn, ms, n){
    var from = window.__ja2Frame, t0 = performance.now();
    later(function wait(){
      if (window.__ja2Frame - from < (n || FRAMES) && performance.now() - t0 < FRAMES_MS) later(wait, 8); else fn();
    }, ms);
  }
  // fn once a finger has rested for ms: when the page is busy, its move or its lift can still be on the way (the
  // browser hands moves over with the next frame), so one more frame first. Else a drag in a stutter was a long press.
  function rested(fn, ms){ later(function(){ requestAnimationFrame(function(){ later(fn, 0); }); }, ms); }
  function add(el, parent){
    (parent || document.body).appendChild(el);
    cleanups.push(function(){ el.remove(); });
    return el;
  }
  function inBattle(){ return touch && !!canvas && window.__ja2Booted && window.__ja2Screen === GAME_SCREEN; }

  // The battlefield as shown, in CSS px: from the page (window.__ja2View, also when it is zoomed), else
  // the canvas minus the bottom panel.
  function battlefield(){
    var v = window.__ja2View;
    if (v) return { left:v.left, top:v.top, width:v.width, height:v.height, cx:v.left + v.width / 2, cy:v.top + v.height / 2 };
    var r = canvas.getBoundingClientRect();
    var h = r.height * (canvas.height - PANEL_H) / canvas.height;
    return { left:r.left, top:r.top, width:r.width, height:h, cx:r.left + r.width / 2, cy:r.top + h / 2 };
  }
  // A point (CSS px) on the battlefield, but not on the engine's Do/Run/X menu, which the engine's state
  // (window.__ja2GameState) places next to the finger.
  function onBattlefield(x, y){
    var r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    var fx = (x - r.left) * canvas.width / r.width, fy = (y - r.top) * canvas.height / r.height;
    // As far as the page shows the battlefield (the panel over it, or beside it); else above the panel.
    var v = window.__ja2View, bottom = v ? v.bfH : canvas.height - PANEL_H;
    if (fy < 0 || fy >= bottom || fx < 0 || fx >= canvas.width) return false;
    return !onTouchMenu(x, y);
  }
  function onTouchMenu(x, y){
    var r = canvas.getBoundingClientRect(), m = window.__ja2GameState && window.__ja2GameState.touchMenu, pad = 8;
    if (!m || !r.width || !r.height) return false;
    var fx = (x - r.left) * canvas.width / r.width, fy = (y - r.top) * canvas.height / r.height;
    return fx >= m.x - pad && fx < m.x + m.w + pad && fy >= m.y - pad && fy < m.y + m.h + pad;
  }
  // Synthetic input on the canvas: SDL's emscripten handlers take it like a real mouse/keyboard, and
  // the engine then runs its mouse code path (gfIsUsingTouch off until the next real touch).
  function mouseAt(type, buttons, x, y, button){
    canvas.dispatchEvent(new MouseEvent(type, { bubbles:true, cancelable:true, view:window,
      clientX:x, clientY:y, screenX:x, screenY:y, button:button || 0, buttons:buttons }));
  }
  var KEYS = { Shift:[16, 'ShiftLeft'], Backspace:[8, 'Backspace'], Tab:[9, 'Tab'], Enter:[13, 'Enter'],
               Escape:[27, 'Escape'], End:[35, 'End'], Home:[36, 'Home'], ArrowLeft:[37, 'ArrowLeft'],
               ArrowUp:[38, 'ArrowUp'], ArrowRight:[39, 'ArrowRight'], ArrowDown:[40, 'ArrowDown'], Delete:[46, 'Delete'] };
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
    // Gold, so it stands out from the game's browns; pulses a few times whenever it appears.
    '#ja2-kbd{position:fixed;z-index:50;bottom:calc(env(safe-area-inset-bottom) + 12px);right:calc(env(safe-area-inset-right) + 12px);',
    ' height:56px;padding:0 20px 0 14px;gap:10px;border-radius:10px;border:1px solid #f3e2bd;',
    ' background:linear-gradient(#dcb56c,#b98a42);color:#1b140c;font:700 17px/1 system-ui,-apple-system,sans-serif;',
    ' box-shadow:0 4px 14px rgba(0,0,0,.6),0 0 0 0 rgba(220,181,108,.7);animation:ja2-kbd 1.3s ease-out 3;',
    ' display:flex;align-items:center;cursor:pointer;touch-action:manipulation;-webkit-user-select:none;user-select:none;',
    ' -webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;transition:background .12s ease,color .12s ease}',
    '@keyframes ja2-kbd{70%{box-shadow:0 4px 14px rgba(0,0,0,.6),0 0 0 14px rgba(220,181,108,0)}',
    ' 100%{box-shadow:0 4px 14px rgba(0,0,0,.6),0 0 0 0 rgba(220,181,108,0)}}',
    '#ja2-kbd[hidden]{display:none}',
    '#ja2-kbd.on{background:rgba(12,10,8,.85);color:#f3e2bd;border-color:#dcb56c;animation:none}',   // keyboard up
    '#ja2-kbd svg{width:30px;height:30px;display:block}',
    // Off the tactical screen (map, shop): quick save and load and the mouse buttons under the guide's
    // book (guide.js: 40 px at the top right, badges below it), one column in the margin beside the map
    // (RAIL_W, page/layout.js).
    '#ja2-right{position:fixed;z-index:50;top:calc(env(safe-area-inset-top) + 80px);',
    ' right:calc(env(safe-area-inset-right) + 8px);',
    ' display:flex;flex-direction:column;align-items:flex-end;pointer-events:none}',
    '#ja2-right>*{pointer-events:auto}',
    '#ja2-quick{display:flex;flex-direction:column;align-items:flex-end}',
    '#ja2-right #ja2-mouse{flex-direction:column}',
    '#ja2-quick[hidden]{display:none}',
    '#ja2-quick button{min-width:48px;height:44px;padding:0 6px;border-radius:4px;border:.5px solid rgba(198,154,82,.55);',
    ' background:rgba(12,10,8,.7);color:#f3e2bd;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;',
    ' font:600 9px/1 system-ui,-apple-system,sans-serif;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;',
    ' -webkit-user-select:none;user-select:none;-webkit-touch-callout:none;transition:background .12s ease,opacity .12s ease}',
    '#ja2-quick button:active{background:rgba(198,154,82,.35);border-color:#c69a52}',
    '#ja2-quick button:disabled,#ja2-quick button.dim:not(.arm){color:rgba(243,226,189,.3);cursor:default}',
    '#ja2-quick button[hidden]{display:none}',
    '#ja2-quick button svg{width:20px;height:20px;display:block}',
    '#ja2-quick button.arm{font-size:11px;color:#1b140c;border-color:#f3e2bd;',
    ' background:linear-gradient(#dcb56c,#b98a42)}',
    // The zoom slider, in the window's bottom right corner (zoomCtl): a track with a round handle, 1x at the
    // bottom, the most at the top.
    '#ja2-zoom{position:fixed;z-index:45;right:env(safe-area-inset-right);bottom:env(safe-area-inset-bottom);box-sizing:border-box;',
    ' width:48px;height:170px;border-radius:4px;background:rgba(12,10,8,.7);border:.5px solid rgba(198,154,82,.55);',
    ' touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}',
    '#ja2-zoom[hidden]{display:none}',
    '#ja2-zoom .rail{position:absolute;left:50%;top:18px;bottom:18px;width:4px;margin-left:-2px;border-radius:2px;background:rgba(243,226,189,.35)}',
    '#ja2-zoom .fill{position:absolute;left:0;right:0;bottom:0;border-radius:2px;background:#c69a52}',
    '#ja2-zoom .knob{position:absolute;left:50%;width:28px;height:28px;margin:0 0 -14px -14px;border-radius:50%;',
    ' background:linear-gradient(#f3e2bd,#c69a52);box-shadow:0 2px 6px rgba(0,0,0,.6)}',
    // The dock's button box (dockCtl): the avatar chips of a multi-selection and the button bar, right-
    // aligned above the panel strip (below it when the dock is at the top). The bar's groups are flex
    // rows; the bar wraps when the window is narrow, extra rows away from the strip. The buttons touch, like keys
    // on a keypad: gaps only cost battlefield (decisions/2026-12-29-buttons-without-gaps.md).
    '#ja2-tools{position:fixed;z-index:45;display:flex;flex-direction:column;align-items:flex-end;pointer-events:none}',
    '#ja2-tools.top{flex-direction:column-reverse}',
    '#ja2-tools[hidden]{display:none}',
    '#ja2-tools button{pointer-events:auto}',
    '#ja2-bar{display:flex;flex-wrap:wrap-reverse;justify-content:flex-end;align-items:flex-end;max-width:100%}',
    '#ja2-tools.top #ja2-bar{flex-wrap:wrap}',
    '#ja2-quick{order:1} #ja2-keys{order:2} #ja2-stance{order:3} #ja2-mouse{order:4}',
    '#ja2-bar #ja2-quick{flex-direction:row;position:relative}',
    // All in one row, as wide as the panel, where each gets 44 px; else two rows, the stances and the mouse
    // buttons in the second one (dockCtl, fit).
    '#ja2-bar.two{max-width:calc(var(--bw)*11)}',
    // The avatar chips (avatarCtl): who is in the multi-selection, keys like the bar's and as wide, the
    // active merc in gold. position: page/style.css takes every canvas for the game's and pins it to a corner.
    '#ja2-avatars{display:flex;flex-wrap:wrap-reverse;justify-content:flex-end;max-width:100%;pointer-events:none}',
    '#ja2-tools.top #ja2-avatars{flex-wrap:wrap}',
    '#ja2-avatars[hidden]{display:none}',
    '#ja2-avatars button{position:relative;width:var(--bw,48px);height:58px;padding:0;box-sizing:border-box;overflow:hidden;border-radius:4px;border:.5px solid rgba(198,154,82,.55);',
    ' background:rgba(12,10,8,.82);color:#f3e2bd;font:600 9px/1 system-ui,-apple-system,sans-serif;cursor:pointer;',
    ' display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:3px;',
    ' touch-action:manipulation;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}',
    '#ja2-avatars button.on{color:#1b140c;border-color:#f3e2bd;background:linear-gradient(#dcb56c,#b98a42)}',
    "#ja2-avatars button.on::after{content:'';position:absolute;inset:0;border:2px solid #dcb56c;border-radius:3px;pointer-events:none}",
    '#ja2-avatars canvas{position:static;flex:none;width:48px;height:43px;image-rendering:pixelated;pointer-events:none}',
    '#ja2-avatars span{max-width:100%;overflow:hidden;white-space:nowrap;pointer-events:none}',
    '#ja2-avatars .mute{position:absolute;right:2px;top:2px;width:18px;height:18px;padding:2px;box-sizing:border-box;border-radius:50%;',
    ' background:#e0835f;color:#1b140c;pointer-events:none}',
    '#ja2-avatars .mute svg,#ja2-muted svg{display:block;width:100%;height:100%}',
    // Who among the selected says nothing (mutedCtl).
    '#ja2-muted{height:36px;padding:0 14px 0 8px;border-radius:4px;border:1px solid #e0835f;background:rgba(12,10,8,.82);color:#f3e2bd;',
    ' font:600 13px/1 system-ui,-apple-system,sans-serif;cursor:pointer;display:flex;align-items:center;gap:8px;max-width:100%;white-space:nowrap;',
    ' touch-action:manipulation;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}',
    '#ja2-muted[hidden]{display:none}',
    '#ja2-muted i{flex:none;width:20px;height:20px;color:#e0835f}',
    '#ja2-muted span{overflow:hidden;text-overflow:ellipsis;line-height:1.3}',
    '#ja2-muted b{color:#dcb56c}',
    '#ja2-muted:active{background:rgba(198,154,82,.35)}',
    // The groups of the bar: stance and stealth (stanceCtl), the engine's keys (keysCtl), the mouse
    // buttons (clicks).
    '#ja2-stance,#ja2-mouse,#ja2-keys{display:flex}',
    '#ja2-stance[hidden],#ja2-mouse[hidden],#ja2-keys[hidden],#ja2-mouse button[hidden],#ja2-keys button[hidden]{display:none}',
    '#ja2-stance button,#ja2-mouse button,#ja2-keys button{width:48px;height:44px;padding:0;border-radius:4px;border:.5px solid rgba(198,154,82,.55);',
    ' background:rgba(12,10,8,.7);color:#f3e2bd;font:600 11px/1 system-ui,-apple-system,sans-serif;cursor:pointer;',
    ' display:flex;align-items:center;justify-content:center;',
    ' touch-action:manipulation;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}',
    // The icons are cut out of the movement menu (icons/menu-*.png), black on transparent, here in cream.
    '#ja2-stance img{display:block;width:calc(var(--w) * 2px);height:calc(var(--h) * 2px);image-rendering:pixelated;',
    ' filter:invert(.93) sepia(.3);pointer-events:none}',
    '#ja2-stance button:active,#ja2-mouse button:active,#ja2-keys button:active{background:rgba(198,154,82,.35);border-color:#c69a52}',
    '#ja2-keys button{flex-direction:column;gap:2px;font-size:10px}',
    '#ja2-keys button:disabled{color:rgba(243,226,189,.3);cursor:default}',
    '#ja2-keys button svg{width:20px;height:20px;display:block}',
    // Which mouse button a tap is, and Esc (clicks): a mouse with that button filled; gold while it is the right one.
    '#ja2-mouse button{flex-direction:column;gap:2px;font-size:10px}',
    '#ja2-mouse svg{width:22px;height:24px;display:block}',
    '#ja2-mouse .btn{fill:none}',
    '#ja2-mouse button:not(.on) .l,#ja2-mouse button.on .r{fill:currentColor}',
    '#ja2-mouse button.on{color:#1b140c;border-color:#f3e2bd;background:linear-gradient(#dcb56c,#b98a42)}',
    '#ja2-bar button{width:var(--bw,48px);min-width:0;padding:0}',
    // Restart stands over Load, outside the row: nothing moves away from under a second tap on Load.
    '#ja2-bar [data-act=restart]{position:absolute;right:0;bottom:100%;width:auto;min-width:var(--bw,48px);padding:0 5px}',
    '#ja2-tools.top [data-act=restart]{bottom:auto;top:100%}',
    // The engine's messages while the battlefield is zoomed in and their place is out of view (dockCtl).
    '#ja2-msgs{position:fixed;z-index:44;max-width:340px;pointer-events:none;color:#f3e2bd;font:600 12px/1.35 system-ui,-apple-system,sans-serif;',
    ' padding:4px 8px;border-radius:8px;background:rgba(12,10,8,.6)}',
    '#ja2-msgs[hidden]{display:none}',
    // What a two-finger tap switched to, above the fingers.
    '.ja2-word{position:fixed;z-index:51;pointer-events:none;transform:translate(-50%,-100%);margin-top:-44px;padding:8px 14px;border-radius:10px;',
    ' background:rgba(12,10,8,.85);border:1px solid rgba(198,154,82,.6);color:#f3e2bd;font:600 15px/1 system-ui,-apple-system,sans-serif;',
    ' white-space:nowrap;animation:ja2-word 1.1s ease-out forwards}',
    '@keyframes ja2-word{0%,70%{opacity:1}100%{opacity:0}}',
    // Focusable for iOS (no display:none, not fully transparent), unseen, 16 px so focusing doesn't
    // zoom the page.
    '#ja2-kbd-input{position:fixed;top:0;left:0;width:2px;height:2px;padding:0;border:0;opacity:.01;font-size:16px;',
    ' color:transparent;background:transparent;caret-color:transparent;pointer-events:none}'
  ].join('\n') }), document.head);

  // Map scrolling through the engine's keyboard scroll - the arrow keys, as on a desktop. Its mouse
  // pan (Shift + middle button) would do too, but that enters PAN_MODE, and Handle_UI.cc drops a
  // multi-selection in every mode but a few move-like ones; the arrow keys leave the mode alone.
  // ScrollWorld moves the view one step per game cycle while an arrow key is down - 40 px across or
  // 20 px up/down, twice that with Shift - but at most every 20 ms (NEXTSCROLL), and the first
  // cycle of a scroll only clears the interface. The engine doesn't say when it steps, so the
  // scroller hooks into the page's frame pump (Module._ja2_pump_frame) and works the same counter
  // out alongside: before each frame it sets the keys for what is still to go and counts the steps
  // that frame takes. So the view moves as far as wanted, and the keys come up at the target. Near a map edge the engine refuses steps; those count anyway,
  // so it lets go in time.
  var scroller = (function(){
    var QX = 40, QY = 20;       // framebuffer px per step (ScrollSpeed with gubCurScrollSpeedID 1)
    var NEXT_MS = 20;           // NEXTSCROLL
    var CYCLE_MS = 1000 / 144;  // ja2_pump_frame runs a game cycle at most this often
    var FAST = 4;               // steps still to go from which Shift doubles them (fast adds only)
    var tx = 0, ty = 0;         // view movement wanted (framebuffer px, right/down positive)
    var sx = 0, sy = 0;         // steps taken towards it
    var quick = false;          // a fast add is under way
    var down = {};              // keys we hold → true
    var phase = 0;              // engine: 0 not scrolling, 1 scroll pending (first cycle), 2 scrolling
    var counter = -Infinity, nextCycle = -Infinity;
    var orig = null, hooked = null;

    function key(name, on){
      if (!on === !down[name]) return;
      if (on) down[name] = true; else delete down[name];
      keyEvent(on ? 'keydown' : 'keyup', name);
    }
    function left(){ return [Math.round(tx / QX) - sx, Math.round(ty / QY) - sy]; }
    // Once there, keep only the part smaller than a step.
    function settle(){ tx -= sx * QX; ty -= sy * QY; sx = sy = 0; quick = false; }

    function frame(){
      var game = window.__ja2Screen === GAME_SCREEN;
      var r = game ? left() : [0, 0], dx = Math.sign(r[0]), dy = Math.sign(r[1]);
      var fast = quick && Math.max(Math.abs(r[0]), Math.abs(r[1])) >= FAST &&
                 (!dx || Math.abs(r[0]) >= 2) && (!dy || Math.abs(r[1]) >= 2);
      key('ArrowLeft', dx < 0); key('ArrowRight', dx > 0); key('ArrowUp', dy < 0); key('ArrowDown', dy > 0);
      key('Shift', fast);
      if (!game){ phase = 0; tx = ty = sx = sy = 0; quick = false; return; }
      if (!dx && !dy) settle();

      // What this frame's game cycle will do (ja2_pump_frame, ScrollWorld, COUNTERDONE).
      var now = performance.now();
      if (now < nextCycle) return;
      nextCycle = now + CYCLE_MS;
      if (!dx && !dy){ phase = 0; return; }
      if (now < counter) return;
      counter = now + NEXT_MS;
      if (phase === 0){ phase = 1; return; }
      phase = 2;
      sx += dx * (fast ? 2 : 1); sy += dy * (fast ? 2 : 1);
    }
    function hook(){
      if (hooked) return true;
      var M = window.Module;
      if (!M || typeof M._ja2_pump_frame !== 'function') return false;
      orig = M._ja2_pump_frame;
      hooked = function(){
        if (!dead) try { frame(); } catch(e){ console.error('controls.js scroller', e); }
        return orig.apply(this, arguments);
      };
      M._ja2_pump_frame = hooked;
      return true;
    }
    cleanups.push(function(){
      if (hooked && window.Module._ja2_pump_frame === hooked) window.Module._ja2_pump_frame = orig;
    });   // the keys themselves: keysDown cleanup

    function clamp(v, s, q, cap){ return Math.max((s - cap) * q, Math.min((s + cap) * q, v)); }
    return {
      // Move the view by (dx, dy) CSS px, right/down positive. o.fast: Shift while far off (not for
      // two fingers on the iPad: there double steps look jerky); o.cap: at most that many steps queued.
      add: function(dx, dy, o){
        if (!hook()) return;
        o = o || {};
        var r = canvas.getBoundingClientRect(), k = r.width ? canvas.width / r.width : 1;
        tx += dx * k; ty += dy * k;
        if (o.cap){ tx = clamp(tx, sx, QX, o.cap); ty = clamp(ty, sy, QY, o.cap); }
        if (o.fast) quick = true;
      },
      // Stop where it is: drop what is still to go.
      stop: function(){ tx = sx * QX; ty = sy * QY; },
      active: function(){ var r = left(); return !!(r[0] || r[1] || Object.keys(down).length); }
    };
  })();

  // A ring at the finger: a gesture without a visible effect of its own was taken.
  function ring(x, y){
    var el = add(document.createElement('div'));
    el.className = 'ja2-ring'; el.style.left = x + 'px'; el.style.top = y + 'px';
    later(function(){ el.remove(); }, 500);
  }

  // A control of ours in a bottom corner (side: 'left' or 'right') of the battlefield as shown
  // (window.__ja2View): beside the side panel's column, not over it, and above what the page asks to keep
  // clear (view.keep: the panel's strip, the dock's arrow; extra: more rects, the dock's button box) where
  // it would cover that. Beside the strip if there is room.
  // Placed anew only when the view, the window or the control's size changed: it measures the page.
  // decisions/2026-12-29-controls-beside-the-panel.md.
  function placeCorner(box, side, extra, margin){
    var v = window.__ja2View, vw = window.innerWidth, vh = window.innerHeight, M = margin === undefined ? 8 : margin;
    if (box.hidden || !v) return;
    var keep = (v.keep || []).concat(extra || []);
    var key = JSON.stringify([v.left, v.top, v.width, v.height, keep, vw, vh, box.offsetWidth, box.offsetHeight]);
    if (box.getAttribute('data-placed') === key) return;
    box.setAttribute('data-placed', key);
    var x = side === 'left' ? Math.max(0, v.left) : Math.max(0, vw - (v.left + v.width));
    var b = Math.max(0, vh - (v.top + v.height));
    box.style[side] = 'max(calc(env(safe-area-inset-' + side + ') + ' + M + 'px), ' + (x + M) + 'px)';
    box.style.bottom = 'max(calc(env(safe-area-inset-bottom) + ' + M + 'px), ' + (b + M) + 'px)';
    for (var i = 0; i < 4; i++){                     // over one thing to keep clear may put it on the next
      var r = box.getBoundingClientRect(), up = 0;
      keep.forEach(function(k){
        if (r.left < k.left + k.width && r.right > k.left && r.top < k.top + k.height && r.bottom > k.top)
          up = Math.max(up, vh - k.top + M);
      });
      if (!up) return;
      box.style.bottom = up + 'px';
    }
  }

  // The fixed boxes: the dock's button box over the battlefield (the avatar chips and the button bar,
  // dockCtl places it at the panel strip), and the column top right under the guide's book, for the
  // screens without the dock (the map, the shop).
  function column(id){ var el = add(document.createElement('div')); el.id = id; return el; }
  var rightCol = column('ja2-right');
  var tools = column('ja2-tools');
  var mutedBox = add(document.createElement('button'), tools); mutedBox.id = 'ja2-muted'; mutedBox.type = 'button'; mutedBox.hidden = true;
  var avatarBox = add(document.createElement('div'), tools); avatarBox.id = 'ja2-avatars'; avatarBox.hidden = true;
  var bar = add(document.createElement('div'), tools); bar.id = 'ja2-bar';
  tools.hidden = true;

  // Stracciatella's own touch controls instead of the gestures below: the option on the options screen
  // (page/options.js, scaleSetting). The engine then shows its menu for every tap (ja2_original_touch, Touch_UI.cc).
  var original = (function(){
    var on = false, told = null;
    try { on = localStorage.getItem('ja2_touch') === 'original'; } catch(e){}
    function tell(){
      var M = window.Module;
      if (told === on || !window.__ja2Booted || !M || typeof M._ja2_original_touch !== 'function') return;
      M._ja2_original_touch(on ? 1 : 0);
      told = on;
    }
    return {
      on: function(){ return on; },
      set: function(v){
        on = !!v;
        try { if (on) localStorage.setItem('ja2_touch', 'original'); else localStorage.removeItem('ja2_touch'); } catch(e){}
        tell();
      },
      tell: tell
    };
  })();

  // Which mouse button a tap is, and Esc (decisions/2026-12-29-right-click-and-original-controls.md). A finger is
  // the left button; the button here or a tap with two fingers makes the next one the right button, held as long as
  // the finger rests, and then it is the left one again. With that the touch screen has everything a mouse has.
  var clicks = (function(){
    var SCREENS = [GAME_SCREEN, 9, 19];              // MAP_SCREEN, SHOPKEEPER_SCREEN
    var right = false;
    var box = add(document.createElement('div'), bar);
    box.id = 'ja2-mouse'; box.hidden = true;
    box.innerHTML =
      '<button type="button" data-act="right" aria-pressed="false"><svg viewBox="0 0 22 24" stroke="currentColor" stroke-width="1.6" aria-hidden="true">' +
      '<path class="btn l" d="M11 1.5v9H3.5V9A7.5 7.5 0 0 1 11 1.5z"/><path class="btn r" d="M11 1.5v9h7.5V9A7.5 7.5 0 0 0 11 1.5z"/>' +
      '<path class="btn" d="M3.5 10.5h15V15a7.5 7.5 0 0 1-15 0z"/></svg><span></span></button>' +
      '<button type="button" data-act="esc" title="Escape: cancel, close, stop"><span style="font-size:13px">Esc</span></button>';
    var btn = box.children[0], label = btn.lastChild;
    function shown(){ return touch && !!canvas && window.__ja2Booted && SCREENS.indexOf(window.__ja2Screen) >= 0; }
    function draw(){
      btn.classList.toggle('on', right);
      btn.setAttribute('aria-pressed', right ? 'true' : 'false');
      btn.title = right ? 'The next tap is a right click' : 'Taps are left clicks. Tap here, or anywhere with two fingers, for a right click';
      label.textContent = right ? 'Right' : 'Left';
    }
    function set(v){ v = !!v && shown() && !original.on(); if (v !== right){ right = v; draw(); } }
    function escape(){
      keyEvent('keydown', 'Escape');
      later(function(){ keyEvent('keyup', 'Escape'); }, STEP_MS);
    }
    draw();
    on(box, 'click', function(e){
      e.stopPropagation();
      var b = e.target.closest('button');
      if (!b) return;
      if (b === btn) set(!right); else { set(false); escape(); }
    });
    ['mousedown', 'mouseup', 'touchstart', 'touchend'].forEach(function(t){ on(box, t, function(e){ e.stopPropagation(); }); });   // SDL listens on document
    return {
      right: function(){ return right; },
      set: set,
      // The two-finger tap: say at the fingers what it switched to.
      toggle: function(x, y){
        set(!right);
        ring(x, y);
        var el = add(document.createElement('div'));
        el.className = 'ja2-word'; el.textContent = right ? 'Right click' : 'Left click';
        el.style.left = Math.max(70, Math.min(window.innerWidth - 70, x)) + 'px'; el.style.top = Math.max(90, y) + 'px';
        later(function(){ el.remove(); }, 1100);
      },
      // The screens where a right click means something.
      here: shown,
      update: function(){
        // In the dock's bar on the battlefield, under the guide's book on the map and in the shop.
        var show = shown(), col = window.__ja2Screen === GAME_SCREEN ? bar : rightCol;
        if (box.parentNode !== col) col.appendChild(box);
        box.hidden = !show;
        btn.hidden = original.on();
        if (!show || original.on()) set(false);
      }
    };
  })();

  // Trackpad (two-finger swipe) or mouse wheel over the battlefield scrolls the map - also on a
  // desktop, where the engine has no use for the wheel there: the content follows the fingers, as
  // on a web page. Momentum doesn't pile up beyond WHEEL_CAP steps. Pinch (ctrl + wheel) is
  // swallowed so the page doesn't zoom.
  (function wheel(){
    var WHEEL_CAP = 8;
    function onWheel(e){
      if (e.target !== canvas || window.__ja2Screen !== GAME_SCREEN || !onBattlefield(e.clientX, e.clientY)) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.ctrlKey) return;
      var unit = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? battlefield().height : 1;   // lines, pages
      scroller.add(e.deltaX * unit, e.deltaY * unit, { fast:true, cap:WHEEL_CAP });
    }
    if (canvas) on(window, 'wheel', onWheel, { capture:true, passive:false });
  })();

  // Mouse leaving the page (say, up to the browser's address bar): the engine scrolls the map while
  // its pointer is within NO_PX_SHOW_EXIT_CURS of the screen edge (ScrollWorld), and SDL's
  // mouseleave handler moves that pointer to the exit point - right in that band, and no mouse
  // event follows to take it out again, so the map scrolled on and on. So SDL doesn't get the
  // mouseleave (stopped on its way down, in the capture phase); the engine's pointer goes to the
  // nearest spot just inside the band instead.
  (function edge(){
    var BAND = 15;              // framebuffer px: NO_PX_SHOW_EXIT_CURS
    function onLeave(e){
      if (e.target !== canvas || window.__ja2Screen !== GAME_SCREEN) return;
      e.stopImmediatePropagation();
      var r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var mx = (BAND + 2) * r.width / canvas.width, my = (BAND + 2) * r.height / canvas.height;
      mouseAt('mousemove', e.buttons, Math.max(r.left + mx, Math.min(r.right - mx, e.clientX)),
                                      Math.max(r.top + my, Math.min(r.bottom - my, e.clientY)));
    }
    if (!touch && canvas) on(window, 'mouseleave', onLeave, { capture:true });
  })();

  // Keyboard for the game's text fields (IMP access code and name in the laptop, save names). The
  // engine asks SDL for text input (Text_Input.cc SetEditingStatus → SDL_StartTextInput), but SDL2's
  // emscripten port does nothing with that, so iOS never shows a keyboard - and we can't tell when a
  // field is active. So on the screens that have text fields, a button focuses a hidden input, and
  // what is typed there goes to SDL like a real keyboard: characters as keypress (→ SDL_TEXTINPUT,
  // which the text fields read; no keydown, so no hotkeys fire), editing keys as keydown/keyup. The
  // input's own key events never reach SDL, so nothing arrives twice.
  var keyboard = (function(){
    var SCREENS = [10, 17];     // LAPTOP_SCREEN, SAVE_LOAD_SCREEN
    var KEEP = ' ';             // the input always holds this, so Backspace has something to delete
    // A label for the input: a tap on it focuses the input natively, which is what makes iOS show
    // its keyboard - a focus() from script in the button's touchend didn't.
    var btn = add(document.createElement('label'));
    btn.id = 'ja2-kbd'; btn.htmlFor = 'ja2-kbd-input'; btn.hidden = true;
    btn.setAttribute('role', 'button'); btn.title = 'Show keyboard';
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">' +
      '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 9.5h.01M9 9.5h.01M12 9.5h.01M15 9.5h.01M18 9.5h.01M6 12.5h.01M9 12.5h.01M12 12.5h.01M15 12.5h.01M18 12.5h.01M8 15.5h8"/></svg>' +
      '<span>Keyboard</span>';
    var input = add(document.createElement('input'));
    input.id = 'ja2-kbd-input'; input.type = 'text'; input.value = KEEP; input.tabIndex = -1;
    ['autocomplete', 'autocorrect', 'autocapitalize'].forEach(function(a){ input.setAttribute(a, 'off'); });
    input.setAttribute('spellcheck', 'false'); input.setAttribute('enterkeyhint', 'done');
    input.setAttribute('aria-hidden', 'true');

    function reset(){ if (input.value !== KEEP) input.value = KEEP; try { input.setSelectionRange(1, 1); } catch(e){} }
    function press(key){ keyEvent('keydown', key); keyEvent('keyup', key); }
    // charCode only: with keyCode/which set as well, digits never arrived (letters did) - so the
    // IMP code XEP624 couldn't be typed.
    function type(text){
      Array.from(text).forEach(function(ch){
        canvas.dispatchEvent(new KeyboardEvent('keypress', { key:ch, charCode:ch.codePointAt(0), bubbles:true, cancelable:true }));
      });
    }

    on(input, 'beforeinput', function(e){
      var t = e.inputType || '';
      if (t === 'insertCompositionText') return;     // not cancelable; compositionend delivers it
      e.preventDefault();
      if (t === 'insertText' || t === 'insertReplacementText' || t === 'insertFromPaste' || t === 'insertFromDrop'){
        var text = e.data || (e.dataTransfer && e.dataTransfer.getData('text/plain')) || '';
        if (text) type(text);
      } else if (t.indexOf('deleteContentBackward') === 0 || t.indexOf('deleteWordBackward') === 0 || t === 'deleteSoftLineBackward'){
        press('Backspace');
      } else if (t.indexOf('deleteContentForward') === 0 || t === 'deleteWordForward'){
        press('Delete');
      } else if (t === 'insertLineBreak' || t === 'insertParagraph'){
        press('Enter');
      }
    });
    on(input, 'compositionend', function(e){ if (e.data) type(e.data); later(reset, 0); });
    on(input, 'input', function(){ if (!input.matches(':focus') || input.value !== KEEP) reset(); });
    on(input, 'keydown', function(e){
      e.stopPropagation();                           // the game gets what we send, not this
      if (e.isComposing || e.keyCode === 229) return;
      if (KEYS[e.key] && e.key !== 'Shift'){         // editing keys straight to the game
        e.preventDefault();
        press(e.key);
        if (e.key === 'Enter' || e.key === 'Escape') input.blur();   // field done: keyboard away
      }
    });
    on(input, 'keypress', function(e){ e.stopPropagation(); });
    on(input, 'keyup', function(e){ e.stopPropagation(); });
    on(input, 'focus', function(){ btn.classList.add('on'); reset(); });
    on(input, 'blur', function(){ btn.classList.remove('on'); });

    // Tap: the label's click focuses the input (and the focus() here, in the same user gesture,
    // backs that up). Tapped while the keyboard is up: it goes away.
    var wasOpen = false;
    on(btn, 'pointerdown', function(){ wasOpen = document.activeElement === input; });
    on(btn, 'mouseup', function(e){ e.stopPropagation(); });   // SDL listens on document: not a game click
    on(btn, 'click', function(e){
      e.stopPropagation();
      if (wasOpen){ e.preventDefault(); input.blur(); wasOpen = false; return; }
      if (document.activeElement !== input) input.focus();
    });
    cleanups.push(function(){ input.blur(); });
    return {
      update: function(){
        var show = touch && !!canvas && window.__ja2Booted && SCREENS.indexOf(window.__ja2Screen) >= 0;
        btn.hidden = !show;
        if (!show && document.activeElement === input) input.blur();
      }
    };
  })();

  // Gestures on the battlefield. Stracciatella's own touch mode makes a drag "move the cursor under
  // the finger" (where nothing can be seen) and a double tap "walk". Here:
  //  • tap         → reaches the engine as the same touch, just after the finger lifts
  //                  (select merc, plot the path - all unchanged; the engine's Do/Run/X menu is gone,
  //                  a second tap on the same tile is Do: Touch_UI.cc; only a shot has its menu)
  //  • drag        → mouse drag: the engine's rubber band selects several mercs. Real time only:
  //                  Real_Time_Input.cc keeps the rubber band in the mouse path.
  //  • double tap  → mouse double click at the first tap's spot: sets fUIMovementFast, so standing mercs run, crouched or
  //                  prone ones keep their stance (the Run button / R key would stand them up), and a
  //                  multi-selection runs together. Also in turn-based combat, where like a mouse
  //                  double click it moves at once. Not on a shot's or an action's target (wire cutters on a
  //                  fence, say): there it stays a plain tap, so the second tap does it.
  //  • long press  → (0.2 s, a ring shows it is taken; it acts at once, the lift does nothing more) the engine does what a long press
  //                  means on that spot (ja2_long_press, Touch_UI.cc): on the selected merc the
  //                  movement menu (stances, look, action, talk, hand); on another merc of ours his
  //                  bandage with a first aid kit in hand, else his assignment menu; with a tool in hand on a
  //                  spot that fits it (wire cutters on a fence, tool kit on a vehicle) the tool is used at once;
  //                  anywhere else it stays a plain tap. Without that engine hook it is a tap.
  //  • two fingers → the map follows their midpoint, once one of them has moved (zoomed: first what
  //                  is shown, then the map at the frame's edge). The zoom has + and - buttons
  //                  (page/layout.js, window.__ja2Zoom.step); no pinch.
  //  • two-finger tap → the next tap is a right click (clicks, above), also on the panel and the map screen
  //  • right click → the mouse's right button where the finger is, down as long as it rests: a tap changes to
  //                  action mode (aim, bandage, cut, repair) or back, a resting finger opens the menus
  // Everything on the bottom panel passes through untouched, only a moment later (TWO_MS), so that a second
  // finger can still make it a two-finger tap. With Stracciatella's own controls (original) everything does.
  // To tell these apart, the touchstart is held back until the finger moves, lifts, rests or a
  // second finger lands. A held touch is replayed by dispatching the same event object again
  // (allowed once its first dispatch has finished; SDL doesn't look at isTrusted).
  (function gestures(){
    var MOVE_SLOP = 10;   // px before a touch counts as a drag
    var TAP_SLOP = 30;    // px: both taps of a double tap on the same spot (the engine wants one tile)
    var TAP_MS = 600;     // MSYS_DOUBLETAP_DELAY: second touch down within 600 ms of the first
    var TAP2_MS = 400;    // two-finger tap: first finger down to last finger up
    var TAP_UP_MS = 50;   // replayed touchend trails its touchstart by this and by two engine frames, so the
                          // engine has looked at what's under the finger before the up arrives
    var PRESS_MS = 100;   // drag: hover → press → follow, so the press sees what's under the cursor
    var TWO_MS = 60;      // off the battlefield: how long the first finger waits for a second one
    var RIGHT_MS = 160;   // right click: a finger resting this long holds the button down (before, it may still be a two-finger drag)
    var LONG_MS = 200;    // a finger resting this long is a long press: it acts at once, not at the lift
                          // (a plain tap lasts about 60-150 ms)

    var g = null;         // the gesture we hold: {mode:'hold'|'drag'|'wait'|'pan'|'right'|'early', id, start, x0, y0, x, y, ...}
    var last = null;      // previous plain tap {t, x, y} - a candidate first tap of a double tap
    var passAll = false;  // not ours: let every event through until the last finger lifts
    var PANEL_IDS = 1000000;   // page/side-panel.js, sidePanel: identifiers from here on are fingers on the panel's canvas
    var passedAt = 0, passedFrame = 0;   // when, and in which engine frame, the engine got the touchstart we had held back
    var sideAt = null;    // the fingers on the panel's own canvas (#ja2-side), {x, y}: the page moves their touches
                          // to where the panel is on the game's canvas, and these come here as well
    var replaying = new WeakSet();

    // The merc of ours whose figure is at this place in the window, or null: a figure is about 28 px wide and 50 px
    // high in the engine's picture, and stands on the place the engine reports.
    function mercAt(x, y){
      var st = window.__ja2GameState, r = canvas.getBoundingClientRect(), k = r.width ? canvas.width / r.width : 1, best = null, off = 15;
      var fx = (x - r.left) * k, fy = (y - r.top) * k;
      (st && st.mercs || []).forEach(function(m){
        var d = m.pos ? Math.abs(fx - m.pos.x) : off;
        if (d < off && fy > m.pos.y - 50 && fy < m.pos.y + 5){ best = m; off = d; }
      });
      return best;
    }
    function near(x, y, px, py, slop){ return Math.abs(x - px) <= slop && Math.abs(y - py) <= slop; }
    function swallow(e){ e.preventDefault(); e.stopImmediatePropagation(); }
    function note(text){ if (window.__ja2Flight) window.__ja2Flight.add('ctl', text); }   // the flight recorder in page/options.js
    function replay(e){ replaying.add(e); canvas.dispatchEvent(e); }
    function midpoint(list){
      var x = 0, y = 0, ids = [];
      for (var i = 0; i < list.length; i++){ x += list[i].clientX; y += list[i].clientY; ids.push(list[i].identifier); }
      return { x: x / list.length, y: y / list.length, ids: ids.sort().join() };
    }

    // The engine takes the release of the rubber band only with the pointer on the battlefield and over
    // a tile of the map (Real_Time_Input.cc: gViewportRegion, usMapPos != NOWHERE); a finger that ended
    // on the bottom panel or in the black beyond the map's edge left the band open. So the pointer stays
    // on the battlefield, and if the engine still reports RUBBERBAND_MODE after the release, the pointer
    // (button up) steps back toward the start until it is over a tile and the engine closes the band.
    var RUBBERBAND_MODE = 18;                        // Handle_UI.h UI_MODE
    function clampToField(x, y){
      var b = battlefield(), m = 2;
      return [Math.min(Math.max(x, b.left + m), b.left + b.width - m), Math.min(Math.max(y, b.top + m), b.top + b.height - m)];
    }
    function dragTo(type, buttons){ var p = clampToField(g.x, g.y); mouseAt(type, buttons, p[0], p[1]); }
    // The engine anchors the box where the pointer is in the first frame that sees the button down, and draws it
    // from the next ones: each step waits for its frames (afterFrames), or the box starts elsewhere or not at all.
    function startDrag(){
      g.mode = 'drag';
      mouseAt('mousemove', 0, g.x0, g.y0);
      afterFrames(function(){
        g.pressed = true;
        mouseAt('mousedown', 1, g.x0, g.y0);       // anchor the box where the finger landed
        afterFrames(function(){
          g.dragging = true;
          dragTo('mousemove', 1);                   // catch up with the finger
          if (g.ended) afterFrames(endDrag, STEP_MS);
        }, PRESS_MS);
      }, PRESS_MS);
    }
    function endDrag(){
      var p = clampToField(g.x, g.y), x0 = g.x0, y0 = g.y0;
      mouseAt('mouseup', 0, p[0], p[1]);
      g = null;
      (function check(step){
        later(function(){
          var st = window.__ja2GameState;
          if (g || !st || st.uiMode !== RUBBERBAND_MODE || step > 4) return;   // closed, or a new gesture
          var k = step / 4;                          // 25 %, 50 %, ... of the way back to the start
          mouseAt('mousemove', 0, p[0] + (x0 - p[0]) * k, p[1] + (y0 - p[1]) * k);
          check(step + 1);
        }, STEP_MS * 2);
      })(1);
    }

    // The engine's mouse double click runs only in real time, and then only if the merc's movement mode
    // says so: in turn-based combat it walked, and in real time the first one after a stop did. So the
    // engine is told first to set the mercs about to move to run (ja2_run_next, Touch_UI.cc RunNextMove;
    // crouched and prone ones keep their stance), and the mouse double click follows (its click a frame after the first mouse move).
    function doubleClick(x, y){
      var steps = [['mousemove', 0], ['mousedown', 1], ['mouseup', 0], ['mousedown', 1], ['mouseup', 0]];
      var M = window.Module;
      if (M && typeof M._ja2_run_next === 'function') M._ja2_run_next();
      (function next(i){
        mouseAt(steps[i][0], steps[i][1], x, y);
        if (i + 1 < steps.length) afterFrames(function(){ next(i + 1); }, STEP_MS, 1);
      })(0);
    }

    // The right button: the pointer goes there at once, the button down when the finger lifts or has rested
    // RIGHT_MS, and up a frame after the lift. Then taps are left clicks again.
    function startRight(e, t){
      var h = g = { mode:'right', id:t.identifier, t0:e.timeStamp, at:performance.now(), x0:t.clientX, y0:t.clientY, x:t.clientX, y:t.clientY, pressed:false, right:true };
      mouseAt('mousemove', 0, h.x0, h.y0);
      rested(function(){ if (g === h && !h.ended) pressRight(h); }, RIGHT_MS);
    }
    function pressRight(h){
      if (h.pressed) return;
      h.pressed = true;
      mouseAt('mousedown', 2, h.x0, h.y0, 2);
    }
    function onRightTouch(e){
      swallow(e);
      var h = g, t = null;
      if (e.type === 'touchstart'){ if (!h.pressed && !h.ended && e.touches.length > 1) startPan(e); return; }
      for (var i = 0; i < e.changedTouches.length; i++) if (e.changedTouches[i].identifier === h.id) t = e.changedTouches[i];
      if (!t || h.ended) return;
      h.x = t.clientX; h.y = t.clientY;
      if (e.type === 'touchmove'){ if (h.pressed) mouseAt('mousemove', 2, h.x, h.y); return; }
      if (e.type === 'touchcancel' && !h.pressed){ g = null; return; }
      h.ended = true;
      note('right click ' + Math.round(e.timeStamp - h.t0) + ' ms');
      afterFrames(function(){
        pressRight(h);
        // Up right after the one frame that saw it: 300 ms on, the engine takes it for a held button and
        // opens the menu, and three slow frames can last that long.
        afterFrames(function(){
          mouseAt('mouseup', 0, h.x, h.y, 2);
          if (g === h) g = null;
          clicks.set(false);
        }, 16, 1);
      }, Math.max(0, STEP_MS - (performance.now() - h.at)));
    }

    // A first finger off the battlefield: to the game after TWO_MS, or when it moves or lifts.
    function startEarly(e, t){
      var h = g = { mode:'early', id:t.identifier, start:e, t0:e.timeStamp, x0:t.clientX, y0:t.clientY };
      later(function(){ if (g === h){ g = null; pass(h); } }, TWO_MS);
    }
    function pass(h){ passAll = true; passedAt = performance.now(); passedFrame = window.__ja2Frame; replay(h.start); }
    function onEarlyTouch(e){
      var h = g, t = e.changedTouches[0];
      if (e.type === 'touchstart'){ swallow(e); startPan(e); return; }
      if (e.type === 'touchmove'){
        if (near(t.clientX, t.clientY, h.x0, h.y0, MOVE_SLOP)){ swallow(e); return; }
        g = null; pass(h);                           // and this move right after it
        return;
      }
      swallow(e); g = null;
      if (e.type === 'touchcancel') return;
      replay(h.start);
      afterFrames(function(){ replay(e); }, TAP_UP_MS, 2);
    }

    // The tap as usual, with the engine's long press armed between its down and its up, so the up does
    // what a long press means there (Touch_UI.cc). It runs when LONG_MS is up, with the finger still
    // down: the menu shows at once, and the real lift later is ignored (mode 'wait').
    function longPress(h){
      replay(h.start);
      var M = window.Module;
      var up = new TouchEvent('touchend', { bubbles:true, cancelable:true, changedTouches:h.start.changedTouches,
                                            touches:[], targetTouches:[] });
      afterFrames(function(){
        // Right before the up, not earlier: the engine forgets it after 1 s (LONG_PRESS_TIMEOUT), and frames can be slow.
        if (M && typeof M._ja2_long_press === 'function') M._ja2_long_press();
        replay(up);
      }, TAP_UP_MS, 2);
    }

    // from: where each finger was when it joined; moved: one went past MOVE_SLOP - until then it may
    // still be a two-finger tap, and the map stays put. Two fingers move what is shown while zoomed, and
    // scroll the map with what is left at the frame's edge (or at 1x). (No pinch: it took over a long two-
    // finger drag once the fingers' distance had drifted by 8 %, and the map stopped scrolling. The zoom
    // has its + and - buttons now, page/layout.js.)
    function startPan(e){
      if (zoomCtl) zoomCtl.stop();
      var t0 = g ? g.t0 : e.timeStamp;              // held back so far: since the first finger
      var m = midpoint(e.touches);
      g = { mode:'pan', mx:m.x, my:m.y, ids:m.ids, t0:t0, x0:m.x, y0:m.y, from:{}, fingers:e.touches.length, moved:false };
      for (var i = 0; i < e.touches.length; i++) g.from[e.touches[i].identifier] = [e.touches[i].clientX, e.touches[i].clientY];
      last = null;
    }
    function onPanTouch(e){
      swallow(e);
      for (var i = 0; i < e.changedTouches.length; i++){
        var t = e.changedTouches[i], p = g.from[t.identifier];
        if (e.type === 'touchstart') g.from[t.identifier] = [t.clientX, t.clientY];
        else if (p && !near(t.clientX, t.clientY, p[0], p[1], MOVE_SLOP)) g.moved = true;
      }
      g.fingers = Math.max(g.fingers, e.touches.length);
      if (e.touches.length === 0){
        var h = g; g = null;
        if (e.type === 'touchend' && !h.moved && h.fingers === 2 && e.timeStamp - h.t0 <= TAP2_MS){
          if (sideAt) clicks.toggle(sideAt.x, sideAt.y); else clicks.toggle(h.x0, h.y0);
          note('two-finger tap: ' + (clicks.right() ? 'right' : 'left') + ' click');
        }
        return;
      }
      var m = midpoint(e.touches), Z = window.__ja2Zoom;
      if (e.type === 'touchmove' && m.ids === g.ids && g.moved && window.__ja2Screen === GAME_SCREEN){
        var rest = Z ? Z.pan(m.x - g.mx, m.y - g.my) : [m.x - g.mx, m.y - g.my];
        scroller.add(-rest[0], -rest[1]);
      } else if (e.type === 'touchmove' && m.ids === g.ids) return;   // the first move past the slop catches up from here
      g.mx = m.x; g.my = m.y; g.ids = m.ids;        // a finger came or went: no jump, just a new midpoint
    }

    function onTouch(e){
      if (replaying.has(e) || original.on()) return;   // our own replay, or Stracciatella's controls: SDL gets it
      if (e.target && e.target.id === 'ja2-side'){ if (e.type === 'touchstart') sideAt = midpoint(e.touches); return; }
      if (e.isTrusted) sideAt = null;
      if (passAll){
        if (e.type !== 'touchstart' && e.touches.length === 0) passAll = false;
        // The finger lifted right after TWO_MS: the engine needs a frame between the two.
        var wait = passedAt + TAP_UP_MS - performance.now();
        if (e.type === 'touchend' && (wait > 0 || window.__ja2Frame - passedFrame < 2)){ swallow(e); afterFrames(function(){ replay(e); }, Math.max(0, wait), 2); }
        return;
      }
      if (g && g.mode === 'pan'){ onPanTouch(e); return; }
      if (g && g.mode === 'right'){ onRightTouch(e); return; }
      if (g && g.mode === 'early'){ onEarlyTouch(e); return; }
      var i, t = null;

      if (e.type === 'touchstart'){
        if (g){
          if (g.mode === 'hold'){ swallow(e); startPan(e); return; }   // second finger
          note('touch ignored: gesture ' + g.mode + ' not finished');
          swallow(e); return;                             // mid-drag or waiting: extra fingers are ignored
        }
        t = e.changedTouches[0];
        // A touch the page moved here from the panel's own canvas (page/side-panel.js, finger) is never on the battlefield,
        // though the inventory panel reaches 20 px higher than the other one.
        var field = e.target === canvas && window.__ja2Screen === GAME_SCREEN && t.identifier < PANEL_IDS && onBattlefield(t.clientX, t.clientY);
        if (e.target === canvas && clicks.right() && e.touches.length === 1 && !scroller.active()){
          swallow(e); last = null;
          if (zoomCtl && field) zoomCtl.hold();
          startRight(e, t);
          return;
        }
        if (!field){
          last = null;
          if (e.target !== canvas || !clicks.here() || onTouchMenu(t.clientX, t.clientY)){ passAll = true; return; }
          swallow(e);
          if (e.touches.length > 1) startPan(e); else startEarly(e, t);
          return;
        }
        swallow(e);
        if (zoomCtl) zoomCtl.hold();                   // zoomed out for a quote: stays so
        if (scroller.active()){ note('touch ignored: map still scrolling'); g = { mode:'wait', id:t.identifier }; return; }   // map still scrolling: ignored
        if (e.touches.length > 1){ startPan(e); return; }
        // second: the first tap of a double tap, {x, y}, or null.
        var second = !!last && e.timeStamp - last.t <= TAP_MS && near(t.clientX, t.clientY, last.x, last.y, TAP_SLOP) ? last : null;
        // On two mercs side by side it is a tap on each: with small figures (an iPhone) they are closer than TAP_SLOP.
        var m1 = second && mercAt(second.x, second.y), m2 = second && mercAt(t.clientX, t.clientY);
        if (m1 && m2 && m1.id !== m2.id) second = null;
        var held = g = { mode:'hold', id:t.identifier, start:e, t0:e.timeStamp, x0:t.clientX, y0:t.clientY, x:t.clientX, y:t.clientY,
              second:second, pressed:false, dragging:false, ended:false };
        rested(function(){
          if (g !== held || held.mode !== 'hold') return;
          held.mode = 'wait'; held.long = true; ring(held.x0, held.y0); longPress(held);   // the lift only ends the gesture
        }, LONG_MS);
        last = null;
        return;
      }

      if (!g) return;
      for (i = 0; i < e.changedTouches.length; i++) if (e.changedTouches[i].identifier === g.id) t = e.changedTouches[i];
      swallow(e);
      if (!t) return;                                // another finger we already ignore
      g.x = t.clientX; g.y = t.clientY;

      if (g.mode === 'wait'){                        // finger rests or lifts
        if (e.type !== 'touchmove'){ if (g.long) note('long press lifted after ' + Math.round(e.timeStamp - g.t0) + ' ms'); g = null; }
        return;
      }
      if (e.type === 'touchmove'){
        if (g.mode === 'hold' && !near(g.x, g.y, g.x0, g.y0, MOVE_SLOP)) startDrag();
        else if (g.dragging) dragTo('mousemove', 1);
        return;
      }

      // touchend / touchcancel
      if (g.mode === 'drag'){
        g.ended = true;
        if (g.dragging){ dragTo('mousemove', 1); afterFrames(endDrag, STEP_MS); }
        return;
      }
      var h = g; g = null;
      if (e.type === 'touchcancel') return;          // the engine never saw it - nothing to undo
      // Rested for a long press, but lifted before the frame that was to begin it: the lift arrived late (rested, above).
      if (e.timeStamp - h.t0 >= LONG_MS){
        note('long press at the lift, after ' + Math.round(e.timeStamp - h.t0) + ' ms');
        ring(h.x0, h.y0); longPress(h);
        return;
      }
      // How long the finger rested, for the flight recorder: plain taps close to LONG_MS mean the long press
      // takes taps that were meant as taps (decisions/2026-12-29-tap-durations-in-flight-recorder.md).
      note((h.second ? 'double tap ' : 'tap ') + Math.round(e.timeStamp - h.t0) + ' ms');
      var gs = window.__ja2GameState;
      // On a shot's or an action's target (wire cutters on a fence, a first aid kit, a tool kit, a bomb) a second tap
      // is a plain tap: the engine's second tap does it (Touch_UI.cc), the shot is fired with the menu's Do, never by
      // a double click, and running means nothing there.
      // On a vehicle too: the second tap gets the merc in, and the double click's second one would send him to the
      // vehicle's own tile instead.
      // The double click goes where the first tap was, whose target the player saw and touchTarget describes: the
      // second may land up to TAP_SLOP beside it, on the next tile or an enemy's sprite, where the click would fire.
      var target = gs && gs.touchTarget;
      if (h.second && target !== 'shoot' && target !== 'action' && target !== 'vehicle'){ doubleClick(h.second.x, h.second.y); return; }
      replay(h.start);                               // plain tap
      afterFrames(function(){ replay(e); }, TAP_UP_MS, 2);
      last = { t:h.t0, x:h.x0, y:h.y0 };
    }

    if (touch && canvas){
      ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function(type){
        on(window, type, onTouch, { capture:true, passive:false });
      });
      // Don't leave the engine with a left button held down by a half-replayed drag.
      cleanups.push(function(){ if (g && g.pressed) mouseAt('mouseup', 0, g.x, g.y, g.right ? 2 : 0); g = null; });
    }
  })();

  // Quick save and quick load, as Alt+S and Alt+L on a desktop (decisions/2026-12-20-quick-save-buttons.md).
  // The engine's hooks check what those keys check and run at the end of the frame; the game state says
  // when each is possible (canSave, canLoad). Loading throws the game in progress away, so the first tap
  // only asks ("Load?") and a second within 3 s loads. While it asks, "Restart" stands over it (on the map below it): that loads
  // the whole app again and then the quick save, for a game that is stuck (page/options.js, window.__ja2Restart).
  // So Load stays tappable while the engine refuses a quick load (dim), and then offers only the restart.
  var quick = (function(){
    var SCREENS = [GAME_SCREEN, 9];                  // MAP_SCREEN
    var FILE = '/userdata/.ja2/SavedGames/QuickSave.sav';
    var box = add(document.createElement('div'), rightCol);
    box.id = 'ja2-quick'; box.hidden = true;
    var icon = function(d){ return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; };
    box.innerHTML =
      '<button type="button" data-act="save" title="Quick save">' + icon('<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>') + '<span>Save</span></button>' +
      '<button type="button" data-act="load" title="Quick load">' + icon('<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4 4v4h4"/>') + '<span>Load</span></button>' +
      '<button type="button" data-act="restart" title="Restart the app, then load the quick save" hidden>' + icon('<path d="M12 3v8"/><path d="M6.3 6.8a8 8 0 1 0 11.4 0"/>') + '<span>Restart</span></button>';
    var saveBtn = box.children[0], loadBtn = box.children[1], restartBtn = box.children[2], armTimer = 0, watch = 0;
    function toast(msg, kind){ if (window.__ja2Toast) window.__ja2Toast(msg, kind); }
    function mtime(){ try { return window.FS.stat(FILE).mtime.getTime(); } catch(e){ return 0; } }
    function disarm(){ cancel(armTimer); loadBtn.classList.remove('arm'); loadBtn.lastChild.textContent = 'Load'; restartBtn.hidden = true; }
    function save(){
      var M = window.Module, before = mtime(), t0 = Date.now();
      if (!M._ja2_quick_save()){ toast('Quick save is not possible right now'); return; }
      cancel(watch);
      (function wait(){
        watch = later(function(){
          if (mtime() > before){ toast('Game saved (quick save)'); update(); }
          else if (Date.now() - t0 < 15000) wait();
          else toast('The quick save did not finish', 'err');
        }, 250);
      })();
    }
    function load(){
      if (!loadBtn.classList.contains('arm')){
        cancel(armTimer);
        if (loadBtn.classList.contains('dim')) toast('Quick load is not possible right now');
        else { loadBtn.classList.add('arm'); loadBtn.lastChild.textContent = 'Load?'; }
        restartBtn.hidden = typeof window.__ja2Restart !== 'function';
        armTimer = later(disarm, 3000);
        return;
      }
      disarm();
      var r = window.Module._ja2_quick_load();
      if (r === 2) toast('The quick save is incomplete and cannot be loaded. Load another savegame from the main menu', 'err');
      else if (r) toast('Loading the quick save…');
      else toast('Quick load is not possible right now');
    }
    function update(){
      var M = window.Module, st = window.__ja2GameState;
      var show = touch && !!canvas && window.__ja2Booted && SCREENS.indexOf(window.__ja2Screen) >= 0 &&
                 !!M && typeof M._ja2_quick_save === 'function';
      // In the dock's bar on the battlefield, at the top right on the map.
      var col = window.__ja2Screen === GAME_SCREEN ? bar : rightCol;
      if (box.parentNode !== col){ if (col === rightCol) col.insertBefore(box, col.firstChild); else col.appendChild(box); }
      box.hidden = !show;
      if (!show){ disarm(); return; }
      saveBtn.disabled = !(st && st.canSave);
      loadBtn.disabled = !mtime();
      loadBtn.classList.toggle('dim', !(st && st.canLoad));
      if (loadBtn.disabled) disarm();
    }
    on(box, 'click', function(e){
      e.stopPropagation();
      var b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b === restartBtn){ cancel(armTimer); restartBtn.lastChild.textContent = 'Restarting…'; window.__ja2Restart('button'); }
      else if (b === saveBtn) save(); else load();
    });
    ['mousedown', 'mouseup'].forEach(function(t){ on(box, t, function(e){ e.stopPropagation(); }); });   // SDL listens on document
    return { update: update };
  })();

  // Zoom slider for the battlefield (decisions/2026-12-20-zoom-buttons.md): a vertical track, 1x at the
  // bottom and ZOOM_MAX at the top, around the middle of what is shown. A touch on the track glides to that
  // level, then the handle follows the finger; the bottom end snaps to 1x. It only drives
  // window.__ja2Zoom (page/layout.js: by(), level()), so ?dev reloads it with this file.
  var zoomCtl = (function(){
    var ZOOM_MAX = 2.5, ZOOM_MS = 200, SNAP = 1.06, PAD = 18;
    var old = document.getElementById('ja2-zoom');                 // the buttons of an older index.html
    if (old) old.remove();
    var box = add(document.createElement('div'));
    box.id = 'ja2-zoom'; box.hidden = true; box.title = 'Zoom';
    box.innerHTML = '<div class="rail"><div class="fill"></div></div><div class="knob"></div>';
    var fill = box.querySelector('.fill'), knob = box.querySelector('.knob'), glide = 0, drag = null;
    var talking = false, saved = null, touched = false;     // zoomed out while someone speaks: what to put back
    function Z(){ return window.__ja2Zoom; }
    function stopGlide(){ if (glide){ cancelAnimationFrame(glide); glide = 0; } }
    // The fingers (the slider, two fingers moving the view) take over: nothing is put back after a speech.
    function stop(){ stopGlide(); touched = true; }
    cleanups.push(stopGlide);
    // Zoom to z around the middle of the battlefield as shown.
    function setLevel(z){
      var zm = Z(), v = window.__ja2View;
      if (!zm || !v) return;
      z = Math.max(1, Math.min(ZOOM_MAX, z));
      if (z < SNAP) z = 1;
      zm.by(z / zm.level(), v.left + v.width / 2, v.top + v.height / 2);
    }
    function glideTo(zt){
      var zm = Z();
      if (!zm) return;
      stopGlide();
      var z0 = zm.level(), t0 = performance.now();
      (function frame(now){
        if (dead) return;
        var k = Math.min(1, ((now || performance.now()) - t0) / ZOOM_MS);
        setLevel(z0 + (zt - z0) * (1 - Math.pow(1 - k, 3)));
        glide = k < 1 ? requestAnimationFrame(frame) : 0;
      })(t0);
    }
    // Glide the zoom and what is shown to t = {z, ox, oy}.
    function glideView(t){
      var zm = Z();
      if (!zm) return;
      stopGlide();
      var a = zm.get(), t0 = performance.now();
      (function frame(now){
        if (dead) return;
        var k = Math.min(1, ((now || performance.now()) - t0) / ZOOM_MS), e = 1 - Math.pow(1 - k, 3);
        zm.set(a.z + (t.z - a.z) * e, a.ox + (t.ox - a.ox) * e, a.oy + (t.oy - a.oy) * e);
        glide = k < 1 ? requestAnimationFrame(frame) : 0;
      })(t0);
    }
    // The speech box and its subtitles are drawn at fixed places of the frame, which a zoomed view does not
    // show: zoom out while the game state says someone talks (engine patches 0016, 0020), and back afterwards.
    // Always for a talk panel; for a quote only with subtitles on and not in turn-based combat, where the calls
    // are short and many and the player is busy with the battle. An engine before 9df9ea48e1b3 says true for both.
    function speaks(st){
      if (!st || !st.talking) return false;
      if (st.talking === true || st.talking === 'panel') return true;
      return !!st.subtitles && !st.battle;
    }
    // A finger on the battlefield while zoomed out for a quote: the player acts on what is shown now, so nothing
    // is put back afterwards (a target tapped at 1x would move away from under the next tap). Taps on a talk panel
    // do not count.
    function hold(){
      var st = window.__ja2GameState;
      if (talking && !(st && st.talking === 'panel')) touched = true;
    }
    function speech(){
      var st = window.__ja2GameState, now = speaks(st), zm = Z();
      if (now === talking || !zm) return;
      talking = now;
      if (now){
        saved = zm.level() > 1 ? zm.get() : null; touched = false;
        if (saved) glideView({ z: 1, ox: 0, oy: 0 });
      } else if (saved){
        if (!touched) glideView(saved);
        saved = null;
      }
    }
    function levelAt(clientY){
      var r = box.getBoundingClientRect(), f = 1 - (clientY - r.top - PAD) / Math.max(1, r.height - 2 * PAD);
      return 1 + (ZOOM_MAX - 1) * Math.max(0, Math.min(1, f));
    }
    function update(){
      speech();
      var zm = Z(), v = window.__ja2View;
      var show = !!canvas && window.__ja2Booted && window.__ja2Screen === GAME_SCREEN && !!zm && !!v;
      box.hidden = !show;
      if (!show) return;
      box.style.width = dockCtl ? dockCtl.width() : '';     // a column of the bar's buttons
      placeCorner(box, 'right', dockCtl ? dockCtl.keep() : null, 0);
      var f = (zm.level() - 1) / (ZOOM_MAX - 1), h = box.clientHeight - 2 * PAD;
      knob.style.bottom = (PAD + f * h) + 'px';
      fill.style.height = (f * 100) + '%';
    }
    function down(e){
      e.preventDefault(); e.stopPropagation();
      drag = e.pointerId;
      try { box.setPointerCapture(e.pointerId); } catch(err){}
      touched = true;
      glideTo(levelAt(e.clientY));
    }
    function move(e){
      if (drag !== e.pointerId) return;
      e.preventDefault();
      stopGlide();
      setLevel(levelAt(e.clientY));
    }
    function up(e){ if (drag === e.pointerId) drag = null; }
    on(box, 'pointerdown', down);
    on(box, 'pointermove', move);
    on(box, 'pointerup', up);
    on(box, 'pointercancel', up);
    ['mousedown', 'mouseup', 'touchstart', 'touchend'].forEach(function(t){ on(box, t, function(e){ e.stopPropagation(); }); });   // SDL listens on document
    return { update: update, stop: stop, hold: hold };
  })();

  // Stance and stealth for the mercs selected, as the engine's keys do (Turn_Based_Input.cc): S stands, C
  // crouches, P lies down, Z toggles stealth - for every merc of a rubber band selection, else for the
  // one selected. The page presses the key, so a change in the engine's keys needs no change here.
  var stanceCtl = (function(){
    var LETTERS = { s:[83, 'KeyS'], c:[67, 'KeyC'], p:[80, 'KeyP'], z:[90, 'KeyZ'] };
    var box = add(document.createElement('div'), bar);
    box.id = 'ja2-stance'; box.hidden = true;
    // Cut out of the movement menu's screenshot (decisions/2026-12-20-stance-buttons.md), with their pixel sizes.
    var ICON = {
      stand:  ['data:,', 13, 18],
      crouch: ['data:,', 14, 14],
      prone:  ['data:,', 18, 9]
    };
    function icon(n){ var d = ICON[n]; return '<img src="' + d[0] + '" style="--w:' + d[1] + ';--h:' + d[2] + '" alt="">'; }
    box.innerHTML =
      '<button type="button" data-key="s" title="Stand up (S)" aria-label="Stand up">' + icon('stand') + '</button>' +
      '<button type="button" data-key="c" title="Crouch (C)" aria-label="Crouch">' + icon('crouch') + '</button>' +
      '<button type="button" data-key="p" title="Lie down (P)" aria-label="Lie down">' + icon('prone') + '</button>' +
      '<button type="button" data-key="z" title="Toggle stealth (Z)" aria-label="Toggle stealth">Sneak</button>';
    function press(k){
      var d = LETTERS[k];
      function ev(type){
        canvas.dispatchEvent(new KeyboardEvent(type, { key:k, code:d[1], keyCode:d[0], which:d[0], bubbles:true, cancelable:true }));
      }
      ev('keydown');
      later(function(){ ev('keyup'); }, STEP_MS);
    }
    function update(){
      box.hidden = !(touch && !!canvas && window.__ja2Booted && window.__ja2Screen === GAME_SCREEN);
    }
    on(box, 'click', function(e){
      e.stopPropagation();
      var b = e.target.closest('button');
      if (b) press(b.getAttribute('data-key'));
    });
    ['mousedown', 'mouseup', 'touchstart', 'touchend'].forEach(function(t){ on(box, t, function(e){ e.stopPropagation(); }); });   // SDL listens on document
    return { update: update };
  })();

  // More of the engine's own keys as buttons, in the dock's bar (Turn_Based_Input.cc; decisions/
  // 2026-12-29-dock-right-messages-lifted.md): Tab = the click level (roof or ground), Space = the next
  // merc, B = the fire mode, E = face the next visible enemy, D = end the turn (in combat, on the
  // player's turn). Solo keeps only the active merc of a multi-selection (ja2_select, engine patch 0030).
  var keysCtl = (function(){
    var TKEYS = { tab:['Tab', 9, 'Tab'], space:[' ', 32, 'Space'], b:['b', 66, 'KeyB'], e:['e', 69, 'KeyE'], d:['d', 68, 'KeyD'] };
    var box = add(document.createElement('div'), bar);
    box.id = 'ja2-keys'; box.hidden = true;
    box.innerHTML =
      '<button type="button" data-key="tab" title="Click level: roof or ground (Tab)">Level</button>' +
      '<button type="button" data-key="space" title="Next merc (Space)">Next</button>' +
      '<button type="button" data-key="b" title="Fire mode: single shot or burst (B)">Burst</button>' +
      '<button type="button" data-key="e" title="Face the next visible enemy (E)">Enemy</button>' +
      '<button type="button" data-act="solo" title="Keep only the active merc selected">Solo</button>' +
      '<button type="button" data-key="d" title="End the turn (D)">Done</button>';
    var solo = box.querySelector('[data-act=solo]'), done = box.querySelector('[data-key=d]');
    function press(d){
      function ev(type){
        canvas.dispatchEvent(new KeyboardEvent(type, { key:d[0], code:d[2], keyCode:d[1], which:d[1], bubbles:true, cancelable:true }));
      }
      ev('keydown');
      later(function(){ ev('keyup'); }, STEP_MS);
    }
    function update(){
      var st = window.__ja2GameState;
      var show = touch && !!canvas && window.__ja2Booted && window.__ja2Screen === GAME_SCREEN;
      box.hidden = !show;
      if (!show) return;
      done.disabled = !(st && st.battle && st.ourTurn);
      var multi = st && st.mercs ? st.mercs.filter(function(m){ return m.multi; }).length : 0;
      solo.disabled = multi < 2 || !window.Module || typeof window.Module._ja2_select !== 'function';
    }
    on(box, 'click', function(e){
      e.stopPropagation();
      var b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b === solo) window.Module._ja2_select(-1, 1);
      else press(TKEYS[b.getAttribute('data-key')]);
    });
    ['mousedown', 'mouseup', 'touchstart', 'touchend'].forEach(function(t){ on(box, t, function(e){ e.stopPropagation(); }); });   // SDL listens on document
    return { update: update };
  })();

  // Muted mercs. The mute button is a small one beside the portrait, in the panel that is always up, and the
  // savegame keeps it: a merc muted by a stray tap answers to nothing from then on, and nothing says why. So
  // whoever of the selected is muted is named here, and a tap lets them speak again (ja2_mute, engine patch
  // 0034). decisions/2026-12-29-silent-mercs.md.
  var MUTE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">' +
             '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>';
  var mutedCtl = (function(){
    var drawn = '', ids = [];
    function update(){
      var st = window.__ja2GameState, M = window.Module;
      var list = window.__ja2Screen === GAME_SCREEN && window.__ja2Booted && st && st.mercs && M && typeof M._ja2_mute === 'function'
        ? st.mercs.filter(function(m){ return m.mute && (m.sel || m.multi); }) : [];
      var names = list.map(function(m){ return m.name; }).join(', ');
      if (names === drawn) return;
      drawn = names;
      ids = list.map(function(m){ return m.id; });
      mutedBox.hidden = !names;
      mutedBox.innerHTML = '<i>' + MUTE + '</i><span></span>';
      mutedBox.querySelector('span').innerHTML = '<span></span> · <b>Unmute</b>';
      mutedBox.querySelector('span span').textContent = names + (list.length > 1 ? ' are muted' : ' is muted');
      mutedBox.title = 'Muted mercs answer to nothing. Tap to let them speak again';
    }
    on(mutedBox, 'click', function(e){
      e.stopPropagation(); mutedBox.blur();
      ids.forEach(function(id){ try { window.Module._ja2_mute(id, 0); } catch(err){} });
    });
    ['mousedown', 'mouseup', 'touchstart', 'touchend'].forEach(function(t){ on(mutedBox, t, function(e){ e.stopPropagation(); }); });   // SDL listens on document
    return { update: update };
  })();

  // The avatar chips: who is in the multi-selection, side by side above the bar, the active merc in
  // gold. A tap makes that merc the active one and keeps the selection (ja2_select). The
  // portraits come from the engine (ja2_face); without one the chip shows the name alone.
  var avatarCtl = (function(){
    var drawn = '', faces = {};
    function face(id){
      var M = window.Module;
      if (!faces[id] && M && typeof M._ja2_face === 'function' && M._ja2_face(id)) faces[id] = new ImageData(window.__ja2Face, 48, 43);
      return faces[id];
    }
    function update(){
      var st = window.__ja2GameState;
      var list = touch && window.__ja2Screen === GAME_SCREEN && window.__ja2Booted && st && st.mercs
        ? st.mercs.filter(function(m){ return m.multi; }) : [];
      if (list.length < 2) list = [];
      var key = JSON.stringify(list.map(function(m){ return [m.id, m.sel, m.name, m.mute]; }));
      if (key === drawn) return;
      drawn = key;
      avatarBox.hidden = !list.length;
      avatarBox.textContent = '';
      list.forEach(function(m){
        var b = document.createElement('button');
        b.type = 'button'; b.title = m.name; b.setAttribute('data-id', m.id);
        if (m.sel) b.className = 'on';
        var f = face(m.id);
        if (f){
          var c = document.createElement('canvas');
          c.width = 48; c.height = 43;
          c.getContext('2d').putImageData(f, 0, 0);
          b.appendChild(c);
        }
        var s = document.createElement('span');
        s.textContent = m.name;
        b.appendChild(s);
        if (m.mute){
          var q = document.createElement('i');
          q.className = 'mute'; q.innerHTML = MUTE;
          b.appendChild(q); b.title += ' (muted)';
        }
        avatarBox.appendChild(b);
      });
    }
    on(avatarBox, 'click', function(e){
      e.stopPropagation();
      var b = e.target.closest('button'), M = window.Module;
      if (b && M && typeof M._ja2_select === 'function') M._ja2_select(+b.getAttribute('data-id'), 0);
    });
    ['mousedown', 'mouseup', 'touchstart', 'touchend'].forEach(function(t){ on(avatarBox, t, function(e){ e.stopPropagation(); }); });   // SDL listens on document
    return { update: update };
  })();

  // One merc's inventory stays in view (the selected merc's inventory at the dock): whenever the
  // selection changes while the team panel is up, the page asks the engine for the single-merc panel
  // (ja2_panel, engine patch 0030), and that panel follows the selection by itself. A player who
  // opens the team panel himself keeps it until he selects someone else. Nothing happens with
  // Stracciatella's original controls, with an engine without ja2_panel, while someone talks or
  // while the touch menu is up.
  var panelCtl = (function(){
    var lastSel = null;
    function update(){
      var st = window.__ja2GameState, M = window.Module;
      if (!touch || window.__ja2Screen !== GAME_SCREEN || !st || !st.mercs || original.on()){ lastSel = null; return; }
      var sel = st.mercs.filter(function(m){ return m.sel; }).map(function(m){ return m.id; }).join();
      if (!sel) return;
      if (sel !== lastSel && st.panel === 'team' && !st.talking && !st.touchMenu &&
          M && typeof M._ja2_panel === 'function') M._ja2_panel(1);
      lastSel = sel;
    }
    return { update: update };
  })();

  // The dock's button box at the panel strip (view.dock, page/layout.js): right-aligned above the
  // strip, below it when the dock is at the top. Without a strip (the iPhone's side panel column,
  // ?overlay=0) in the battlefield's bottom right corner, above what is to keep clear. The engine's
  // bottom left messages ("not enough action points") draw above whatever of ours covers their lines:
  // ja2_messages_up (engine patch 0030), from the real layout, so they stay readable.
  var dockCtl = (function(){
    var lastLift = -1, kept = [], said = '';
    var msgs = add(document.createElement('div')); msgs.id = 'ja2-msgs'; msgs.hidden = true;
    function rect(el){ var r = el.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; }
    // How wide a button is, for a bar of at most this width.
    function fit(width){
      var n = Array.prototype.filter.call(bar.querySelectorAll('button'), function(b){ return !b.hidden && !b.parentNode.hidden && b.dataset.act !== 'restart'; }).length;
      var one = n > 0 && width / n >= 44;
      tools.style.maxWidth = width + 'px';
      tools.style.setProperty('--bw', (one ? Math.min(48, Math.floor(width / n * 100) / 100) : 48) + 'px');
      bar.classList.toggle('two', !one);
    }
    function update(){
      var v = window.__ja2View, vw = window.innerWidth, vh = window.innerHeight;
      var show = touch && !!canvas && window.__ja2Booted && window.__ja2Screen === GAME_SCREEN && !!v;
      tools.hidden = !show;
      kept = [];
      if (show){
        var d = v.dock;
        tools.classList.toggle('top', !!(d && d.top));
        if (d){
          tools.style.right = 'max(env(safe-area-inset-right), ' + Math.max(0, vw - (d.strip.left + d.strip.width)) + 'px)';
          fit(d.strip.width - (d.room || 0));
          if (d.top){ tools.style.top = (d.strip.top + d.strip.height) + 'px'; tools.style.bottom = 'auto'; }
          else { tools.style.bottom = (vh - d.strip.top) + 'px'; tools.style.top = 'auto'; }
        } else {
          fit(Math.max(280, Math.floor(Math.min(v.width, vw))));
          tools.style.top = 'auto';
          placeCorner(tools, 'right', null, 0);
        }
        kept.push(rect(tools));
      }
      lift();
    }
    // The engine writes its messages from (2, height-150) up (Message.cc): lift them above the strip
    // and the button box where one of those covers the lines' band (the left 322 framebuffer px). While
    // the battlefield is zoomed in, that place is out of view: then the page writes them there.
    function lift(){
      var M = window.Module, v = window.__ja2View, st = window.__ja2GameState, zm = window.__ja2Zoom;
      msgs.hidden = true;
      if (!M || typeof M._ja2_messages_up !== 'function') return;
      var want = 0;
      if (window.__ja2Screen === GAME_SCREEN && v){
        var d = v.dock, bandR = v.left + 322 * v.scale, bottom = v.top + v.height, minTop = bottom;
        var boxes = [];
        if (d && !d.top) boxes.push(d.strip);
        if (!tools.hidden && !(d && d.top)) boxes.push(rect(tools));
        boxes.forEach(function(r){ if (r.left < bandR) minTop = Math.min(minTop, r.top); });
        // The lowest line 16 px above what covers it, counted in the frame's rows.
        want = Math.max(0, Math.min(400, Math.ceil(canvas.height - 150 - (minTop - v.top) / v.scale + 16)));
        if (zm && zm.level() > 1 && st && st.messages && st.messages.length){
          var text = st.messages.join('\n');
          if (text !== said){
            said = text; msgs.textContent = '';
            st.messages.forEach(function(m){ msgs.appendChild(document.createElement('div')).textContent = m; });
          }
          msgs.style.left = 'max(calc(env(safe-area-inset-left) + 4px), ' + (Math.max(0, v.left) + 4) + 'px)';
          msgs.style.bottom = (window.innerHeight - minTop + 8) + 'px';
          msgs.hidden = false;
        }
      }
      if (want !== lastLift){
        lastLift = want;
        try { M._ja2_messages_up(want); } catch(e){}
      }
    }
    cleanups.push(function(){
      var M = window.Module;
      if (lastLift > 0 && M && typeof M._ja2_messages_up === 'function') try { M._ja2_messages_up(0); } catch(e){}
    });
    return { update: update, keep: function(){ return kept; }, width: function(){ return tools.style.getPropertyValue('--bw'); } };
  })();

  window.__ja2Controls = {
    update: function(){
      original.tell(); keyboard.update(); quick.update(); clicks.update(); stanceCtl.update();
      keysCtl.update(); mutedCtl.update(); avatarCtl.update(); panelCtl.update(); dockCtl.update(); zoomCtl.update();
    },
    // The option on the options screen: Stracciatella's own touch controls (page/options.js, scaleSetting).
    touch: touch,
    original: function(v){ if (v !== undefined){ original.set(v); window.__ja2Controls.update(); } return original.on(); },
    destroy: function(){
      dead = true;
      timers.forEach(clearTimeout); timers.clear();
      cleanups.reverse().forEach(function(f){ try { f(); } catch(e){} });
      cleanups = [];
    }
  };
  // One update for everything: the state changes often while mercs walk, and each control looks only
  // at what is its own.
  on(window, 'ja2state', function(){ window.__ja2Controls.update(); });
  on(window, 'ja2view', function(){ window.__ja2Controls.update(); });
  window.__ja2Controls.update();
})();
