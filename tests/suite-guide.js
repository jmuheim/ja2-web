// SPDX-License-Identifier: GPL-3.0-or-later
// The in-game guide on its own (tests/guide-stub.html): when its button shows, where the overlay
// opens, spoiler levels, categories, hidden places. That the engine's map reads reach it, and the
// button on the real screens, is in the engine suite.
'use strict';

class GuideStub {
  async open(screen) {
    // The engine suite's guide shares this origin's settings: start from none.
    try { localStorage.removeItem('ja2_guide'); localStorage.removeItem('ja2_guide_map'); } catch (e) {}
    const f = this.iframe = document.createElement('iframe');
    f.style.cssText = 'width:1024px;height:768px;border:0;display:block';
    f.src = 'guide-stub.html';
    document.getElementById('stage').appendChild(f);
    await waitFor(() => f.contentWindow && f.contentWindow.ready, 10000, 'the guide stub');
    if (screen != null) this.screen(screen);
    return this;
  }
  get win() { return this.iframe.contentWindow; }
  get doc() { return this.iframe.contentDocument; }
  get guide() { return this.win.__ja2Guide; }
  get btn() { return this.doc.getElementById('ja2-guide-btn'); }
  get box() { return this.doc.getElementById('ja2-guide'); }
  screen(s) { this.win.__ja2Screen = s; this.guide.update(); }
  loadMap(file) { this.win.FS.open('/game/maps/' + file, 'r'); }
  async show() {
    this.btn.click();
    await waitFor(() => this.box && this.box.querySelector('.entry'), 5000, 'the guide to render');
  }
  // A click by event: the sector cells are SVG elements, which have no click().
  click(sel) { const el = this.box.querySelector(sel); if (!el) throw new Error('no ' + sel); el.dispatchEvent(new this.win.MouseEvent('click', { bubbles: true, cancelable: true })); }
  tip(id) { return this.box.querySelector('[data-tip="' + id + '"]'); }
  destroy() {
    try { this.win.localStorage.removeItem('ja2_guide'); this.win.localStorage.removeItem('ja2_guide_map'); } catch (e) {}
    this.iframe.remove();
  }
}

function guideTest(test, name, fn, screen) {
  test(name, async (t) => {
    const s = await new GuideStub().open(screen);
    try { await fn(t, s); } finally { s.destroy(); }
  });
}

