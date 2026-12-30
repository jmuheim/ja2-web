// SPDX-License-Identifier: GPL-3.0-or-later
// Builds test savegames with the game's own test keys (Ctrl held, "iguana" typed: the German game's
// cheat word) from the frozen ones in tests/saves/. The results go to tests/saves/ too; none of them
// is in git, but how they are made is: here.
//
//   node tests/make-saves.mjs [name…]          all of them, or only the named ones; needs tests/serve.sh
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Ja2, sleep } from './drive.mjs';
import { REPO } from './browser.mjs';

const DIR = join(REPO, 'tests/saves');
const WORD = 'iguana';
const KIT = [1052, 712], HAND = [805, 790], HAND2 = [805, 818];   // Cliff's pocket with the first aid kit, a merc's hands (1194×834)

const diag = (g) => g.eval(() => { Module._ja2_diag(); return JSON.parse(window.__ja2Diag); });
const merc = async (g, name) => (await g.state()).mercs.find((m) => m.name === name);

async function chord(g, mod, key) {
  const k = g.page.keyboard;
  await k.down(mod); await k.press(key, { delay: 70 }); await k.up(mod); await sleep(250);
}
async function point(g, x, y) {
  await g.page.mouse.move(x - 9, y - 4); await sleep(150);
  await g.page.mouse.move(x, y); await sleep(350);
}
async function cheats(g) {
  const k = g.page.keyboard;
  await k.down('Control');
  for (const c of WORD) { await k.press(c, { delay: 60 }); await sleep(80); }
  await k.up('Control'); await sleep(400);
}
// The person or merc in the middle of the screen; where they stand on it.
async function lookAt(g, name) {
  await g.eval((name) => {
    Module._ja2_world_report();
    const w = JSON.parse(window.__ja2World);
    const p = w.people.find((p) => p.name === name) || window.__ja2GameState.mercs.find((p) => p.name === name);
    Module._ja2_look_at(p.id != null ? p.id : p.profile, 0);
  }, name);
  await sleep(1300);
  const l = (await g.state()).look;
  return { x: l.x, y: l.y };
}
async function select(g, name) {
  for (let i = 0; i < 8 && !(await merc(g, name)).sel; i++) { await g.key('Space'); await sleep(200); }
  if (!(await merc(g, name)).sel) throw new Error(name + ' could not be selected');
}
async function save(g, name) {
  if (!await g.eval(() => Module._ja2_quick_save())) throw new Error('no quick save here');
  await sleep(1500);
  const b = await g.eval(() => {
    const u = FS.readFile('/userdata/.ja2/SavedGames/QuickSave.sav');
    let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
    return btoa(s);
  });
  writeFileSync(join(DIR, name + '.sav'), Buffer.from(b, 'base64'));
  console.log(name + '.sav');
}

