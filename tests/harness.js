// SPDX-License-Identifier: GPL-3.0-or-later
// Test harness for tests/run.html: runs the game in an iframe of a given size and drives it from
// outside, like the phone-sized tests in CLAUDE.md. Same origin, so everything in the frame is in
// reach through contentWindow: the engine's FS, the page's window.__ja2* hooks, its canvas.
//
// Into the frame, as early as possible (before the engine makes its WebGL context):
//  • frame grab: the engine uploads each frame it draws with one texSubImage2D of the whole
//    framebuffer (BGRA, straight from the wasm heap; the side panel paints from the same call).
//    frame() copies the next one, so nothing is read back from the GPU.
//  • errors: console.error, uncaught errors and rejections are collected per game.
//  • Mac backup: PUTs to /ja2-saves/ are answered here and recorded, never sent. The test server's
//    backup (tests/out/saves) only ever serves the saves the tests load.
//  • touch: { touch:true } makes navigator.maxTouchPoints 5, so controls.js takes the frame for a
//    touch device.
'use strict';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ScreenIDs.h
const SCREEN = { EDIT: 0, GAME: 5, MAP: 9, LAPTOP: 10, LOADSAVE: 11, FADE: 13, MSG_BOX: 14, MAINMENU: 15, AUTORESOLVE: 16,
                 SAVE_LOAD: 17, OPTIONS: 18, SHOPKEEPER: 19, GAME_INIT_OPTIONS: 21, INTRO: 23, CREDIT: 24, PLACING: 100 };

async function waitFor(fn, ms, what) {
  const end = performance.now() + ms;
  let last;
  for (;;) {
    try { last = await fn(); } catch (e) { last = undefined; }
    if (last) return last;
    if (performance.now() > end) throw new Error('timed out after ' + ms + ' ms: ' + what);
    await sleep(50);
  }
}

class Game {
  // opts: w, h (CSS px of the frame), query (added to index.html?), touch, dpr (what the page takes the display for),
  // sizes: 'default' for the map and the controls as a new player gets them; else both are 1x (most tests are written
  // in the game's own pixels) or as the query says.
  constructor(opts) {
    this.opts = Object.assign({ w: 1024, h: 768, query: '', touch: false }, opts);
    this.errors = [];
    this.macPuts = [];
    this.screens = [];
    this.grab = null;
    this.frameCount = 0;
    this.firstPicture = null;        // the first frame with a picture in it, as frame() gives one: the splash
  }

  get win() { return this.iframe.contentWindow; }
  get doc() { return this.iframe.contentDocument; }
  get canvas() { return this.doc.getElementById('canvas'); }
  get FS() { return this.win.FS; }
  screen() { return this.win.__ja2Screen; }

  async boot(timeout) {
    const o = this.opts;
    const f = this.iframe = document.createElement('iframe');
    f.style.cssText = 'width:' + o.w + 'px;height:' + o.h + 'px;border:0;display:block;background:#000';
    // allow: the page asks for these on a real device; harmless here.
    f.allow = 'cross-origin-isolated; fullscreen; clipboard-write';
    // autoplay: the page starts the game without the Play button (autoplay: false tests the button).
    const sizes = o.sizes === 'default' ? '' : ['scale', 'controls'].filter((k) => !new RegExp('(^|&)' + k + '=').test(o.query)).map((k) => k + '=1').join('&');
    const q = [o.query, sizes, o.autoplay === false ? '' : 'autoplay', ENGINE ? 'engine=' + ENGINE : ''].filter(Boolean).join('&');
    f.src = '../index.html' + (q ? '?' + q : '');
    document.getElementById('stage').appendChild(f);
    // The frame's window is the new document's once its URL is index.html.
    await waitFor(() => { try { return /\/index\.html$/.test(f.contentWindow.location.pathname) && f.contentDocument.readyState !== 'uninitialized'; } catch (e) { return false; } },
                  20000, 'the frame to start loading');
    this.instrument();
    await waitFor(() => this.win.__ja2Booted, timeout || 180000, 'the engine to boot (window.__ja2Booted)');
    if (o.autoplay !== false) await waitFor(() => this.frameCount > 0, 20000, 'the first frame upload');
    if (this.opts.touch) await this.rerunControls();
    return this;
  }

  // page/hosts.js fetches and runs controls.js while the page is still parsing, which can be before
  // instrument() made it a touch device: run it again now, the way ?dev swaps in a new version.
  async rerunControls() {
    const w = this.win;
    await waitFor(() => w.__ja2Controls, 10000, 'controls.js to load');
    const text = await (await w.fetch('controls.js', { cache: 'no-store' })).text();
    w.__ja2Controls.destroy();
    w.__ja2Controls = null;
    (0, w.eval)(text + '\n//# sourceURL=controls.js');
    w.__ja2Controls.update();
  }