session('guide overlay (no engine)', { game: false }, (test) => {
  guideTest(test, 'the button shows on the tactical screen, the map, the laptop and the shop only', async (t, s) => {
    const shownOn = {};
    [[5, 'tactical'], [9, 'map'], [10, 'laptop'], [19, 'shop'], [15, 'main menu'], [18, 'options'], [17, 'save/load']].forEach(([id, name]) => {
      s.screen(id);
      shownOn[name] = !s.btn.hidden;
    });
    t.eq(shownOn, { tactical: true, map: true, laptop: true, shop: true, 'main menu': false, options: false, 'save/load': false }, 'where the button shows');
  });

  guideTest(test, 'opens at the sector loaded last, marked as here', async (t, s) => {
    s.loadMap('b13.dat');
    t.eq(s.guide.current(), 'B13', 'a loose map file opened for reading is taken as loaded');
    s.loadMap('b13_a.dat');
    t.eq(s.guide.current(), 'B13', 'the variant map (_A) counts as the same sector');
    s.loadMap('a10_b1.dat');
    t.eq(s.guide.current(), 'A10_B1', 'underground levels keep their _B1');
    s.loadMap('b13.dat');
    await s.show();
    t.ok(s.btn.hidden, 'the button hides while the overlay is open');
    t.ok(s.box.querySelector('[data-tab=map]').classList.contains('on'), 'the Map tab is on');
    t.eq(s.box.querySelector('.entry h2').textContent, 'Drassen airport', 'the entry for B13');
    t.ok(s.box.querySelector('.entry .here'), '"you are here"');
    t.ok(s.box.querySelectorAll('[data-s]').length >= 200, 'the 16×16 grid can be tapped');
    s.click('[data-s="A9"]');
    t.eq(s.box.querySelector('.entry h2').textContent, 'Omerta', 'a tap on A9 shows Omerta');
    t.ok(!s.box.querySelector('.entry .here'), 'not marked as here');
  });

  guideTest(test, 'tips come grouped by category; a single tip stands alone', async (t, s) => {
    s.loadMap('b13.dat');
    await s.show();
    // B13 with the defaults (essential and warning on): two essential tips in a group, one warning tip.
    const grp = s.box.querySelector('[data-grp="B13|essential"]');
    t.ok(grp && /2 tips/.test(grp.textContent), 'the essential tips are a group of two, collapsed');
    t.ok(!s.tip('drassen-airport'), 'its tips are hidden while collapsed');
    t.ok(s.tip('drassen-pablo'), 'the single warning tip is shown on its own');
    grp.click();
    t.ok(s.tip('drassen-airport'), 'a tap on the group opens it');
    s.click('[data-grp="B13|essential"]');
    t.ok(!s.tip('drassen-airport'), 'another tap closes it');
  });

  guideTest(test, 'spoiler levels: one tap per level, Hide closes them again', async (t, s) => {
    s.loadMap('b13.dat');
    await s.show();
    const id = 'drassen-pablo';
    t.eq(s.tip(id).querySelectorAll('p').length, 0, 'no level open at first');
    t.eq(s.tip(id).querySelector('.more').textContent, 'Tap for a hint', 'it offers a hint');
    for (let i = 1; i <= 3; i++) { s.tip(id).click(); t.eq(s.tip(id).querySelectorAll('p').length, i, i + ' level(s) open after ' + i + ' tap(s)'); }
    t.ok(!s.tip(id).querySelector('.more'), 'all levels open: no more to tap');
    t.ok(s.tip(id).querySelector('.src'), 'the sources are shown at the end');
    s.tip(id).querySelector('[data-hide]').click();
    t.eq(s.tip(id).querySelectorAll('p').length, 0, 'Hide closes all levels');
  });

  guideTest(test, 'Open all, Close all, Always show full contents', async (t, s) => {
    s.loadMap('b13.dat');
    await s.show();
    const all = () => s.box.querySelector('[data-act=alltips]');
    t.eq(all().textContent, 'Open all', 'Open all is offered');
    all().click();
    t.ok(s.tip('drassen-airport') && s.tip('drassen-airport').querySelectorAll('p').length === 1, 'groups open, each tip at its first hint');
    t.eq(s.tip('drassen-pablo').querySelectorAll('p').length, 1, 'the single tip too');
    t.eq(all().textContent, 'Close all', 'then it says Close all');
    all().click();
    t.ok(!s.tip('drassen-airport') && s.tip('drassen-pablo').querySelectorAll('p').length === 0, 'Close all closes everything');
    const full = s.box.querySelector('[data-cat="*full"]');
    full.checked = true;
    full.dispatchEvent(new s.win.Event('change', { bubbles: true }));
    t.eq(s.tip('drassen-pablo').querySelectorAll('p').length, 3, 'full contents: every level of every tip');
    t.ok(s.tip('drassen-airport'), 'and every group open');
  });

  guideTest(test, 'categories: off by default are counted, a switch shows them', async (t, s) => {
    s.loadMap('b13.dat');
    await s.show();
    const off = s.box.querySelector('.entry .off');
    t.ok(off && /2 tips are in categories that are switched off/.test(off.textContent), 'the others are counted (' + (off && off.textContent) + ')');
    t.ok(!s.box.querySelector('[data-grp="B13|mechanic"]'), 'the mechanic tips are not shown');
    const cb = s.box.querySelector('.cats [data-cat=mechanic]');
    cb.checked = true;
    cb.dispatchEvent(new s.win.Event('change', { bubbles: true }));
    t.ok(s.box.querySelector('[data-grp="B13|mechanic"]'), 'switched on, they show');
    t.ok(!s.box.querySelector('.entry .off'), 'nothing is switched off here any more');
    const saved = JSON.parse(s.win.localStorage.getItem('ja2_guide') || '{}');
    t.ok(saved.cats && saved.cats.mechanic === true, 'the choice is kept in localStorage');
  });

  guideTest(test, 'the button counts the tips here, per category', async (t, s) => {
    s.loadMap('b13.dat');
    await waitFor(() => s.btn.querySelectorAll('.badges i').length, 5000, 'the badges');
    t.eq(Array.from(s.btn.querySelectorAll('.badges i')).map((i) => i.textContent), ['2', '1'], 'essential 2, warning 1');
    t.ok(/2 Essential, 1 Warning/.test(s.btn.title), 'named in the tooltip (' + s.btn.title + ')');
  });

  guideTest(test, 'hidden places stay empty until found', async (t, s) => {
    await s.show();
    s.click('[data-s="J9"]');
    t.ok(/No tips for this place/.test(s.box.querySelector('.entry').textContent), 'Tixa (J9) is not given away');
    const cb = s.box.querySelector('.cats [data-cat="*hidden"]');
    cb.checked = true;
    cb.dispatchEvent(new s.win.Event('change', { bubbles: true }));
    t.eq(s.box.querySelector('.entry h2').textContent, 'Tixa', '"Places not found yet" shows it');
    cb.checked = false;
    cb.dispatchEvent(new s.win.Event('change', { bubbles: true }));
    s.loadMap('j9.dat');
    s.click('[data-s="J9"]');
    t.eq(s.box.querySelector('.entry h2').textContent, 'Tixa', 'once a map there was loaded, it shows anyway');
  });

  // A made-up report in the shape of Module._ja2_world_report (engine patch 0006).
  const WORLD = { minute: 1440 + 13 * 60 + 37,
    people: [
      { id: 1, name: 'Ann', full: 'Ann A', kind: 'rpc', sector: 'G9', level: 0, team: false, dead: false, left: false, away: false },
      { id: 2, name: 'Bob', full: 'Bob B', kind: 'npc', sector: 'G9', level: 0, team: false, dead: false, left: false, away: false },
      { id: 3, name: 'Cy', full: 'Cy C', kind: 'npc', sector: 'G9', level: 1, team: false, dead: false, left: false, away: false },
      { id: 4, name: 'Dee', full: 'Dee D', kind: 'npc', sector: 'C5', level: 0, team: false, dead: true, left: false, away: false },
      { id: 5, name: 'Eve', full: 'Eve E', kind: 'aim', sector: null, team: false, dead: false, left: false, away: false },
      { id: 6, name: 'Fox', full: 'Fox F', kind: 'aim', sector: 'B13', level: 0, team: true, dead: false, left: false, away: false },
      { id: 7, name: 'RPC65', full: '', kind: 'rpc', sector: null, team: false, dead: false, left: false, away: false }],
    quests: [{ id: 0, name: 'Deliver Letter', state: 2 }, { id: 1, name: 'Food Route', state: 1 }, { id: 2, name: 'Terrorists', state: 0 }, { id: 23, name: 'No 23 Yet', state: 0 }],
    secrets: [{ sector: 'J9', sam: false, found: true }, { sector: 'K4', sam: false, found: false }],
    enemies: [{ sector: 'G9', level: 0, troops: 3, elites: 1, admins: 0, creatures: 0, cats: 0, moving: 2 },
              { sector: 'I16', level: 0, troops: 0, elites: 0, admins: 0, creatures: 0, cats: 5, moving: 0 }],
    items: { sector: 'G9', level: 0, list: [
      { name: 'Clip', n: 1, vis: 1 }, { name: 'Clip', n: 1, vis: 1 }, { name: 'Money', n: 500, money: true, vis: -2 },
      { name: 'Rifle', n: 1, vis: -4 }, { name: 'Mine', n: 1, vis: -3, trap: true }] } };

  guideTest(test, 'live game data: a switch only with an engine that reports it', async (t, s) => {
    await s.show();
    t.ok(!s.box.querySelector('[data-cat="*live"]'), 'no switch without the report');
    t.ok(s.box.querySelector('[data-tab=people]').hidden, 'no People tab');
    s.win.Module = { _ja2_world_report() { s.win.__ja2World = JSON.stringify(WORLD); return 1; } };
    s.click('[data-tab=map]');
    let cb = s.box.querySelector('.cats [data-cat="*live"]');
    t.ok(cb && !cb.checked, 'with the report the switch is there, off');
    t.ok(s.box.querySelector('[data-tab=people]').hidden, 'tabs only once it is on');
    s.click('[data-s="J9"]');
    t.ok(/No tips for this place/.test(s.box.querySelector('.entry').textContent), 'off: Tixa stays hidden');
    cb = s.box.querySelector('.cats [data-cat="*live"]');   // drawn anew with the entry
    cb.checked = true;
    cb.dispatchEvent(new s.win.Event('change', { bubbles: true }));
    t.eq(s.box.querySelector('.entry h2').textContent, 'Tixa', 'on: the engine says Tixa was found');
    t.ok(!s.box.querySelector('[data-tab=people]').hidden && !s.box.querySelector('[data-tab=quests]').hidden, 'People and Quests tabs');
    s.click('[data-s="G9"]');
    const here = s.box.querySelector('.entry .live');
    t.eq(here && Array.from(here.querySelectorAll('.nm')).map((e) => e.textContent), ['Ann', 'Bob'], 'who is here on the surface of G9');
    t.ok(/can be recruited/.test(here.textContent), 'Ann can be recruited');
    t.ok(s.box.querySelector('circle[fill="#c09ad9"]'), 'a recruitable dot on the map');
    const blocks = Array.from(s.box.querySelectorAll('.entry .live'));
    const enemies = blocks.find((b) => /Enemies here now/.test(b.textContent));
    t.ok(enemies && /4 soldiers: 1 elite, 3 regular \(2 on the move\)/.test(enemies.textContent), 'the enemies in G9 (' + (enemies && enemies.textContent) + ')');
    const items = blocks.find((b) => /Items here/.test(b.textContent));
    t.eq(items && Array.from(items.querySelectorAll('.person')).map((r) => r.querySelector('.nm').textContent + ': ' + r.querySelector('.st').textContent),
         ['Mine: trap', 'Rifle: hidden', '$500: in a container', 'Clip ×2: seen'], 'the items, traps and hidden ones first');
    const nums = Array.from(s.box.querySelectorAll('svg.grid text[font-weight="700"]')).map((e) => e.textContent);
    t.eq(nums, ['4', '5'], 'enemy counts on the map (G9 soldiers, I16 bloodcats)');
    s.click('[data-tab=people]');
    const groups = Array.from(s.box.querySelectorAll('.entry .live h3')).map((e) => e.textContent);
    t.eq(groups, ['Can be recruited (1)', 'People of Arulco (2)', 'Your team (1)', 'Dead or gone (1)'], 'the groups; unhired mercs and placeholders left out');
    t.ok(/day 1, 13:37/.test(s.box.querySelector('.livenote').textContent), 'the game day and time');
    s.click('[data-goto="G9_B1"]');
    t.ok(s.box.querySelector('[data-tab=map]').classList.contains('on'), 'a sector button goes to the map');
    t.eq(Array.from(s.box.querySelectorAll('.entry .live .nm')).map((e) => e.textContent), ['Cy'], 'at level 1 below G9');
    s.click('[data-tab=quests]');
    t.eq(Array.from(s.box.querySelectorAll('.entry .live h3')).map((e) => e.textContent), ['In progress (1)', 'Done (1)', 'Not started (1)'], 'quests by state, unused slots left out');
    const cb2 = s.box.querySelector('.cats [data-cat="*live"]');
    cb2.checked = false;
    cb2.dispatchEvent(new s.win.Event('change', { bubbles: true }));
    t.ok(s.box.querySelector('[data-tab=map]').classList.contains('on') && s.box.querySelector('[data-tab=people]').hidden, 'off again: back on the map, tabs gone');
  });

  guideTest(test, 'on the laptop it opens on the Screens tab', async (t, s) => {
    await s.show();
    t.ok(s.box.querySelector('[data-tab=screens]').classList.contains('on'), 'the Screens tab is on');
    t.ok(s.box.querySelectorAll('.list [data-entry^="screen:"]').length >= 3, 'a list of screen entries');
    s.click('[data-tab=topics]');
    t.ok(s.box.querySelectorAll('.list [data-entry^="topic:"]').length >= 1, 'the Topics tab lists topics');
  }, 10);

  guideTest(test, 'the shortcut key opens and closes it', async (t, s) => {
    const key = (type) => s.doc.dispatchEvent(new s.win.KeyboardEvent(type, { key: '`', code: 'Backquote', bubbles: true, cancelable: true }));
    key('keydown'); key('keyup');
    await waitFor(() => s.box, 2000, 'the overlay to open');
    t.ok(s.box, 'Backquote opens the guide');
    key('keydown'); key('keyup');
    t.ok(!s.box, 'and closes it');
    t.eq(s.win.gameKeys, 0, 'the game got neither key');
    s.screen(15);
    key('keydown');
    t.ok(!s.box, 'not where the button does not show (main menu)');
  });

  guideTest(test, 'while open the game gets no keys; Escape closes it', async (t, s) => {
    await s.show();
    const before = s.win.gameKeys;
    s.doc.dispatchEvent(new s.win.KeyboardEvent('keydown', { key: 'm', bubbles: true }));
    t.eq(s.win.gameKeys, before, 'a key does not reach the game');
    s.doc.dispatchEvent(new s.win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    t.ok(!s.box, 'Escape closed the overlay');
    t.ok(!s.btn.hidden, 'the button is back');
    s.doc.dispatchEvent(new s.win.KeyboardEvent('keydown', { key: 'm', bubbles: true }));
    t.eq(s.win.gameKeys, before + 1, 'keys reach the game again');
  });
});
