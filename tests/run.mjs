#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
// Runs the regression suites (run.html) in the headless Chrome, several sessions at a time, each in a
// browser of its own, and prints the result. Starts tests/serve.sh itself when nothing answers.
//
//   node tests/run.mjs                     everything
//   node tests/run.mjs --only '^phone'     sessions and tests whose "session: name" matches
//   node tests/run.mjs --engine <hash>     another engine
//   node tests/run.mjs --jobs 1            one after the other (default 3)
//   node tests/run.mjs --all               print the passed tests as well
//
// The merged result is tests/out/results/latest.json, as from the page. Exit code 1 when a test failed.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, REPO, ORIGIN } from './browser.mjs';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i < 0 ? def : args[i + 1]; };
const only = opt('only', ''), engine = opt('engine', ''), jobs = +opt('jobs', 3), all = args.includes('--all');
const only_ = only ? new RegExp(only, 'i') : null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const answers = () => fetch(ORIGIN + '/tests/run.html', { method: 'HEAD' }).then((r) => r.ok, () => false);

let server = null;
if (!await answers()) {
  server = spawn('bash', [join(REPO, 'tests/serve.sh')], { env: { ...process.env, PORT: new URL(ORIGIN).port }, stdio: 'ignore' });
  for (let i = 0; i < 50 && !await answers(); i++) await sleep(200);
}

const url = (o) => ORIGIN + '/tests/run.html?' + new URLSearchParams({ ...(engine ? { engine } : {}), ...o }).toString();
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// One session in a browser of its own → its results. only: a regex for the page, exact for the session.
async function run(session) {
  const { browser, close } = await launch({ w: 1500, h: 900 });
  try {
    const page = await browser.newPage();
    page.on('dialog', (d) => d.accept());
    await page.goto(url({ auto: '', only: '^' + escape(session.name) + ': (' + session.tests.map(escape).join('|') + ')$' }), { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__testResults, { timeout: 900000, polling: 250 });
    return await page.evaluate(() => window.__testResults);
  } catch (e) {
    return { tests: [{ name: 'session', session: session.name, status: 'fail', ms: null, notes: [], failures: ['the browser broke off: ' + e.message] }] };
  } finally { await close(); }
}

let code = 1;
try {
  // The sessions, from the page itself.
  const { browser, close } = await launch({ w: 800, h: 600 });
  const page = await browser.newPage();
  await page.goto(url({}), { waitUntil: 'load' });
  const sessions = (await page.evaluate(() => SESSIONS.map((s) => ({ name: s.name, tests: s.tests.map((t) => t.name) }))))
    .map((s) => ({ ...s, tests: s.tests.filter((t) => !only_ || only_.test(s.name + ': ' + t)) }))
    .filter((s) => s.tests.length);
  await close();

  const started = new Date().toISOString(), out = new Array(sessions.length);
  // The longest first, so that no long one is left over at the end.
  const queue = sessions.map((s, i) => i).sort((a, b) => sessions[b].tests.length - sessions[a].tests.length);
  await Promise.all(Array.from({ length: Math.max(1, jobs) }, async () => {
    for (let i; (i = queue.shift()) != null;) {
      out[i] = await run(sessions[i]);
      const bad = out[i].tests.filter((t) => t.status !== 'pass').length;
      console.log((bad ? 'FAIL ' : 'pass ') + sessions[i].name + ': ' + (out[i].tests.length - bad) + ' of ' + out[i].tests.length);
    }
  }));

  const first = out.find((r) => r.engine) || {}, tests = out.flatMap((r) => r.tests);
  const n = (st) => tests.filter((t) => t.status === st).length;
  const merged = { engine: first.engine, ref: first.ref, started, finished: new Date().toISOString(), userAgent: first.userAgent, tests,
                   summary: { pass: n('pass'), fail: n('fail'), skip: n('skip') } };
  const dir = join(REPO, 'tests/out/results');
  mkdirSync(dir, { recursive: true });
  for (const f of ['latest.json', merged.engine + '-' + started.replace(/[:.]/g, '-') + '.json']) writeFileSync(join(dir, f), JSON.stringify(merged, null, 2));
  console.log('\nengine ' + merged.engine + ': ' + merged.summary.pass + ' passed, ' + merged.summary.fail + ' failed, ' + merged.summary.skip +
              ' skipped, ' + Math.round((Date.now() - Date.parse(started)) / 1000) + ' s');
  for (const t of tests) {
    if (t.status === 'pass' && !all) continue;
    console.log('  ' + t.status + '  ' + t.session + ': ' + t.name + (t.ms != null ? ' (' + t.ms + ' ms)' : ''));
    t.failures.forEach((f) => console.log('         FAIL ' + f.slice(0, 500)));
    t.notes.forEach((f) => console.log('         ' + f.slice(0, 300)));
  }
  code = merged.summary.fail || merged.summary.skip ? 1 : 0;
} finally { if (server) server.kill(); }
process.exit(code);
