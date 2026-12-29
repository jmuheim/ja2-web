// SPDX-License-Identifier: GPL-3.0-or-later
// Drives the game in the headless Chrome (browser.mjs) for scripts and scenarios: boots it, loads any
// savegame file, taps with real touch events (CDP, isTrusted), reads the game state the engine reports,
// takes screenshots.
//
//   const g = await Ja2.start({ w: 1194, h: 834, touch: true });
//   await g.load('/path/to/some.sav');            // → tactical screen (or the map it was saved on)
//   await g.doubleTap(x, y);  g.state();  await g.shot('name');
//   await g.stop();
//
// The savegames never leave the browser: the page's backup to the server is switched off after boot.
import { readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch, REPO, ORIGIN } from './browser.mjs';

export const SCREEN = { GAME: 5, MAP: 9, LAPTOP: 10, FADE: 13, MSG_BOX: 14, MAINMENU: 15, SAVE_LOAD: 17, OPTIONS: 18 };
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SAVES = '/userdata/.ja2/SavedGames';

export class Ja2 {
  // opts: w, h, touch, dpr, query (added to index.html?), engine (hash), log (print the page's console),
  // ua (user agent, e.g. to be an iPhone), origin (another server), saves: true (leave the backup on)
  static async start(opts = {}) {
    const g = new Ja2();
    g.opts = { w: 1194, h: 834, touch: true, ...opts };
    g.errors = [];
    const { browser, close } = await launch(g.opts);
    g.browser = browser; g.closeBrowser = close;
    const page = g.page = await browser.newPage();
    page.on('console', (m) => {
      const t = m.text();
      if (/GPU stall/.test(t)) return;
      if (m.type() === 'error') g.errors.push(t);
      if (g.opts.log) console.log('[page]', m.type(), t.slice(0, 300));
    });
    page.on('pageerror', (e) => g.errors.push(String(e)));
    page.on('dialog', (d) => d.accept());
    if (g.opts.ua) await page.setUserAgent(g.opts.ua);
    await g.boot();
    return g;
  }
  async boot() {
    const q = ['autoplay', this.opts.engine ? 'engine=' + this.opts.engine : '', this.opts.query].filter(Boolean).join('&');
    await this.page.goto((this.opts.origin || ORIGIN) + '/index.html?' + q, { waitUntil: 'domcontentloaded' });
    await this.wait(() => window.__ja2Booted && window.__ja2Screen === 15, 180000, 'the main menu');
    if (!this.opts.saves) await this.page.evaluate(() => { window.__macSaves = false; });
    await sleep(1500);
  }
  async stop() { await this.closeBrowser(); }

  eval(fn, ...args) { return this.page.evaluate(fn, ...args); }
  async wait(fn, ms, what, ...args) {
    try { return await this.page.waitForFunction(fn, { timeout: ms || 20000, polling: 50 }, ...args); }
    catch (e) { throw new Error('timed out after ' + (ms || 20000) + ' ms waiting for ' + (what || fn)); }
  }
  state() { return this.eval(() => window.__ja2GameState); }
  screen() { return this.eval(() => window.__ja2Screen); }

  // Any savegame file: from the main menu through the load screen, later through quick load.
  async load(file) {
    const data = readFileSync(file).toString('base64');
    const put = (name) => this.eval((name, b64, dir) => {
      const s = atob(b64), u = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
      try { FS.mkdirTree(dir); } catch (e) {}
      FS.writeFile(dir + '/' + name, u);
    }, name, data, SAVES);
    if (await this.screen() === SCREEN.MAINMENU) {
      await this.eval((dir) => FS.readdir(dir).filter((n) => /\.sav$/i.test(n)).forEach((n) => FS.unlink(dir + '/' + n)), SAVES);
      await put('scenario.sav');
      const c = await this.eval(() => { const c = document.getElementById('canvas'); return [c.width, c.height]; });
      const ox = (c[0] - 640) >> 1, oy = (c[1] - 480) >> 1;
      await this.clickFb(c[0] >> 1, oy + 277 + 37 + 12);                  // Continue saved game
      await this.wait((s) => window.__ja2Screen === s, 20000, 'the load screen', SCREEN.SAVE_LOAD);
      await sleep(1500);                                                   // it fades in and drops clicks meanwhile
      await this.clickFb(ox + 217, oy + 64); await sleep(300);
      await this.clickFb(ox + 163, oy + 450);
    } else {
      if (await this.screen() === SCREEN.MAP) await this.toTactical();
      await put('QuickSave.sav');
      await this.wait(() => window.__ja2GameState && window.__ja2GameState.canLoad, 15000, 'quick load to be possible');
      await this.eval(() => { window.__ja2GameState = null; window.Module._ja2_quick_load(); });
    }
    // On the map a save may stand without a loaded sector; Escape then loads it.
    await this.wait(() => window.__ja2GameState && (window.__ja2Screen === 5 && window.__ja2GameState.sector || window.__ja2Screen === 9), 90000, 'the savegame to load');
    await sleep(1500);
    if (await this.screen() === SCREEN.MAP) await this.toTactical();
  }
  async toTactical() {
    await this.key('Escape');
    await this.wait(() => window.__ja2Screen === 5 && window.__ja2GameState && window.__ja2GameState.sector, 30000, 'the tactical screen');
    await sleep(1000);
  }

  // --- Input. client(): framebuffer px → window px.
  client(fx, fy) {
    return this.eval((fx, fy) => {
      const c = document.getElementById('canvas'), r = c.getBoundingClientRect();
      return { x: r.left + (fx + 0.5) * r.width / c.width, y: r.top + (fy + 0.5) * r.height / c.height };
    }, fx, fy);
  }
  async clickFb(fx, fy) {
    const p = await this.client(fx, fy);
    if (this.opts.touch) return this.tap(p.x, p.y);
    await this.page.mouse.move(p.x, p.y); await sleep(60);
    await this.page.mouse.down(); await sleep(80); await this.page.mouse.up(); await sleep(60);
  }
  async tap(x, y, hold) { const t = await this.page.touchscreen.touchStart(x, y); await sleep(hold || 80); await t.end(); }
  async doubleTap(x, y, gap) { await this.tap(x, y, 70); await sleep(gap || 110); await this.tap(x, y, 70); }
  longPress(x, y) { return this.tap(x, y, 450); }
  async twoFingerTap(x, y) {
    const a = await this.page.touchscreen.touchStart(x - 40, y), b = await this.page.touchscreen.touchStart(x + 40, y);
    await sleep(90); await a.end(); await b.end();
  }
  async key(k) { await this.page.keyboard.down(k); await sleep(80); await this.page.keyboard.up(k); await sleep(60); }

  // A screenshot into screenshots/ (not in git).
  async shot(name) {
    const dir = join(REPO, 'screenshots');
    mkdirSync(dir, { recursive: true });
    const p = join(dir, name + '.png');
    await this.page.screenshot({ path: p });
    return p;
  }
}
