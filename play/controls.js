// SPDX-License-Identifier: GPL-3.0-or-later
// Part of ja2-web. Touch controls layered over the canvas - the engine is untouched.
//
// Module contract (index.html loads this with controlsHost, and with ?dev swaps it while the game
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
  var PANEL_W = 640;                       // framebuffer px: the panel, centred; black beside it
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
  // A point (CSS px) on the battlefield, but not on the engine's Do/Run/X menu. Engines that report
  // their state (window.__ja2GameState) say where the menu is, next to the finger; the prebuilt one
  // stacks up to four 32 px buttons at the viewport's bottom-right corner.
  function onBattlefield(x, y){
    var r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    var fx = (x - r.left) * canvas.width / r.width, fy = (y - r.top) * canvas.height / r.height;
    var bottom = canvas.height - PANEL_H;
    if (fy < 0 || fy >= bottom || fx < 0 || fx >= canvas.width) return false;
    var st = window.__ja2GameState;
    if (st){
      var m = st.touchMenu, pad = 8;
      return !(m && fx >= m.x - pad && fx < m.x + m.w + pad && fy >= m.y - pad && fy < m.y + m.h + pad);
    }
    return !(fx >= canvas.width - 40 && fy >= bottom - 4 * 32 - 8);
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
    '#ja2-pad{position:fixed;z-index:50;left:8px;top:8px;transform-origin:0 0;',
    ' width:120px;height:120px;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:none}',
    '#ja2-pad[hidden]{display:none}',
    '#ja2-pad button{position:absolute;width:40px;height:40px;padding:0;border-radius:8px;border:1px solid rgba(201,189,160,.35);',
    ' background:rgba(12,10,8,.55);color:#c9bda0;display:flex;align-items:center;justify-content:center;touch-action:none;',
    ' transition:background .12s ease,border-color .12s ease,color .12s ease}',
    '#ja2-pad button.on{background:rgba(198,154,82,.35);border-color:#c69a52;color:#f3e2bd}',
    '#ja2-pad button svg{width:22px;height:22px;display:block}',
    '#ja2-pad [data-key=ArrowUp]{left:40px;top:0}#ja2-pad [data-key=ArrowDown]{left:40px;top:80px}',
    '#ja2-pad [data-key=ArrowLeft]{left:0;top:40px}#ja2-pad [data-key=ArrowRight]{left:80px;top:40px}',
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
  // that frame takes. So a tap moves a set amount, taps add up, a jump lands where it should, and
  // the keys come up at the target. Near a map edge the engine refuses steps; those count anyway,
  // so it lets go in time.
  var scroller = (function(){
    var QX = 40, QY = 20;       // framebuffer px per step (ScrollSpeed with gubCurScrollSpeedID 1)
    var NEXT_MS = 20;           // NEXTSCROLL
    var CYCLE_MS = 1000 / 144;  // ja2_pump_frame runs a game cycle at most this often
    var FAST = 4;               // steps still to go from which Shift doubles them (fast adds only)
    var tx = 0, ty = 0;         // view movement wanted (framebuffer px, right/down positive)
    var sx = 0, sy = 0;         // steps taken towards it
    var hold = [0, 0];          // the pad's held direction: keep going that way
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
      if (hold[0] || hold[1]){
        var h = left();
        if (hold[0] && h[0] * hold[0] < 2) tx = (sx + 2 * hold[0]) * QX;
        if (hold[1] && h[1] * hold[1] < 2) ty = (sy + 2 * hold[1]) * QY;
      }
      var r = game ? left() : [0, 0], dx = Math.sign(r[0]), dy = Math.sign(r[1]);
      var fast = quick && !hold[0] && !hold[1] && Math.max(Math.abs(r[0]), Math.abs(r[1])) >= FAST &&
                 (!dx || Math.abs(r[0]) >= 2) && (!dy || Math.abs(r[1]) >= 2);
      key('ArrowLeft', dx < 0); key('ArrowRight', dx > 0); key('ArrowUp', dy < 0); key('ArrowDown', dy > 0);
      key('Shift', fast);
      if (!game){ phase = 0; if (!hold[0] && !hold[1]){ tx = ty = sx = sy = 0; quick = false; } return; }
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
      // n more whole steps along one axis (0 across, 1 up/down).
      steps: function(axis, n){ if (!hook()) return; if (axis) ty += n * QY; else tx += n * QX; },
      // Keep scrolling this way (-1/0/1 each) until hold(0, 0).
      hold: function(x, y){ if (hook()) hold = [x, y]; },
      // Stop where it is: drop what is still to go.
      stop: function(){ tx = sx * QX; ty = sy * QY; },
      active: function(){ var r = left(); return !!(r[0] || r[1] || hold[0] || hold[1] || Object.keys(down).length); }
    };
  })();

  // A ring at the finger: a gesture without a visible effect of its own was taken.
  function ring(x, y){
    var el = add(document.createElement('div'));
    el.className = 'ja2-ring'; el.style.left = x + 'px'; el.style.top = y + 'px';
    later(function(){ el.remove(); }, 500);
  }

  // Long press: the pressed spot scrolls to the middle.
  function jump(x, y){
    var b = battlefield();
    ring(x, y);
    scroller.add(x - b.cx, y - b.cy, { fast:true });
  }

  // Arrow pad (bottom left, in the black beside the panel), through the scroller: a press moves
  // TAP_STEPS tiles (so a tap moves exactly that, and taps add up); held past TAP_MS it keeps going,
  // like a held key after its first step, and letting go then stops right there.
  var pad = (function(){
    var TAP_MS = 150;           // shorter presses are taps: just their TAP_STEPS
    var TAP_STEPS = 3;          // tiles (scroll steps: 40 px across, 20 px up/down)
    var SIZE = 120, GAP = 10;   // CSS px
    var MIN_SIZE = 90;          // smaller won't do for thumbs: then above the panel instead
    var DIR = { ArrowLeft:[-1, 0], ArrowRight:[1, 0], ArrowUp:[0, -1], ArrowDown:[0, 1] };   // the view moves
    var el = add(document.createElement('div'));
    el.id = 'ja2-pad'; el.hidden = true;
    var CHEVRON = { ArrowUp:'M6 15l6-6 6 6', ArrowDown:'M6 9l6 6 6-6', ArrowLeft:'M15 6l-6 6 6 6', ArrowRight:'M9 6l6 6-6 6' };
    var LABEL = { ArrowUp:'Map up', ArrowDown:'Map down', ArrowLeft:'Map left', ArrowRight:'Map right' };
    var held = {};              // key → {id, timer, long}
    Object.keys(CHEVRON).forEach(function(key){
      var b = document.createElement('button');
      b.type = 'button'; b.dataset.key = key; b.setAttribute('aria-label', LABEL[key]); b.title = LABEL[key];
      b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + CHEVRON[key] + '"/></svg>';
      el.appendChild(b);
    });
    function button(key){ return el.querySelector('[data-key=' + key + ']'); }
    // The scroller keeps going the way of every button held past TAP_MS.
    function holding(){
      var x = 0, y = 0;
      Object.keys(held).forEach(function(key){ if (held[key].long){ x += DIR[key][0]; y += DIR[key][1]; } });
      scroller.hold(Math.sign(x), Math.sign(y));
    }
    function press(key, id){
      if (held[key]) return;
      var d = DIR[key];
      button(key).classList.add('on');
      scroller.steps(d[0] ? 0 : 1, (d[0] || d[1]) * TAP_STEPS);
      held[key] = { id:id, long:false, timer:later(function(){
        if (held[key]){ held[key].long = true; holding(); }
      }, TAP_MS) };
    }
    function release(key){
      var h = held[key];
      if (!h) return;
      delete held[key];
      button(key).classList.remove('on');
      cancel(h.timer);
      holding();
      if (h.long) scroller.stop();
    }
    // In the black left of the panel, shrunk to fit its height if need be; where there's too little
    // black (portrait) or no panel below (side panel), at the battlefield's bottom left - clear of the
    // Do/Run/X column either way.
    function place(){
      var r = canvas.getBoundingClientRect(), b = battlefield(), k = r.width ? canvas.width / r.width : 1;
      var strip = PANEL_H / k, side = (canvas.width - PANEL_W) / 2 / k;   // CSS px
      var size = Math.min(SIZE, strip - GAP, side - 2 * GAP), top;
      if (window.__ja2SidePanel && window.__ja2SidePanel.active()) size = 0;
      if (size >= MIN_SIZE) top = b.top + b.height + (strip - size) / 2;
      else { size = SIZE; top = b.top + b.height - SIZE - GAP; }
      el.style.transform = size < SIZE ? 'scale(' + (size / SIZE).toFixed(3) + ')' : '';
      el.style.left = 'max(calc(env(safe-area-inset-left) + ' + GAP + 'px), ' + Math.round(b.left + GAP) + 'px)';
      el.style.top = Math.round(top) + 'px';
    }
    on(window, 'resize', function(){ later(place, 100); });
    function onPadTouch(e){
      // Our own: neither SDL (whatever its listener target) nor a click may follow.
      e.preventDefault(); e.stopPropagation();
      if (e.type === 'touchmove') return;
      for (var i = 0; i < e.changedTouches.length; i++){
        var t = e.changedTouches[i];
        if (e.type === 'touchstart'){
          var btn = t.target.closest && t.target.closest('button');
          if (btn) press(btn.dataset.key, t.identifier);
        } else {
          Object.keys(held).forEach(function(key){
            if (held[key].id === t.identifier) release(key);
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
        else { place(); later(place, 100); }      // after the page has laid the canvas out anew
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
  //                  (select merc, plot the path, Do/Run/X menu - all unchanged)
  //  • drag        → mouse drag: the engine's rubber band selects several mercs. Real time only:
  //                  Real_Time_Input.cc keeps the rubber band in the mouse path.
  //  • double tap  → mouse double click: sets fUIMovementFast, so standing mercs run, crouched or
  //                  prone ones keep their stance (the Run button / R key would stand them up), and a
  //                  multi-selection runs together. Also in turn-based combat, where like a mouse
  //                  double click it moves at once - and on an enemy it fires.
  //  • long press  → the spot scrolls to the middle (jump; the engine's own long press, stance on
  //                  the selected merc, is given up for this - the panel has stance buttons).
  //  • two fingers → the map follows their midpoint (scroller), once one of them has moved.
  //  • two-finger tap → Escape: closes the engine's Do/Run/X menu. While that menu is up the engine
  //                  pins its cursor to the menu's target (ShowTacticalTouchUI → SetManualCursorPos),
  //                  so a tap on another merc only moves the target there instead of selecting him.
  //                  Escape (GetKeyboardInput) changes to move mode, which hides the menu and lets go
  //                  of the cursor - and, as on a desktop, stops the selected merc.
  // Everything on the bottom panel and on the engine's Do/Run/X column passes through untouched.
  // To tell these apart, the touchstart is held back until the finger moves, lifts, rests or a
  // second finger lands. A held touch is replayed by dispatching the same event object again
  // (allowed once its first dispatch has finished; SDL doesn't look at isTrusted).
  (function gestures(){
    var MOVE_SLOP = 10;   // px before a touch counts as a drag
    var TAP_SLOP = 30;    // px: both taps of a double tap on the same spot (the engine wants one tile)
    var TAP_MS = 600;     // MSYS_DOUBLETAP_DELAY: second touch down within 600 ms of the first
    var LONG_MS = 500;    // resting this long is a long press
    var TAP2_MS = 400;    // two-finger tap: first finger down to last finger up
    var TAP_UP_MS = 50;   // replayed touchend trails its touchstart by ≥ 1 engine frame, so the
                          // engine has looked at what's under the finger before the up arrives
    var PRESS_MS = 100;   // drag: hover → press → follow, so the press sees what's under the cursor

    var g = null;         // the gesture we hold: {mode:'hold'|'drag'|'jump'|'pan', id, start, x0, y0, x, y, ...}
    var last = null;      // previous plain tap {t, x, y} - a candidate first tap of a double tap
    var passAll = false;  // not ours: let every event through until the last finger lifts
    var replaying = new WeakSet();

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

    function escape(x, y){
      ring(x, y);
      keyEvent('keydown', 'Escape');
      later(function(){ keyEvent('keyup', 'Escape'); }, STEP_MS);
    }

    // from: where each finger was when it joined; moved: one went past MOVE_SLOP - until then it may
    // still be a two-finger tap, and the map stays put.
    function startPan(e){
      var t0 = g && g.mode === 'hold' ? g.t0 : e.timeStamp;
      if (g && g.longTimer) cancel(g.longTimer);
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
        if (e.type === 'touchend' && !h.moved && h.fingers === 2 && e.timeStamp - h.t0 <= TAP2_MS) escape(h.x0, h.y0);
        return;
      }
      var m = midpoint(e.touches);
      if (e.type === 'touchmove' && m.ids === g.ids){
        if (!g.moved) return;                        // the first move past the slop catches up from here
        scroller.add(g.mx - m.x, g.my - m.y);
      }
      g.mx = m.x; g.my = m.y; g.ids = m.ids;        // a finger came or went: no jump, just a new midpoint
    }

    function onTouch(e){
      if (replaying.has(e)) return;                  // our own replay: SDL gets it
      if (passAll){ if (e.type !== 'touchstart' && e.touches.length === 0) passAll = false; return; }
      if (g && g.mode === 'pan'){ onPanTouch(e); return; }
      var i, t = null;

      if (e.type === 'touchstart'){
        if (g){
          if (g.mode === 'hold'){ swallow(e); startPan(e); return; }   // second finger
          swallow(e); return;                             // mid-drag or jump: extra fingers are ignored
        }
        t = e.changedTouches[0];
        if (e.target !== canvas || window.__ja2Screen !== GAME_SCREEN || !onBattlefield(t.clientX, t.clientY)){
          last = null; passAll = true; return;
        }
        swallow(e);
        if (scroller.active()){ g = { mode:'jump', id:t.identifier }; return; }   // map still scrolling
        if (e.touches.length > 1){ startPan(e); return; }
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
    update: function(){ pad.update(); keyboard.update(); },
    destroy: function(){
      dead = true;
      timers.forEach(clearTimeout); timers.clear();
      cleanups.reverse().forEach(function(f){ try { f(); } catch(e){} });
      cleanups = [];
    }
  };
  window.__ja2Controls.update();
})();