// Every recipe starts from a save in tests/saves/, with the cheat keys on.
const MAKE = {
  // Cliff in the bar of Drassen, right in front of Herve at the counter, who is in sight.
  'c13-at-the-counter': async (g) => {
    let p = await lookAt(g, 'Herve');
    await point(g, p.x + 20, p.y + 30); await chord(g, 'Alt', 't'); await sleep(500);
    await point(g, p.x, p.y); await g.key('l'); await sleep(200);          // look that way
    await g.page.mouse.down(); await sleep(80); await g.page.mouse.up(); await sleep(2500);
    await lookAt(g, 'Herve');
    if (!(await g.state()).look.seen) throw new Error('Herve is not in sight');
  },
  // Hitman bleeding on the open street beside Cliff, who is selected, his first aid kit in hand.
  'c13-wounded': async (g) => {
    const p = await lookAt(g, 'Herve'), x = p.x - 140, y = p.y - 170;
    await point(g, x, y); await chord(g, 'Alt', 't'); await sleep(500);
    await select(g, 'Hitman');
    await lookAt(g, 'Herve');                                            // selecting may move the view
    await point(g, x + 40, y + 20); await chord(g, 'Alt', 't'); await sleep(700);
    const h = (await merc(g, 'Hitman')).pos;
    const life = async () => (await diag(g)).sel.life, before = await life();
    for (let i = 0; i < 3 && await life() > 55; i++) {
      await point(g, h.x, h.y - 20); await chord(g, 'Control', 'h'); await sleep(3000);
    }
    console.log('  Hitman: life ' + before + ' → ' + await life());
    await select(g, 'Cliff');
    for (const [kx, ky] of [KIT, HAND, KIT]) await g.clickFb(kx, ky);    // the kit into the hand, the gun away
    await lookAt(g, 'Herve');
  },
  // Cliff on a flat roof, up the street from the bar (nobody can walk on the bar's gabled one).
  'c13-on-the-roof': async (g) => {
    const p = await lookAt(g, 'Herve');
    await g.key('Tab'); await sleep(600);
    await point(g, p.x - 332, p.y - 377); await chord(g, 'Alt', 't'); await sleep(700);
  },
  // Cliff at the edge of that roof and an enemy on the street below, whom he sees: a battle, our turn. The tests know
  // the enemy's place from Cliff's (ENEMY_BELOW in suite-engine.js).
  'c13-enemy-below': async (g) => {
    const p = await lookAt(g, 'Herve'), x = p.x - 89, y = p.y - 224;     // the street, with the roofs shown
    await g.key('Tab'); await sleep(600);
    await point(g, p.x - 234, p.y - 364); await chord(g, 'Alt', 't'); await sleep(700);
    await point(g, x, y); await g.key('l'); await sleep(200);            // look down there
    await g.page.mouse.down(); await sleep(80); await g.page.mouse.up(); await sleep(2000);
    await g.key('Tab'); await sleep(600);
    await point(g, x, y - 50); await chord(g, 'Alt', 'b');               // 50 px: the roofs are gone
    await g.wait(() => window.__ja2GameState.battle && window.__ja2GameState.ourTurn, 15000, 'Cliff to see the enemy');
    await sleep(3000);
  },
  // Hitman on that roof, his hand grenade in the hand; real time. The street is on his right.
  'c13-grenade-on-the-roof': async (g) => {
    await select(g, 'Hitman');
    const p = await lookAt(g, 'Herve');
    await g.key('Tab'); await sleep(600);
    await point(g, p.x - 234, p.y - 364); await chord(g, 'Alt', 't'); await sleep(700);
    for (const at of [HAND2, HAND, HAND2]) await g.clickFb(...at);       // the grenade into the hand, the gun away
    await sleep(500);
  },
  // Hitman beside the house up the street, his hand grenade in the hand; real time, the roofs not shown. Its large room
  // has been looked into, so the game leaves that roof away; the small one at the right has kept its roof.
  'c13-grenade-beside-the-house': async (g) => {
    await select(g, 'Hitman');
    await g.eval((tile) => Module._ja2_look_at_tile(tile, 0, 0), 88 * 160 + 80); await sleep(1500);
    await point(g, 790, 420); await chord(g, 'Alt', 't'); await sleep(700);
    for (const at of [HAND2, HAND, HAND2]) await g.clickFb(...at);
    await sleep(500);
  },
  // All four in Drassen's mine sector, D13, in front of the mine: teleported to the edge of C13, out through it, and on
  // to the mine; no enemies are left there. Needs an engine with ja2_exit (WebExits.cc).
  'd13-at-the-mine': async (g) => {
    const exit = (dir) => g.eval((d) => window.__ja2GameState.exits.find((e) => e.dir === d), dir);
    await g.eval(() => Module._ja2_mark_exits(1)); await sleep(300);
    const all = (await g.state()).mercs.map((m) => m.name);
    // Everybody beside the exit: the view goes there while nobody is near enough to leave.
    async function gather(dir, dx, dy) {
      let n = 0;
      for (const name of all) {
        await select(g, name);
        if (!(await exit(dir)).on) { await g.eval((id) => Module._ja2_exit(id), (await exit(dir)).id); await sleep(900); }
        for (let i = 0; i < 8; i++, n++) {
          const e = await exit(dir), x = e.x + dx + 40 * (n % 4), y = Math.min(e.y + dy, 760) + 20 * (n >> 2);
          await point(g, x, y); await chord(g, 'Alt', 't'); await sleep(400);
          const p = (await merc(g, name)).pos;
          if (p && Math.abs(p.x - x) < 45 && Math.abs(p.y - y) < 45) { n++; break; }
        }
      }
    }
    await gather('south', -250, -130);
    await g.eval((id) => Module._ja2_exit(id), (await exit('south')).id); await sleep(1000);
    await g.key('Enter');                                                // "OK": the whole squad, to the sector
    await g.wait(() => window.__ja2Screen === 5 && window.__ja2GameState.sector === 'D13' && window.__ja2GameState.exits, 20000, 'D13');
    await sleep(1500);
    await chord(g, 'Alt', 'o');                                          // one who strolls about would find them after a while
    await sleep(4000);
    await gather('down', 40, 20);
    const s = await g.state();
    if (s.battle || s.enemies || s.mercs.length !== all.length) throw new Error('not everybody came along in peace');
    await g.eval(() => Module._ja2_mark_exits(0));
  },
};

if (process.argv[1] && process.argv[1].endsWith('make-saves.mjs')) {
  const names = process.argv.slice(2);
  await Promise.all(Object.keys(MAKE).filter((n) => !names.length || names.includes(n)).map(async (name) => {
    const g = await Ja2.start({ w: 1194, h: 834, touch: false });
    try {
      await g.load(join(DIR, 'c13-bar-door.sav')); await sleep(1000);
      await cheats(g);
      await MAKE[name](g);
      await g.shot('save-' + name);
      await save(g, name);
    } finally { await g.stop(); }
  }));
  process.exit(0);
}
