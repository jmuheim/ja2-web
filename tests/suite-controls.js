// SPDX-License-Identifier: GPL-3.0-or-later
// controls.js on its own (tests/controls-stub.html): which events a gesture hands to SDL. The
// engine is not needed for that, and this way the timing is exact. What the engine then does with
// them is the engine suite's part.
'use strict';

class Stub {
  async open(query) {
    const f = this.iframe = document.createElement('iframe');
    f.style.cssText = 'width:1024px;height:768px;border:0;display:block';
    f.src = 'controls-stub.html' + (query ? '?' + query : '');
    document.getElementById('stage').appendChild(f);
    await waitFor(() => f.contentWindow && f.contentWindow.ready, 10000, 'the stub to load controls.js');
    return this;
  }
  get win() { return this.iframe.contentWindow; }
  get doc() { return this.iframe.contentDocument; }
  get canvas() { return this.doc.getElementById('canvas'); }
  get events() { return this.win.events; }
  // The recorded events as 'type' or 'type:key', optionally only those matching filter.
  types(filter) { return this.events.map((e) => e.type + (e.key ? ':' + e.key : '')).filter((l) => !filter || filter.test(l)); }
  clear() { this.win.events.length = 0; }
  screen(s) { this.win.__ja2Screen = s; this.win.__ja2Controls.update(); }
  // at: when it happened (performance.now()), for an event that arrives late.
  touch(type, points, changed, at) {
    const w = this.win, c = this.canvas, target = (p) => p.target || c;
    const mk = (p) => new w.Touch({ identifier: p.id, target: target(p), clientX: p.x, clientY: p.y, pageX: p.x, pageY: p.y, screenX: p.x, screenY: p.y, radiusX: 4, radiusY: 4, force: 1 });
    const ch = (changed || points).map(mk);
    const all = (type === 'touchend' || type === 'touchcancel') ? points.filter((p) => !(changed || points).some((q) => q.id === p.id)).map(mk) : points.map(mk);
    const e = new w.TouchEvent(type, { bubbles: true, cancelable: true, view: w, touches: all, targetTouches: all, changedTouches: ch });
    if (at != null) Object.defineProperty(e, 'timeStamp', { value: at });
    target((changed || points)[0]).dispatchEvent(e);
  }
  async tap(x, y, hold) {
    const p = { id: 1, x, y };
    this.touch('touchstart', [p]);
    await sleep(hold || 60);
    this.touch('touchend', [p]);
  }
  destroy() { if (this.iframe) { try { this.win.__ja2Controls.destroy(); } catch (e) {} this.iframe.remove(); this.iframe = null; } }
}

// Each test gets a fresh stub.
function stubTest(test, name, fn, query) {
  test(name, async (t) => {
    const s = await new Stub().open(query);
    try { await fn(t, s); } finally { s.destroy(); }
  });
}