  // False once the page in the frame is another one than instrument() saw: it reloaded (the game
  // quit, crashed or restarted itself). Tests after that would drive an uninstrumented page.
  alive() { try { return this.win.__testInstrumented === true; } catch (e) { return false; } }
  // After a reload: instrument the new page and wait until it is back on the main menu.
  async recover() {
    await waitFor(() => { try { return /\/index\.html$/.test(this.win.location.pathname) && this.win.document.readyState !== 'uninitialized'; } catch (e) { return false; } }, 20000, 'the page to load again');
    this.instrument();
    await waitFor(() => this.win.__ja2Booted && this.screen() === SCREEN.MAINMENU, 180000, 'the reloaded page to reach the main menu');
    if (this.opts.touch) await this.rerunControls();
  }

  instrument() {
    const w = this.win, self = this;
    w.__testInstrumented = true;
    const oe = w.console.error.bind(w.console);
    const str = (a) => a && typeof a === 'object' ? (a.message || a.name ? (a.name || '') + ': ' + (a.message || '') : (() => { try { return JSON.stringify(a); } catch (e) { return String(a); } })()) : String(a);
    w.console.error = function () { self.errors.push(Array.from(arguments).map(str).join(' ')); return oe.apply(null, arguments); };
    w.addEventListener('error', (e) => self.errors.push('error: ' + (e.message || e)));
    w.addEventListener('unhandledrejection', (e) => self.errors.push('rejection: ' + (e.reason && e.reason.message || e.reason)));
    const of = w.fetch.bind(w);
    w.fetch = function (input, init) {
      const url = String(input && input.url || input), method = (init && init.method || 'GET').toUpperCase();
      if (method === 'PUT' && /(^|\/)ja2-saves\//.test(url)) {
        self.macPuts.push(decodeURIComponent(url.split('ja2-saves/')[1]));
        return Promise.resolve(new w.Response('{"stored":true}', { status: 200, headers: { 'Content-Type': 'application/json' } }));
      }
      return of(input, init);
    };
    if (this.opts.touch) Object.defineProperty(w.navigator, 'maxTouchPoints', { get: () => 5, configurable: true });
    if (this.opts.dpr) Object.defineProperty(w, 'devicePixelRatio', { get: () => this.opts.dpr, configurable: true });
    // __ja2SetScreen is defined by an inline script; wrap it once it exists.
    const wrapScreen = () => {
      const orig = w.__ja2SetScreen;
      if (!orig || orig.__test) return false;
      const wrapped = function (s) { self.screens.push(s); return orig.apply(this, arguments); };
      wrapped.__test = true;
      w.__ja2SetScreen = wrapped;
      return true;
    };
    if (!wrapScreen()) waitFor(wrapScreen, 20000, '__ja2SetScreen').catch(() => {});
    [w.WebGLRenderingContext, w.WebGL2RenderingContext].forEach((C) => {
      if (!C) return;
      const orig = C.prototype.texSubImage2D;
      C.prototype.texSubImage2D = function (target, level, x, y, fw, fh, format, type, px) {
        const r = orig.apply(this, arguments);
        const c = this.canvas;
        if (px && px.buffer && !x && !y && c && fw === c.width && fh === c.height) {
          self.frameCount++;
          if (!self.firstPicture) {
            const all = new Uint8Array(px.buffer, px.byteOffset, fw * fh * 4);
            let lit = 0, looked = 0;
            for (let i = 0; i < all.length; i += 4 * 97) { looked++; if (all[i] + all[i + 1] + all[i + 2] > 60) lit++; }
            if (lit > looked * 0.02) self.firstPicture = { w: fw, h: fh, data: all.slice() };
          }
          if (self.onFrame) self.onFrame(new Uint8Array(px.buffer, px.byteOffset, fw * fh * 4), fw);   // every picture (BGRA), not a copy
          if (self.grab) { const g = self.grab; self.grab = null; g({ w: fw, h: fh, data: new Uint8Array(px.buffer, px.byteOffset, fw * fh * 4).slice() }); }
        }
        return r;
      };
    });
  }

  // The next frame the engine uploads: { w, h, data } with data as RGBA (alpha 255). The engine
  // only draws when something changes, so the mouse moves to a fixed spot first: the cursor is then
  // in the same place in every frame, and the frame is fresh. 40 px in from the top left corner:
  // within 15 px of an edge the engine scrolls the map (NO_PX_SHOW_EXIT_CURS).
  async frame(ms) {
    const px = 40, py = 40;
    this.mouse('mousemove', px - 3, py, 0);
    await sleep(120);
    const p = new Promise((res) => { this.grab = res; });
    this.mouse('mousemove', px, py, 0);
    const t = sleep(ms || 5000).then(() => null);
    const f = await Promise.race([p, t]);
    if (!f) { this.grab = null; throw new Error('no frame upload within ' + (ms || 5000) + ' ms'); }
    const d = f.data;
    for (let i = 0; i < d.length; i += 4) { const b = d[i]; d[i] = d[i + 2]; d[i + 2] = b; d[i + 3] = 255; }
    return f;
  }

