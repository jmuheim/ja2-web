// SPDX-License-Identifier: GPL-3.0-or-later
// Starts the headless Chrome of the tests (Puppeteer's chrome-headless-shell in tests/.browsers).
//
// Claude's sandbox forbids the Mach ports Chrome's processes talk through, so there Chrome runs in one
// process (--single-process). Outside the sandbox set JA2_CHROME_MULTI=1 for a normal start. The
// flags and what each is for: decisions/2026-12-29-headless-chrome-for-the-tests.md.
import puppeteer from 'puppeteer';
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const TESTS = dirname(fileURLToPath(import.meta.url));
export const REPO = dirname(TESTS);
export const ORIGIN = process.env.JA2_TEST_ORIGIN || 'http://localhost:8797';

function shell() {
  const dir = join(TESTS, '.browsers', 'chrome-headless-shell');
  const v = readdirSync(dir).filter((n) => /^mac/.test(n)).sort().pop();
  const sub = readdirSync(join(dir, v)).find((n) => /^chrome-headless-shell/.test(n));
  return join(dir, v, sub, 'chrome-headless-shell');
}

// opts: w, h (CSS px of the window), touch, dpr
export async function launch(opts = {}) {
  const base = process.env.JA2_CHROME_TMP || '/private/tmp/claude-501/chr';
  mkdirSync(join(base, 'tmp'), { recursive: true });
  const profile = mkdtempSync(join(base, 'p-'));
  const multi = !!process.env.JA2_CHROME_MULTI;
  const browser = await puppeteer.launch({
    executablePath: shell(),
    headless: 'shell',
    pipe: true,
    userDataDir: profile,
    protocolTimeout: 600000,
    env: { ...process.env, MAC_CHROMIUM_TMPDIR: join(base, 'tmp'), HOME: base },
    args: [
      '--no-sandbox',
      ...(multi ? [] : ['--single-process', '--no-zygote', '--in-process-gpu']),
      '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
      '--enable-features=SharedArrayBuffer',
      '--autoplay-policy=no-user-gesture-required', '--mute-audio',
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
    ],
    defaultViewport: { width: opts.w || 1194, height: opts.h || 834, deviceScaleFactor: opts.dpr || 1, hasTouch: !!opts.touch, isMobile: false },
  });
  const close = async () => { try { await browser.close(); } catch (e) {} rmSync(profile, { recursive: true, force: true }); };
  return { browser, close };
}