session('controls.js gestures (no engine)', { game: false }, (test) => {
  stubTest(test, 'tap on the battlefield reaches SDL as the same touch, after the finger lifts', async (t, s) => {
    const p = { id: 1, x: 400, y: 300 };
    s.touch('touchstart', [p]);
    await sleep(30);
    t.eq(s.types(), [], 'nothing reaches SDL while the finger is down');
    s.touch('touchend', [p]);
    await sleep(150);
    t.eq(s.types(), ['touchstart', 'touchend'], 'the tap is replayed');
    const [a, b] = s.events;
    t.ok(a && a.x === 400 && a.y === 300, 'at the same spot');
    t.ok(b && b.t - a.t >= 45, 'the touchend trails the touchstart by about one engine frame (' + (b && b.t - a.t) + ' ms)');
  });

  // Off the battlefield a finger waits 60 ms for a second one (the two-finger tap), no longer.
  stubTest(test, 'the bottom panel and the Do/Run/X menu pass straight through', async (t, s) => {
    const p = { id: 1, x: 500, y: 700 };
    s.touch('touchstart', [p]);
    t.eq(s.types(), [], 'a touch on the panel waits a moment for a second finger');
    await sleep(100);
    t.eq(s.types(), ['touchstart'], 'then it reaches SDL, the finger still down');
    s.touch('touchend', [p]);
    await sleep(100);
    t.eq(s.types(), ['touchstart', 'touchend'], 'and so does its lift');
    s.clear();
    await s.tap(500, 700, 30);
    await sleep(120);
    t.eq(s.types(), ['touchstart', 'touchend'], 'a quick tap on the panel as well');
    t.ok(s.events[1] && s.events[1].t - s.events[0].t >= 45, 'its up trails its down by about one engine frame');
    s.clear();
    s.touch('touchstart', [p]);
    s.touch('touchmove', [{ id: 1, x: 540, y: 700 }]);
    t.eq(s.types(), ['touchstart', 'touchmove'], 'a finger that moves there reaches SDL at once');
    s.touch('touchend', [{ id: 1, x: 540, y: 700 }]);
    await sleep(100);
    s.clear();
    // Where the engine reports the menu (framebuffer px; the stub's canvas is 1024×768 at 1:1).
    s.win.__ja2GameState = { touchMenu: { mode: 'move', x: 300, y: 200, w: 70, h: 130 } };
    const q = { id: 2, x: 330, y: 260 };
    s.touch('touchstart', [q]);
    t.eq(s.types(), ['touchstart'], 'a touch on the Do/Run/X menu reaches SDL at once');
    s.touch('touchend', [q]);
    await sleep(150);
    s.clear();
    s.win.__ja2GameState = { touchMenu: null };
    s.touch('touchstart', [q]);
    t.eq(s.types(), [], 'without the menu the same spot is battlefield: held back until the finger lifts');
    s.touch('touchend', [q]);
  });

  stubTest(test, 'off the tactical screen every touch passes through', async (t, s) => {
    s.screen(15);
    const p = { id: 1, x: 400, y: 300 };
    s.touch('touchstart', [p]);
    s.touch('touchend', [p]);
    t.eq(s.types(), ['touchstart', 'touchend'], 'main menu: untouched');
  });

  stubTest(test, 'drag draws the rubber band with the mouse', async (t, s) => {
    const p = { id: 1, x: 300, y: 200 }, M = s.win.Module, told = [];
    M._ja2_band_next = () => { told.push(s.events.length); return 1; };
    s.touch('touchstart', [p]);
    for (let i = 1; i <= 5; i++) { await sleep(40); s.touch('touchmove', [{ id: 1, x: 300 + 30 * i, y: 200 + 20 * i }]); }
    await sleep(300);
    s.touch('touchend', [{ id: 1, x: 450, y: 300 }]);
    await sleep(200);
    const ev = s.events;
    t.eq(s.types(/touch/), [], 'no touch reaches SDL');
    const down = ev.find((e) => e.type === 'mousedown'), up = ev.find((e) => e.type === 'mouseup');
    t.ok(ev[0] && ev[0].type === 'mousemove' && ev[0].x === 300, 'hover where the finger landed first');
    t.ok(down && down.x === 300 && down.y === 200 && down.buttons === 1, 'the button goes down where the finger landed');
    t.ok(ev.some((e) => e.type === 'mousemove' && e.buttons === 1 && e.x > 300), 'the cursor follows with the button held');
    t.ok(up && up.x === 450 && up.y === 300 && up.t > down.t, 'the button comes up where the finger lifted');
    // Until the box shows, the engine draws its move cursor there: with 100 ms before each step it flashed for 0.2 s.
    const first = ev.find((e) => e.type === 'mousemove' && e.buttons === 1);
    t.eq(told, [0], 'the engine is told once, before the first of it, and leaves that cursor out');
    delete M._ja2_band_next;
    t.ok(first && first.t - ev[0].t < 150, 'the box follows within a few frames (' + (first && Math.round(first.t - ev[0].t)) + ' ms)');
  });

  // The engine reads the pointer once a frame: without a frame between two events it never sees the first one.
  stubTest(test, 'while the engine stutters, the rubber band waits for its frames and still starts where the finger landed', async (t, s) => {
    const p = { id: 1, x: 300, y: 200 }, w = s.win, held = () => s.events.filter((e) => e.type === 'mousemove' && e.buttons === 1);
    s.touch('touchstart', [p]);
    await sleep(40);
    s.touch('touchmove', [{ id: 1, x: 350, y: 240 }]);
    w.stalled = true;
    await sleep(300);
    t.eq(s.types(), ['mousemove'], 'no frame since the hover: the button is not down yet');
    s.canvas.addEventListener('mousedown', () => { w.stalled = true; }, { once: true });
    w.stalled = false;
    await waitFor(() => w.stalled, 1000, 'the button to go down');
    s.touch('touchmove', [{ id: 1, x: 450, y: 300 }]);
    await sleep(300);
    t.eq(held().length, 0, 'no frame since the button went down: the pointer stays where the finger landed');
    s.touch('touchend', [{ id: 1, x: 450, y: 300 }]);
    w.stalled = false;
    await waitFor(() => s.events.some((e) => e.type === 'mouseup'), 1000, 'the button to come up');
    const down = s.events.find((e) => e.type === 'mousedown'), up = s.events.find((e) => e.type === 'mouseup');
    t.eq([down.x, down.y, up.x, up.y], [300, 200, 450, 300], 'from where the finger landed to where it lifted');
    t.ok(held().length && held()[0].t < up.t, 'the pointer was there before the button came up');
  });

  stubTest(test, 'an engine that stands still does not hold a rubber band for ever', async (t, s) => {
    s.win.stalled = true;
    s.touch('touchstart', [{ id: 1, x: 300, y: 200 }]);
    await sleep(40);
    s.touch('touchmove', [{ id: 1, x: 400, y: 260 }]);
    s.touch('touchend', [{ id: 1, x: 400, y: 260 }]);
    await waitFor(() => s.events.some((e) => e.type === 'mouseup'), 8000, 'the button to come up');
    t.eq(s.events.filter((e) => /down|up/.test(e.type)).map((e) => e.type), ['mousedown', 'mouseup'], 'pressed and released once');
  });

  // The engine learns what is under a finger in the frame after it went down; a lift before that acts on nothing.
  stubTest(test, 'while the engine stutters, a tap, a long press and a double tap are not over before a frame has seen them', async (t, s) => {
    const w = s.win;
    w.stalled = true;
    await s.tap(400, 300);
    await sleep(200);
    t.eq(s.types(), ['touchstart'], 'tap: no frame yet, the finger stays down');
    w.frame(); w.frame();
    await sleep(60);
    t.eq(s.types(), ['touchstart', 'touchend'], 'up after two frames');
    s.clear();
    await sleep(700);
    let armedAt = 0;
    w.Module._ja2_long_press = () => { armedAt = w.performance.now(); };
    s.touch('touchstart', [{ id: 1, x: 600, y: 300 }]);
    await sleep(400);
    t.eq([s.types(/touch/), armedAt], [['touchstart'], 0], 'long press: down only, and not armed yet (the engine forgets it after 1 s)');
    w.frame(); w.frame();
    await sleep(60);
    t.eq(s.types(/touch/), ['touchstart', 'touchend'], 'up after two frames');
    t.ok(armedAt > 0, 'armed right before the up');
    s.touch('touchend', [{ id: 1, x: 600, y: 300 }]);
    s.clear();
    await sleep(700);
    w.stalled = false;
    await s.tap(300, 300);
    await sleep(100);
    s.canvas.addEventListener('mousedown', () => { w.stalled = true; }, { once: true });
    await s.tap(300, 300);
    await sleep(400);
    t.eq(s.types(/mouse/), ['mousemove', 'mousedown'], 'double tap: the first click is still down');
    w.stalled = false;
    await sleep(400);
    t.eq(s.types(/mouse/), ['mousemove', 'mousedown', 'mouseup', 'mousedown', 'mouseup'], 'and the double click complete once frames run');
  });

  // The browser hands a finger's moves to the page with the next frame: in a stutter that is after the 0.2 s.
  stubTest(test, 'a move that arrives late, with the frame after 0.2 s, still draws a rubber band; a late lift counts from when it happened', async (t, s) => {
    const w = s.win, raf = w.requestAnimationFrame;
    let next = [];
    w.requestAnimationFrame = (f) => next.push(f);
    const frame = () => { const n = next; next = []; n.forEach((f) => f(performance.now())); };
    s.touch('touchstart', [{ id: 1, x: 300, y: 200 }]);
    await sleep(300);
    t.eq(s.types(), [], 'no long press before a frame has run');
    s.touch('touchmove', [{ id: 1, x: 340, y: 230 }]);
    frame();
    await sleep(300);
    s.touch('touchend', [{ id: 1, x: 340, y: 230 }]);
    await waitFor(() => s.events.some((e) => e.type === 'mouseup'), 2000, 'the button to come up');
    t.ok(!s.types().includes('ja2_long_press') && s.types().includes('mousedown'), 'a rubber band: ' + s.types());
    s.clear();
    await sleep(700);
    // How long the finger rested is in the events, whenever they arrive.
    let armed = 0;
    w.Module._ja2_long_press = () => { armed++; };
    for (const [ms, long, what] of [[90, 0, 'lifted after 90 ms: a tap'], [260, 1, 'lifted after 260 ms: a long press, though no frame has run']]) {
      const t0 = w.performance.now();
      s.touch('touchstart', [{ id: 2, x: 500, y: 300 }], null, t0);
      await sleep(300);
      s.touch('touchend', [{ id: 2, x: 500, y: 300 }], null, t0 + ms);
      frame();
      await sleep(150);
      t.eq([s.types(/touch/), armed], [['touchstart', 'touchend'], long], what);
      s.clear();
      await sleep(700);
    }
    w.requestAnimationFrame = raf;
  });

  // The engine ends the band only with the pointer over a tile of the battlefield (Real_Time_Input.cc).
  stubTest(test, 'a drag that ends on the bottom panel is released on the battlefield', async (t, s) => {
    const p = { id: 1, x: 300, y: 200 };
    s.touch('touchstart', [p]);
    for (let i = 1; i <= 5; i++) { await sleep(40); s.touch('touchmove', [{ id: 1, x: 300 + 30 * i, y: 200 + 104 * i }]); }
    await sleep(300);
    s.touch('touchend', [{ id: 1, x: 450, y: 720 }]);
    await sleep(200);
    const up = s.events.find((e) => e.type === 'mouseup');
    t.ok(up && up.x === 450 && up.y < 768 - 140, 'released above the panel (y ' + (up && up.y) + ')');
    t.ok(s.events.filter((e) => e.type === 'mousemove' && e.buttons === 1).every((e) => e.y < 768 - 140), 'the held pointer never leaves the battlefield');
  });

  stubTest(test, 'a band the engine still has open after the release: the pointer steps back toward the start', async (t, s) => {
    s.win.__ja2GameState = { touchMenu: null, uiMode: 18 };   // RUBBERBAND_MODE: the release was not taken
    const p = { id: 1, x: 300, y: 200 };
    s.touch('touchstart', [p]);
    for (let i = 1; i <= 5; i++) { await sleep(40); s.touch('touchmove', [{ id: 1, x: 300 + 40 * i, y: 200 + 20 * i }]); }
    await sleep(300);
    s.touch('touchend', [{ id: 1, x: 500, y: 300 }]);
    await sleep(320);
    const after = (e) => e.type === 'mousemove' && e.buttons === 0 && e.t > s.events.find((u) => u.type === 'mouseup').t;
    const steps = s.events.filter(after);
    t.ok(steps.length >= 1 && steps.every((e, i, a) => e.x < 500 && (!i || e.x < a[i - 1].x)), 'button up, toward the start (' + steps.map((e) => e.x).join(', ') + ')');
    s.win.__ja2GameState = { touchMenu: null, uiMode: 2 };    // the engine closed it
    const n = s.events.filter(after).length;
    await sleep(400);
    t.eq(s.events.filter(after).length, n, 'no more steps once the band is closed');
  });

  stubTest(test, 'double tap is a mouse double click (mercs run)', async (t, s) => {
    await s.tap(400, 300);
    await sleep(150);
    s.clear();
    await s.tap(405, 303);
    await sleep(400);
    t.eq(s.types(), ['mousemove', 'mousedown', 'mouseup', 'mousedown', 'mouseup'], 'the second tap becomes a double click');
    t.ok(s.events.every((e) => e.x === 400 && e.y === 300), 'where the first tap landed, whose target the player saw');
  });

  // The engine's second tap on the target does it (Touch_UI.cc); a double click would bypass it.
  for (const target of ['shoot', 'action', 'vehicle']) {
    stubTest(test, 'a quick second tap on a target "' + target + '" stays a plain tap', async (t, s) => {
      await s.tap(400, 300);
      s.win.__ja2GameState = { touchMenu: null, touchTarget: target };   // what the engine reports after the first
      await sleep(150);
      s.clear();
      await s.tap(405, 303);
      await sleep(400);
      t.eq(s.types(), ['touchstart', 'touchend'], 'the second tap reaches SDL as a tap, no double click');
    });
  }

  stubTest(test, 'two taps far apart stay two taps', async (t, s) => {
    await s.tap(200, 200);
    await sleep(150);
    await s.tap(600, 400);
    await sleep(150);
    t.eq(s.types(), ['touchstart', 'touchend', 'touchstart', 'touchend'], 'no double click');
  });

  // The engine's hook (ja2_long_press, Touch_UI.cc) is armed between the replayed down and up; what the
  // up then does is the engine suite's part.
  const hook = (s) => { s.win.Module._ja2_long_press = () => { s.win.events.push({ type: 'ja2_long_press', t: 0 }); return 1; }; };

  stubTest(test, 'a long press: after 0.2 s a ring and at once the tap with the engine hook armed between down and up', async (t, s) => {
    hook(s);
    const p = { id: 1, x: 400, y: 300 };
    s.touch('touchstart', [p]);
    await sleep(120);
    t.ok(!s.doc.querySelector('.ja2-ring'), 'no ring before 0.2 s');
    t.eq(s.types(), [], 'nothing reaches SDL yet');
    await sleep(250);
    t.ok(!!s.doc.querySelector('.ja2-ring'), 'a ring once it is a long press');
    t.eq(s.types(), ['touchstart', 'ja2_long_press', 'touchend'], 'down, hook, up - the finger still rests');
    const [a, , b] = s.events;
    t.ok(a.x === 400 && a.y === 300 && b.x === 400, 'at the same spot');
    t.ok(b.t - a.t >= 45, 'the up trails the down by about one engine frame (' + (b.t - a.t) + ' ms)');
    s.clear();
    s.touch('touchend', [p]);
    await sleep(150);
    t.eq(s.types(), [], 'the real lift does nothing more');
  });

  stubTest(test, 'a press shorter than 0.2 s stays a tap; a long press is no first tap of a double tap', async (t, s) => {
    hook(s);
    await s.tap(400, 300, 100);
    await sleep(150);
    t.eq(s.types(), ['touchstart', 'touchend'], 'a tap, no hook');
    s.clear();
    await s.tap(400, 300, 400);
    await sleep(150);
    await s.tap(402, 301, 100);
    await sleep(400);
    t.eq(s.types(), ['touchstart', 'ja2_long_press', 'touchend', 'touchstart', 'touchend'], 'the long press, then a plain tap');
  });

  stubTest(test, 'a long press without the engine hook is a tap, at once', async (t, s) => {
    const p = { id: 1, x: 400, y: 300 };
    s.touch('touchstart', [p]);
    await sleep(450);
    t.eq(s.types(), ['touchstart', 'touchend'], 'replayed as the same touch, the finger still down');
    s.touch('touchend', [p]);
    await sleep(150);
    t.eq(s.types(), ['touchstart', 'touchend'], 'the lift adds nothing');
  });

  stubTest(test, 'a finger that moves before 0.2 s draws the rubber band; one that moves after the long press does nothing', async (t, s) => {
    hook(s);
    s.touch('touchstart', [{ id: 1, x: 300, y: 200 }]);
    for (let i = 1; i <= 3; i++) { await sleep(30); s.touch('touchmove', [{ id: 1, x: 300 + 40 * i, y: 200 + 20 * i }]); }
    await sleep(300);
    s.touch('touchend', [{ id: 1, x: 420, y: 260 }]);
    await sleep(200);
    t.eq(s.types(/touch|ja2_long_press/), [], 'no touch and no hook');
    t.ok(s.events.some((e) => e.type === 'mousedown') && s.events.some((e) => e.type === 'mouseup'), 'a mouse drag');
    s.clear();
    s.touch('touchstart', [{ id: 1, x: 300, y: 200 }]);
    await sleep(350);
    s.clear();
    for (let i = 1; i <= 3; i++) { await sleep(40); s.touch('touchmove', [{ id: 1, x: 300 + 40 * i, y: 200 + 20 * i }]); }
    s.touch('touchend', [{ id: 1, x: 420, y: 260 }]);
    await sleep(300);
    t.eq(s.events.map((e) => e.type), [], 'nothing after the long press');
  });

  // decisions/2026-12-29-right-click-and-original-controls.md
  const mouseBtn = (s) => s.doc.querySelector('#ja2-mouse [data-act="right"]');
  const isRight = (s) => mouseBtn(s).classList.contains('on');
  async function twoFingerTap(s, x, y) {
    const a = { id: 1, x: x - 40, y }, b = { id: 2, x: x + 40, y };
    s.touch('touchstart', [a]);
    await sleep(30);
    s.touch('touchstart', [a, b], [b]);
    await sleep(80);
    s.touch('touchend', [a, b], [b]);
    s.touch('touchend', [a], [a]);
  }
  const mouse = (s) => s.events.filter((e) => /mouse/.test(e.type)).map((e) => e.type + (e.type === 'mousemove' ? '' : ':' + e.button));

  for (const [where, y] of [['on the battlefield', 300], ['on the bottom panel', 700]]) {
    stubTest(test, 'two-finger tap ' + where + ': the next tap is a right click, then taps are left clicks again', async (t, s) => {
      t.ok(!isRight(s), 'left click first');
      await twoFingerTap(s, 440, y);
      await sleep(150);
      t.ok(isRight(s), 'the button shows the right click');
      t.eq(s.types(), [], 'the two fingers themselves are nothing for SDL');
      await s.tap(400, y);
      await sleep(250);
      t.eq(s.types(/touch/), [], 'the tap is no touch');
      t.eq(mouse(s), ['mousemove', 'mousedown:2', 'mouseup:2'], 'but the right button, down and up where the finger was');
      const [m, d, u] = s.events;
      t.ok(d && d.x === 400 && d.y === y && d.buttons === 2 && d.t - m.t >= 15, 'the pointer is there a frame before the button');
      t.ok(u && u.t - d.t >= 15, 'and the button is held for a frame (' + (u && u.t - d.t) + ' ms)');
      t.ok(!isRight(s), 'back to the left click');
      s.clear();
      await s.tap(400, y);
      await sleep(200);
      t.eq(s.types(), ['touchstart', 'touchend'], 'the next tap is a plain one');
    });
  }

  stubTest(test, 'two-finger tap twice: left click again; its word appears at the fingers', async (t, s) => {
    await twoFingerTap(s, 440, 300);
    await sleep(50);
    const w = s.doc.querySelector('.ja2-word');
    t.eq(w && w.textContent, 'Right click', 'says what it switched to');
    await twoFingerTap(s, 440, 300);
    await sleep(50);
    t.ok(!isRight(s), 'left again');
    await sleep(1300);
    t.ok(!s.doc.querySelector('.ja2-word'), 'the word is gone after a second');
  });

  stubTest(test, 'while the engine stutters, a right click lasts until one frame has seen it, and no longer', async (t, s) => {
    mouseBtn(s).click();
    s.canvas.addEventListener('mousedown', () => { s.win.stalled = true; }, { once: true });
    await s.tap(400, 300);
    await sleep(400);
    t.eq(mouse(s), ['mousemove', 'mousedown:2'], 'no frame since the button went down: it stays down');
    s.win.frame();
    await sleep(100);
    t.eq(mouse(s), ['mousemove', 'mousedown:2', 'mouseup:2'], 'up after the one frame that saw it: slow frames must not make it a held button (300 ms, the menu)');
  });

  stubTest(test, 'a resting finger holds the right button until it lifts (the menus); a second finger scrolls instead', async (t, s) => {
    mouseBtn(s).click();
    t.ok(isRight(s), 'the button switches to the right click as well');
    const p = { id: 1, x: 400, y: 300 };
    s.touch('touchstart', [p]);
    await sleep(100);
    t.eq(mouse(s), ['mousemove'], 'no button yet: it may become a two-finger drag');
    await sleep(500);
    t.eq(mouse(s), ['mousemove', 'mousedown:2'], 'then the button is down and stays down');
    s.touch('touchend', [p]);
    await sleep(150);
    t.eq(mouse(s), ['mousemove', 'mousedown:2', 'mouseup:2'], 'up after the lift');
    t.ok(!isRight(s), 'back to the left click');
    s.clear();
    mouseBtn(s).click();
    const at = (i) => [{ id: 1, x: 500 - 40 * i, y: 300 }, { id: 2, x: 600 - 40 * i, y: 300 }];
    s.touch('touchstart', [at(0)[0]]);
    await sleep(40);
    s.touch('touchstart', at(0), [at(0)[1]]);
    for (let i = 1; i <= 6; i++) { await sleep(30); s.touch('touchmove', at(i)); }
    s.touch('touchend', at(6), [at(6)[1]]);
    s.touch('touchend', [at(6)[0]]);
    await sleep(600);
    t.eq(s.types(/mousedown|mouseup/), [], 'no button at all');
    t.ok(s.types(/keydown/).includes('keydown:ArrowRight'), 'the map scrolled');
    t.ok(isRight(s), 'and the next tap still is the right click');
  });

  stubTest(test, 'the Esc button presses Escape and goes back to the left click', async (t, s) => {
    mouseBtn(s).click();
    s.doc.querySelector('#ja2-mouse [data-act="esc"]').click();
    await sleep(200);
    t.eq(s.types(), ['keydown:Escape', 'keyup:Escape'], 'Escape down and up, nothing else');
    t.ok(!isRight(s), 'left click');
  });

  stubTest(test, 'the mouse buttons: in the bar on the battlefield, top right on the map, nowhere else', async (t, s) => {
    const box = s.doc.getElementById('ja2-mouse');
    t.ok(!box.hidden && box.parentNode.id === 'ja2-bar', 'the battlefield');
    s.screen(9);
    t.ok(!box.hidden && box.parentNode.id === 'ja2-right', 'the map screen');
    mouseBtn(s).click();
    s.screen(15);
    t.ok(box.hidden, 'the main menu');
    s.screen(5);
    t.ok(!isRight(s), 'leaving goes back to the left click');
    const r = (id) => s.doc.getElementById(id).getBoundingClientRect(), m = r('ja2-mouse'), st = r('ja2-stance');
    t.ok(m.bottom <= st.top || m.right <= st.left || st.right <= m.left, 'they do not overlap the stance buttons');
  });

  // iOS numbers its fingers on and on, across all pages and with large numbers, where Chrome starts at 0 every time.
  stubTest(test, 'the gestures work with the large finger numbers of iOS', async (t, s) => {
    for (const id of [1000001, 1735482913, -1735482913]) {
      s.clear();
      const p = { id, x: 300, y: 200 }, to = { id, x: 420, y: 320 };
      s.touch('touchstart', [p]);
      s.touch('touchmove', [to]);
      await sleep(350);
      s.touch('touchend', [to]);
      await sleep(250);
      t.eq(s.types(/touch|mousedown|mouseup/), ['mousedown', 'mouseup'], 'finger ' + id + ': a drag draws the rubber band');
      s.clear();
      const q = { id: id + 1, x: 400, y: 300 }, r = { id: id + 2, x: 400, y: 300 };
      s.touch('touchstart', [q]);
      await sleep(40);
      s.touch('touchend', [q]);
      await sleep(150);
      s.touch('touchstart', [r]);
      await sleep(40);
      s.touch('touchend', [r]);
      await sleep(450);
      t.eq(s.types(/touch|mousedown|mouseup/), ['touchstart', 'touchend', 'mousedown', 'mouseup', 'mousedown', 'mouseup'], 'finger ' + id + ': a double tap runs');
    }
  });

  // A touch on the panel's own canvas (page/side-panel.js, sidePanel): the page sends it on to the game's canvas with
  // the mark panel. The two together are one finger.
  stubTest(test, 'a finger on the panel\'s own canvas, forwarded by the page: a tap there, no battlefield gesture', async (t, s) => {
    const side = s.doc.createElement('canvas');
    side.id = 'ja2-side'; side.style.cssText = 'position:fixed;left:200px;top:620px;width:600px;height:140px';
    s.doc.body.appendChild(side);
    // What the page does with it: the upper edge of the inventory panel lies on the battlefield's last 20 px.
    const both = (type, points, changed) => {
      s.touch(type, points.map((p) => ({ ...p, target: side })), (changed || points).map((p) => ({ ...p, target: side })));
      const far = (p) => ({ panel: true, identifier: 1000000 + p.id, clientX: p.x, clientY: p.y, screenX: p.x, screenY: p.y, pageX: p.x, pageY: p.y });
      const ch = changed || points, left = type === 'touchend' ? points.filter((p) => !ch.includes(p)) : points;
      const e = new s.win.Event(type, { bubbles: true, cancelable: true }), value = left.map(far);
      Object.defineProperties(e, { touches: { value }, targetTouches: { value }, changedTouches: { value: ch.map(far) } });
      s.canvas.dispatchEvent(e);
    };
    const p = { id: 1, x: 500, y: 635 };
    both('touchstart', [p]);
    await sleep(400);
    t.eq(s.types(), ['touchstart'], 'a resting finger: SDL has the touch, and no long press');
    both('touchend', [p]);
    await sleep(100);
    t.eq(s.types(), ['touchstart', 'touchend'], 'and its lift');
    s.clear();
    const b = { id: 2, x: 580, y: 700 };
    both('touchstart', [p]);
    both('touchstart', [p, b], [b]);
    await sleep(80);
    both('touchend', [p, b], [b]);
    both('touchend', [p], [p]);
    await sleep(100);
    t.ok(isRight(s), 'two fingers there: the right click');
    t.eq(s.types(), [], 'and nothing for SDL');
  });

  stubTest(test, 'Stracciatella\'s own controls: every touch reaches SDL, the engine is told', async (t, s) => {
    const C = s.win.__ja2Controls, told = [];
    s.win.Module._ja2_original_touch = (v) => told.push(v);
    try {
      C.original(true);
      const p = { id: 1, x: 400, y: 300 };
      s.touch('touchstart', [p]);
      t.eq(s.types(), ['touchstart'], 'at once');
      await sleep(400);
      s.touch('touchend', [p]);
      t.eq(s.types(), ['touchstart', 'touchend'], 'no long press either');
      s.clear();
      s.win.Module._ja2_band_next = () => told.push('band');
      s.touch('touchstart', [p]);
      s.touch('touchmove', [{ id: 1, x: 500, y: 380 }]);
      s.touch('touchend', [{ id: 1, x: 500, y: 380 }]);
      await sleep(200);
      delete s.win.Module._ja2_band_next;
      t.eq(s.types(), ['touchstart', 'touchmove', 'touchend'], 'a drag stays a touch, no mouse and no rubber band');
      t.ok(mouseBtn(s).hidden, 'no button for the right click');
      t.ok(!s.doc.querySelector('#ja2-mouse [data-act="esc"]').hidden, 'Esc stays');
      t.eq(s.win.localStorage.getItem('ja2_touch'), 'original', 'remembered');
    } finally { C.original(false); }
    t.eq(told, [1, 0], 'on, off, and no rubber band announced');
    t.eq(s.win.localStorage.getItem('ja2_touch'), null, 'the gestures are the default');
    s.clear();
    const q = { id: 1, x: 400, y: 300 };
    s.touch('touchstart', [q]);
    t.eq(s.types(), [], 'and work again');
    s.touch('touchend', [q]);
  });

  stubTest(test, 'two fingers moving scroll the map with them', async (t, s) => {
    const a = { id: 1, x: 500, y: 300 }, b = { id: 2, x: 600, y: 300 };
    s.touch('touchstart', [a]);
    s.touch('touchstart', [a, b], [b]);
    for (let i = 1; i <= 6; i++) { await sleep(30); s.touch('touchmove', [{ id: 1, x: 500 - 40 * i, y: 300 }, { id: 2, x: 600 - 40 * i, y: 300 }]); }
    await sleep(100);
    s.touch('touchend', [{ id: 1, x: 260, y: 300 }, { id: 2, x: 360, y: 300 }], [{ id: 2, x: 360, y: 300 }]);
    s.touch('touchend', [{ id: 1, x: 260, y: 300 }]);
    await sleep(800);
    t.eq(s.types(/touch|mouse/), [], 'nothing reaches SDL as touch or mouse');
    t.ok(s.types(/keydown/).includes('keydown:ArrowRight'), 'fingers to the left: the view moves right (' + s.types(/keydown/).join(', ') + ')');
    t.ok(!isRight(s), 'not taken for a two-finger tap');
  });

  // decisions/2026-12-31-second-swipe-while-the-map-scrolls.md
  for (const together of [true, false])
    stubTest(test, 'a second swipe while the map still scrolls moves it on (its fingers land ' + (together ? 'together' : 'one after the other') + ')', async (t, s) => {
      // How far the view goes for two swipes up, 200 px each: a step of the engine's is 20 px, and it takes one in 20 ms.
      const at = (k, i) => [{ id: k, x: 500, y: 500 - 40 * i }, { id: k + 1, x: 600, y: 500 - 40 * i }];
      const swipe = async (k, apart) => {
        if (apart) { s.touch('touchstart', [at(k, 0)[0]]); await sleep(20); s.touch('touchstart', at(k, 0), [at(k, 0)[1]]); }
        else s.touch('touchstart', at(k, 0));
        for (let i = 1; i <= 5; i++) { await sleep(10); s.touch('touchmove', at(k, i)); }
        s.touch('touchend', at(k, 5), [at(k, 5)[0]]);
        s.touch('touchmove', [{ ...at(k, 5)[1], x: 603 }]);      // the finger left over, before it lifts as well
        s.touch('touchend', [at(k, 5)[1]]);
      };
      const held = () => { let ms = 0, from = null; s.events.forEach((e) => { if (e.key !== 'ArrowDown') return; if (e.type === 'keydown') from = e.t; else { ms += e.t - from; from = null; } }); return from == null ? ms : null; };
      await swipe(1);
      await sleep(800);
      const once = held();
      t.ok(once > 100, 'one swipe scrolls for ' + once + ' ms');
      s.clear();
      await swipe(3);
      t.eq(s.types(/keydown|keyup/), ['keydown:ArrowDown'], 'the map still scrolls when the next one begins');
      await swipe(5, !together);
      await sleep(1200);
      t.ok(held() > once * 1.6, 'two in a row about twice as long (' + held() + ' ms)');
      t.eq(s.types(/touch|mouse/), [], 'and SDL hears of no finger');
    });

  stubTest(test, 'one finger while the map still scrolls does nothing', async (t, s) => {
    const at = (i) => [{ id: 1, x: 500, y: 500 - 60 * i }, { id: 2, x: 600, y: 500 - 60 * i }];
    s.touch('touchstart', at(0));
    for (let i = 1; i <= 5; i++) { await sleep(10); s.touch('touchmove', at(i)); }
    s.touch('touchend', at(5), at(5));
    await s.tap(400, 300);
    await sleep(800);
    t.eq(s.types(/touch|mouse/), [], 'no tap that lands where the map has moved on');
    await s.tap(400, 300);
    await sleep(200);
    t.eq(s.types(/touch|mouse/), ['touchstart', 'touchend'], 'the next one is a tap again');
  });

  stubTest(test, 'a finger that came into another one\'s gesture stays without effect until it lifts', async (t, s) => {
    const a = { id: 1, x: 300, y: 200 }, b = { id: 2, x: 700, y: 400 }, end = { id: 1, x: 450, y: 300 };
    s.touch('touchstart', [a]);
    s.touch('touchmove', [end]);
    await sleep(200);
    s.touch('touchstart', [end, b], [b]);            // the band is being drawn
    s.touch('touchend', [end, b], [end]);
    await sleep(200);
    t.eq(s.types(/mousedown|mouseup/), ['mousedown', 'mouseup'], 'the band is drawn and closed');
    s.touch('touchmove', [{ ...b, x: 730 }]);
    s.touch('touchend', [{ ...b, x: 730 }]);
    await sleep(100);
    t.eq(s.types(/touch/), [], 'SDL, which never saw it land, does not hear of it');
    s.clear();
    // The same finger under a button's touch, which passes: the last finger to lift ends that, too.
    const c = { id: 3, x: 0, y: 0, target: s.doc.querySelector('#ja2-stance [data-key="c"]') };
    s.touch('touchstart', [a]);
    s.touch('touchmove', [end]);
    await sleep(200);
    s.touch('touchstart', [end, b], [b]);
    s.touch('touchend', [end, b], [end]);
    await sleep(200);
    s.touch('touchstart', [b, c], [c]);
    s.touch('touchmove', [b, c], [b]);
    s.touch('touchend', [b, c], [c]);
    s.touch('touchend', [b]);
    t.eq(s.types(/touch/), [], 'nor with a finger on a button');
    s.touch('touchstart', [a]);
    t.eq(s.types(/touch/), [], 'and the next touch on the battlefield is held back as always');
    s.touch('touchend', [a]);
    await sleep(150);
    t.eq(s.types(/touch/), ['touchstart', 'touchend'], 'a tap');
    // Or joined by a new one: the two scroll the map.
    s.clear();
    await sleep(700);
    s.touch('touchstart', [a]);
    s.touch('touchmove', [end]);
    await sleep(200);
    s.touch('touchstart', [end, b], [b]);
    s.touch('touchend', [end, b], [end]);
    await sleep(200);
    s.clear();
    const d = { id: 4, x: 600, y: 400 }, by = (p, i) => ({ ...p, x: p.x - 40 * i });
    s.touch('touchstart', [b, d], [d]);
    for (let i = 1; i <= 5; i++) { await sleep(30); s.touch('touchmove', [by(b, i), by(d, i)]); }
    s.touch('touchend', [by(b, 5), by(d, 5)], [by(b, 5), by(d, 5)]);
    await sleep(400);
    t.eq(s.types(/touch|mouse/), [], 'two fingers again: nothing for SDL');
    t.ok(s.types(/keydown/).includes('keydown:ArrowRight'), 'but the map scrolls');
  });

  // No pinch: fingers whose distance drifts (15 % over a long drag) keep scrolling the map and never zoom.
  stubTest(test, 'two fingers whose distance drifts keep scrolling and do not zoom', async (t, s) => {
    const by = [];
    s.win.__ja2Zoom = { by: (f) => by.push(f), pan: (dx, dy) => [dx, dy], level: () => 1 };
    const at = (i, d) => [{ id: 1, x: 500 - 30 * i - d / 2, y: 300 }, { id: 2, x: 500 - 30 * i + d / 2, y: 300 }];
    s.touch('touchstart', [at(0, 100)[0]]);
    s.touch('touchstart', at(0, 100), [at(0, 100)[1]]);
    for (let i = 1; i <= 8; i++) { await sleep(30); s.touch('touchmove', at(i, 100 + 2 * i)); }
    s.touch('touchend', at(8, 116), [at(8, 116)[1]]);
    s.touch('touchend', [at(8, 116)[0]]);
    await sleep(600);
    delete s.win.__ja2Zoom;
    t.eq(by, [], 'no zoom');
    t.ok(s.types(/keydown/).includes('keydown:ArrowRight'), 'the map scrolled (' + s.types(/keydown/).join(', ') + ')');
  });

  stubTest(test, 'stance and stealth buttons press the engine\'s keys on the tactical screen', async (t, s) => {
    const box = s.doc.getElementById('ja2-stance');
    s.screen(15);                                   // the stub starts on the tactical screen
    t.ok(box && box.hidden, 'hidden off the tactical screen');
    s.screen(5);
    t.ok(!box.hidden, 'shown on the tactical screen');
    for (const k of ['s', 'c', 'p', 'z']) {
      s.clear();
      box.querySelector('[data-key="' + k + '"]').click();
      await sleep(200);
      t.eq(s.types(/key/), ['keydown:' + k, 'keyup:' + k], 'the ' + k + ' key, down and up');
    }
  });

  // decisions/2026-12-30-pixel-look.md
  stubTest(test, 'the buttons show pictures; a finger resting on one shows its name', async (t, s) => {
    s.win.__ja2View = { left: 0, top: 0, width: 1024, height: 768, scale: 1, fbW: 1024, bfH: 768, keep: [] };
    s.screen(5);
    const el = s.doc.querySelector('.ja2-name'), b = s.doc.querySelector('#ja2-stance [data-key="c"]');
    t.ok(el.hidden && b.querySelector('svg') && b.getAttribute('aria-label') === 'Crouch', 'a picture, with a name for screen readers');
    const ev = (type) => b.dispatchEvent(new s.win.PointerEvent(type, { bubbles: true, pointerId: 5 }));
    ev('pointerdown');
    const r = el.getBoundingClientRect(), q = b.getBoundingClientRect();
    t.ok(!el.hidden && el.textContent === 'Crouch', 'the name');
    t.ok(q.width > 20 && r.bottom < q.top - 10 && r.left >= 0 && r.right <= s.win.innerWidth, 'above the finger, inside the window');
    ev('pointerup');
    await sleep(500);
    t.ok(el.hidden, 'gone after it lifts');
  });

  // decisions/2026-12-29-dock-right-messages-lifted.md: the button bar stacks on the panel strip (view.dock), the
  // zoom slider on the bar, and neither leaves the battlefield.
  stubTest(test, 'button bar and zoom slider keep clear of the panel and of each other', async (t, s) => {
    const w = s.win, W = w.innerWidth, H = w.innerHeight;
    const zoom = s.doc.getElementById('ja2-zoom'), bar = s.doc.getElementById('ja2-bar');
    const hit = (r, k) => r.left < k.left + k.width && r.right > k.left && r.top < k.top + k.height && r.bottom > k.top;
    const place = async (view) => {
      w.__ja2View = Object.assign({ left: 0, top: 0, width: W, height: H, scale: 1, fbW: W, bfH: H, keep: [] }, view);
      w.dispatchEvent(new w.CustomEvent('ja2view'));
      await sleep(50);
      return [zoom.getBoundingClientRect(), bar.getBoundingClientRect()];
    };
    w.__ja2Zoom = { by: () => {}, pan: (dx, dy) => [dx, dy], level: () => 1, get: () => ({ z: 1, ox: 0, oy: 0 }), set: () => {} };
    s.screen(5);
    for (const top of [false, true]) {
      const strip = { left: W - 640, top: top ? 0 : H - 140, width: 640, height: 140 }, arrow = { left: W - 685, top: strip.top, width: 44, height: 44 };
      const [z, b] = await place({ keep: [strip, arrow], dock: { top, strip, panelH: 140 } });
      const where = top ? 'dock at the top: ' : 'dock at the bottom: ';
      t.ok(z.width && b.width, where + 'both shown');
      t.ok(![strip, arrow].some((k) => hit(z, k) || hit(b, k)), where + 'off the strip and its arrow (' + JSON.stringify([z, b]) + ')');
      t.ok(!hit(z, b), where + 'the slider is off the bar');
      t.ok(top ? b.top >= strip.top + strip.height : b.bottom <= strip.top, where + 'the bar is next to the strip');
      t.ok(z.top >= 0 && z.bottom <= H && b.top >= 0 && b.bottom <= H && b.right <= W, where + 'inside the window');
    }
    // The side panel's column right of the battlefield: both stay left of it.
    const [z, b] = await place({ width: W - 250, dock: null });
    t.ok(z.right <= W - 250 && b.right <= W - 250, 'left of the side panel\'s column (' + z.right + ', ' + b.right + ')');
    t.ok(!hit(z, b), 'the slider is off the bar there as well');
    delete w.__ja2View; delete w.__ja2Zoom;
  });

  stubTest(test, 'the key buttons press the engine\'s keys; Done only on the player\'s turn', async (t, s) => {
    const w = s.win, box = s.doc.getElementById('ja2-keys'), b = (k) => box.querySelector('[data-key="' + k + '"]');
    const state = async (st) => { w.__ja2GameState = st; w.dispatchEvent(new w.CustomEvent('ja2state', { detail: st })); await sleep(30); };
    s.screen(9);
    t.ok(box.hidden, 'hidden on the map screen');
    s.screen(5);
    await state({ battle: false, ourTurn: true, mercs: [] });
    t.ok(!box.hidden && b('d').disabled, 'shown on the battlefield, Done off in real time');
    for (const [k, key] of [['tab', 'Tab'], ['space', ' '], ['b', 'b'], ['e', 'e']]) {
      s.clear(); b(k).click(); await sleep(150);
      t.eq(s.types(/key/), ['keydown:' + key, 'keyup:' + key], JSON.stringify(key) + ' down and up');
    }
    await state({ battle: true, ourTurn: false, mercs: [] });
    t.ok(b('d').disabled, 'Done off on the enemy\'s turn');
    await state({ battle: true, ourTurn: true, mercs: [] });
    s.clear(); b('d').click(); await sleep(150);
    t.eq(s.types(/key/), ['keydown:d', 'keyup:d'], 'Done ends the turn');
    delete w.__ja2GameState;
  });

  stubTest(test, 'keyboard button on the laptop and the save screen types into SDL', async (t, s) => {
    const btn = s.doc.getElementById('ja2-kbd'), input = s.doc.getElementById('ja2-kbd-input'), w = s.win;
    t.ok(btn.hidden, 'hidden on the tactical screen');
    s.screen(10);
    t.ok(!btn.hidden, 'shown on the laptop');
    s.screen(17);
    t.ok(!btn.hidden, 'shown on the save/load screen');
    input.focus();
    input.dispatchEvent(new w.InputEvent('beforeinput', { inputType: 'insertText', data: 'XEP624', bubbles: true, cancelable: true }));
    input.dispatchEvent(new w.InputEvent('beforeinput', { inputType: 'deleteContentBackward', bubbles: true, cancelable: true }));
    input.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, bubbles: true, cancelable: true }));
    await sleep(50);
    const typed = s.events.filter((e) => e.type === 'keypress').map((e) => String.fromCharCode(e.charCode)).join('');
    t.eq(typed, 'XEP624', 'characters arrive as keypress with their charCode (digits too)');
    t.eq(s.types(/keydown|keyup/), ['keydown:Backspace', 'keyup:Backspace', 'keydown:Enter', 'keyup:Enter'], 'editing keys as keydown/keyup');
    t.ok(s.doc.activeElement !== input, 'Enter closes the keyboard');
    s.screen(5);
    t.ok(btn.hidden, 'hidden again in battle');
  });

  stubTest(test, 'destroy removes everything and lets go of held keys', async (t, s) => {
    const a = { id: 1, x: 500, y: 300 }, b = { id: 2, x: 600, y: 300 };   // two fingers: arrow keys down
    s.touch('touchstart', [a]);
    s.touch('touchstart', [a, b], [b]);
    for (let i = 1; i <= 6; i++) { await sleep(30); s.touch('touchmove', [{ id: 1, x: 500 - 60 * i, y: 300 }, { id: 2, x: 600 - 60 * i, y: 300 }]); }
    await sleep(60);
    t.ok(s.types(/keydown/).length > 0, 'arrow keys are down (' + s.types(/keydown/).join(', ') + ')');
    s.win.__ja2Controls.destroy();
    const held = new Set();
    s.events.forEach((e) => { if (e.type === 'keydown') held.add(e.key); if (e.type === 'keyup') held.delete(e.key); });
    t.eq(Array.from(held), [], 'no key left held');
    t.ok(!['ja2-kbd', 'ja2-quick', 'ja2-mouse', 'ja2-tools', 'ja2-msgs', 'ja2-right'].some((id) => s.doc.getElementById(id)), 'its elements are gone');
    t.ok(s.win.Module._ja2_pump_frame.toString().indexOf('pumped') >= 0, 'the pump is the page\'s own again');
  });

  stubTest(test, 'desktop: the wheel scrolls the map, leaving the window does not', async (t, s) => {
    const w = s.win, c = s.canvas;
    c.dispatchEvent(new w.WheelEvent('wheel', { deltaY: 200, clientX: 400, clientY: 300, bubbles: true, cancelable: true }));
    await sleep(300);
    t.ok(s.types(/keydown/).includes('keydown:ArrowDown'), 'wheel down: the view moves down');
    s.clear();
    c.dispatchEvent(new w.MouseEvent('mouseleave', { clientX: 400, clientY: -5, bubbles: false }));
    await sleep(50);
    const mv = s.events.find((e) => e.type === 'mousemove');
    t.ok(mv && mv.y >= 15, 'the engine\'s pointer is put just inside the scroll band (y ' + (mv && mv.y) + ')');
  }, 'mouse');
});