  // Framebuffer px → client px of the frame's document.
  toClient(fx, fy) {
    const c = this.canvas, r = c.getBoundingClientRect();
    return { x: r.left + (fx + 0.5) * r.width / c.width, y: r.top + (fy + 0.5) * r.height / c.height };
  }
  // The 640×480 art of menu screens sits centred in the framebuffer (STD_SCREEN_X/Y).
  std(x, y) {
    const c = this.canvas;
    return [((c.width - 640) >> 1) + x, ((c.height - 480) >> 1) + y];
  }

  mouse(type, fx, fy, buttons, button) {
    const p = this.toClient(fx, fy), w = this.win;
    this.canvas.dispatchEvent(new w.MouseEvent(type, { bubbles: true, cancelable: true, view: w,
      clientX: p.x, clientY: p.y, screenX: p.x, screenY: p.y, button: button || 0, buttons: buttons || 0 }));
  }
  // A click the engine sees: it polls the button once a frame, so each state lasts a few frames.
  async click(fx, fy, button) {
    const b = button === 2 ? 2 : 1;
    this.mouse('mousemove', fx, fy, 0);
    await sleep(60);
    this.mouse('mousedown', fx, fy, b, button || 0);
    await sleep(80);
    this.mouse('mouseup', fx, fy, 0, button || 0);
    await sleep(60);
  }
  async move(fx, fy) { this.mouse('mousemove', fx, fy, 0); await sleep(60); }

  // The fingers get large numbers, as on iOS: Chrome counts from 0, and code that judged by the number passed here.
  touch(type, points, changed) {
    const w = this.win, c = this.canvas;
    const mk = (p) => new w.Touch({ identifier: 1735482900 + p.id, target: c, clientX: p.x, clientY: p.y, screenX: p.x, screenY: p.y, pageX: p.x, pageY: p.y, radiusX: 4, radiusY: 4, force: 1 });
    const all = points.map(mk), ch = (changed || points).map(mk);
    c.dispatchEvent(new w.TouchEvent(type, { bubbles: true, cancelable: true, view: w,
      touches: type === 'touchend' || type === 'touchcancel' ? all.filter((t) => !ch.some((x) => x.identifier === t.identifier)) : all,
      targetTouches: all, changedTouches: ch }));
  }
  // A one-finger tap at framebuffer px.
  async tap(fx, fy, holdMs) {
    const p = this.toClient(fx, fy), pt = { id: 1, x: p.x, y: p.y };
    this.touch('touchstart', [pt]);
    await sleep(holdMs || 90);
    this.touch('touchend', [pt]);
    await sleep(80);
  }

  key(type, key, code, keyCode) {
    const w = this.win;
    this.canvas.dispatchEvent(new w.KeyboardEvent(type, { key, code: code || key, keyCode: keyCode || 0, which: keyCode || 0, bubbles: true, cancelable: true }));
  }
  async press(key, code, keyCode) { this.key('keydown', key, code, keyCode); await sleep(80); this.key('keyup', key, code, keyCode); await sleep(60); }

  // Wait for screen s, and until it has settled: the engine's raw screen calls (fades 13, message
  // boxes 14, which the page does not pass on to __ja2Screen) end on s and stay for 800 ms. Input
  // during a fade is dropped.
  async waitScreen(s, ms) {
    await waitFor(() => this.screen() === s, ms || 20000, 'screen ' + s + ' (now ' + this.screen() + ')');
    let n = this.screens.length, since = performance.now();
    await waitFor(() => {
      if (this.screens.length !== n) { n = this.screens.length; since = performance.now(); }
      return (!n || this.screens[n - 1] === s) && performance.now() - since > 800;
    }, ms || 20000, 'screen ' + s + ' to settle (last raw screens ' + this.screens.slice(-4).join(',') + ')');
  }

  saves() { try { return this.FS.readdir('/userdata/.ja2/SavedGames').filter((n) => n[0] !== '.'); } catch (e) { return []; } }

  destroy() {
    if (!this.iframe) return;
    try { this.win.__ja2Controls && this.win.__ja2Controls.destroy(); } catch (e) {}
    this.iframe.src = 'about:blank';
    this.iframe.remove();
    this.iframe = null;
  }
}

// --- Frames: PNG in tests/out/frames/<engine>/<name>.png, compared with the reference engine's -----

function frameToCanvas(f) {
  const c = document.createElement('canvas');
  c.width = f.w; c.height = f.h;
  c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(f.data.buffer, f.data.byteOffset, f.data.length), f.w, f.h), 0, 0);
  return c;
}
async function putFile(path, blob) {
  const r = await fetch('out/' + path, { method: 'PUT', body: blob });
  if (!r.ok) throw new Error('could not store tests/out/' + path + ' (' + r.status + '): is this tests/serve.sh?');
}
async function loadFrame(path) {
  const r = await fetch('out/' + path, { cache: 'no-store' });
  if (!r.ok) return null;
  const bmp = await createImageBitmap(await r.blob());
  const c = document.createElement('canvas');
  c.width = bmp.width; c.height = bmp.height;
  const x = c.getContext('2d');
  x.drawImage(bmp, 0, 0);
  return { w: c.width, h: c.height, data: new Uint8Array(x.getImageData(0, 0, c.width, c.height).data.buffer) };
}
// Share of pixels where a channel differs by more than tol, inside rect [x, y, w, h] (default all) and
// outside the rect ignore.
function frameDiff(a, b, rect, tol, ignore) {
  if (a.w !== b.w || a.h !== b.h) return { ratio: 1, size: a.w + 'x' + a.h + ' vs ' + b.w + 'x' + b.h };
  const [rx, ry, rw, rh] = rect || [0, 0, a.w, a.h], t = tol == null ? 8 : tol;
  let n = 0;
  const mask = new Uint8Array(a.w * a.h), [ix, iy, iw, ih] = ignore || [0, 0, 0, 0];
  for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) {
    if (x >= ix && x < ix + iw && y >= iy && y < iy + ih) continue;
    const i = (y * a.w + x) * 4;
    if (Math.abs(a.data[i] - b.data[i]) > t || Math.abs(a.data[i + 1] - b.data[i + 1]) > t || Math.abs(a.data[i + 2] - b.data[i + 2]) > t) { n++; mask[y * a.w + x] = 1; }
  }
  return { ratio: n / (rw * rh), pixels: n, mask };
}
function diffImage(a, d) {
  const out = { w: a.w, h: a.h, data: new Uint8Array(a.data.length) };
  for (let i = 0, p = 0; i < a.data.length; i += 4, p++) {
    const g = (a.data[i] + a.data[i + 1] + a.data[i + 2]) / 9;
    if (d.mask[p]) { out.data[i] = 255; out.data[i + 1] = 0; out.data[i + 2] = 255; }
    else { out.data[i] = out.data[i + 1] = out.data[i + 2] = g; }
    out.data[i + 3] = 255;
  }
  return out;
}
const toPng = (f) => new Promise((r) => frameToCanvas(f).toBlob(r, 'image/png'));

// Store the frame under the engine under test; compare with the reference engine's frame of the
// same name. maxRatio: share of pixels allowed to differ (animations, blinking cursors).
async function checkFrame(t, f, name, opts) {
  const o = Object.assign({ maxRatio: 0.001, rect: null, tol: 8 }, opts);
  await putFile('frames/' + ENGINE_ID + '/' + name + '.png', await toPng(f));
  if (ENGINE_ID === REF) { t.note(name + ': stored as reference'); return; }
  const ref = await loadFrame('frames/' + REF + '/' + name + '.png');
  if (!ref) { t.note(name + ': no reference frame from ' + REF + ' yet (run the suite with ?engine=' + REF + ' first)'); return; }
  const d = frameDiff(f, ref, o.rect, o.tol, o.ignore);
  if (d.ratio > o.maxRatio) {
    if (d.mask) await putFile('frames/' + ENGINE_ID + '/' + name + '.diff.png', await toPng(diffImage(f, d)));
    t.fail(name + ': ' + (d.size || (d.ratio * 100).toFixed(3) + '% of pixels differ from ' + REF + ' (allowed ' + (o.maxRatio * 100).toFixed(3) + '%)') +
           ', see tests/out/frames/' + ENGINE_ID + '/' + name + '.diff.png');
  } else t.note(name + ': matches ' + REF + ' (' + (d.ratio * 100).toFixed(3) + '% differ)');
}

// Average colour and share of non-black pixels in a rect: for "is something drawn here".
function frameStats(f, rect) {
  const [rx, ry, rw, rh] = rect || [0, 0, f.w, f.h];
  let lit = 0, sum = 0;
  for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) {
    const i = (y * f.w + x) * 4, v = f.data[i] + f.data[i + 1] + f.data[i + 2];
    sum += v; if (v > 24) lit++;
  }
  return { lit: lit / (rw * rh), mean: sum / (3 * rw * rh) };
}
