// SPDX-License-Identifier: GPL-3.0-or-later
// The in-game guide on its own (tests/guide-stub.html): when its button shows, where the overlay
// opens, spoiler levels, categories, hidden places. That the engine's game state reaches it, and the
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
  // A sector as the engine reports it: 'B13', or 'A10_B1' for level 1 under A10.
  loadSector(key) { const [sector, b] = key.split('_B'); this.win.setState({ sector, level: b ? +b : 0, laptop: null }); }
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
    s.loadSector('B13');
    t.eq(s.guide.current(), 'B13', 'the sector the engine reports is taken as loaded');
    s.win.setState({ sector: null, level: 0, laptop: null });
    t.eq(s.guide.current(), 'B13', 'no sector reported keeps the last one');
    s.loadSector('A10_B1');
    t.eq(s.guide.current(), 'A10_B1', 'underground levels get their _B1');
    s.loadSector('B13');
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

  guideTest(test, 'a tapped sector stays while the game goes on', async (t, s) => {
    const title = () => s.box.querySelector('.entry h2').textContent;
    s.loadSector('B13');
    await s.show();
    s.click('[data-s="A9"]');
    // The engine reports the state with every step of a merc and every minute, always with the same sector.
    s.win.setState({ sector: 'B13', level: 0, laptop: null, minute: 1501 });
    s.win.setState({ sector: 'B13', level: 0, laptop: null, minute: 1502 });
    t.eq(title(), 'Omerta', 'still A9 after two more minutes in B13');
    s.loadSector('D13');
    t.eq(title(), 'Drassen mine', 'another sector loaded: the guide goes there');
  });

  guideTest(test, 'on the strategic map the book is about the sector selected there', async (t, s) => {
    const title = () => s.box.querySelector('.entry h2').textContent;
    const numbers = () => Array.from(s.btn.querySelectorAll('.badges i')).map((i) => i.textContent);
    const map = (mapSel, sector, level) => s.win.setState({ sector, level: level || 0, laptop: null, mapSel });
    s.loadSector('B13');
    await waitFor(() => numbers().length, 5000, 'the badges');
    t.eq(numbers(), ['2', '1'], 'the numbers of B13');
    s.screen(9);
    map('A9', 'B13');
    t.eq(numbers(), ['1'], 'A9 selected: its numbers');
    await s.show();
    t.eq(title(), 'Omerta', 'and the guide opens there');
    t.ok(!s.box.querySelector('.entry .here'), 'without "you are here": the team is in B13');
    s.guide.close();
    map('E9', 'B13');
    t.eq(numbers(), [], 'a sector without hints: no numbers');
    map('J9', 'B13');
    t.eq(numbers(), [], 'Tixa, not found yet: none either');
    map('A10', 'A10', 1);
    await s.show();
    t.ok(s.box.querySelector('[data-level="A10_B1"]').classList.contains('on'), 'the sector the team is in keeps its level');
    s.guide.close();
    map('A9', 'B13');
    s.screen(5);
    t.eq(numbers(), ['2', '1'], 'back on the battlefield: the numbers of B13');
    await s.show();
    t.eq(title(), 'Drassen airport', 'and the guide opens there');
  });

  guideTest(test, 'tips come grouped by category; a single tip stands alone', async (t, s) => {
    s.loadSector('B13');
    await s.show();
    // B13 with the defaults (essential and warning on): two essential tips in a group, one warning tip.
    const grp = s.box.querySelector('[data-grp="B13|essential"]');
    t.ok(grp && /2 hints/.test(grp.textContent), 'the essential tips are a group of two, collapsed');
    t.ok(!s.tip('drassen-airport'), 'its tips are hidden while collapsed');
    t.ok(s.tip('drassen-pablo'), 'the single warning tip is shown on its own');
    grp.click();
    t.ok(s.tip('drassen-airport'), 'a tap on the group opens it');
    s.click('[data-grp="B13|essential"]');
    t.ok(!s.tip('drassen-airport'), 'another tap closes it');
  });

  guideTest(test, 'spoiler levels: one tap per level, Hide closes them again', async (t, s) => {
    s.loadSector('B13');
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
    s.loadSector('B13');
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
    s.loadSector('B13');
    await s.show();
    const off = s.box.querySelector('.entry .off');
    t.ok(off && /2 hints are in categories that are switched off/.test(off.textContent), 'the others are counted (' + (off && off.textContent) + ')');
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
    s.loadSector('B13');
    await waitFor(() => s.btn.querySelectorAll('.badges i').length, 5000, 'the badges');
    t.eq(Array.from(s.btn.querySelectorAll('.badges i')).map((i) => i.textContent), ['2', '1'], 'essential 2, warning 1');
    t.ok(/2 Essential, 1 Warning/.test(s.btn.title), 'named in the tooltip (' + s.btn.title + ')');
  });

  // decisions/2026-12-31-hidden-places-by-the-savegame.md
  guideTest(test, 'hidden places stay empty until the game being played counts them as found', async (t, s) => {
    const empty = (sector) => { s.click('[data-s="' + sector + '"]'); return /No hints for this place/.test(s.box.querySelector('.entry').textContent); };
    await s.show();
    t.ok(empty('J9'), 'Tixa (J9) is not given away');
    const show = (on) => {
      const cb = s.box.querySelector('.cats [data-cat="*hidden"]');   // drawn anew with the entry
      cb.checked = on;
      cb.dispatchEvent(new s.win.Event('change', { bubbles: true }));
    };
    show(true);
    t.eq(s.box.querySelector('.entry h2').textContent, 'Tixa', '"Places not found yet" shows it');
    show(false);
    t.ok(empty('J9'), 'off again: empty');
    s.guide.close();
    const game = (tixa, orta) => { s.win.Module = { _ja2_world_report() { s.win.__ja2World = JSON.stringify({ ...WORLD, secrets: [{ sector: 'J9', sam: false, found: tixa }, { sector: 'K4', sam: false, found: orta }] }); return 1; } }; };
    game(true, false);
    s.loadSector('J9');
    await waitFor(() => s.btn.querySelectorAll('.badges i').length, 5000, 'the numbers of Tixa on the book, once the team is there');
    await s.show();
    t.ok(!empty('J9') && s.box.querySelector('.entry h2').textContent === 'Tixa', 'found: Tixa shows');
    t.ok(empty('K4'), 'Orta does not yet');
    s.guide.close();
    game(false, false);
    await s.show();
    t.ok(empty('J9') && empty('K4'), 'a new game, or an older savegame: both are empty again');
    s.guide.close();
    s.win.Module._ja2_world_report = () => 0;
    await s.show();
    t.ok(empty('J9'), 'no report just now (a screen between): nothing is given away');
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
    s.click('[data-s="K4"]');
    t.ok(/No hints for this place/.test(s.box.querySelector('.entry').textContent), 'off: Orta stays hidden');
    cb = s.box.querySelector('.cats [data-cat="*live"]');   // drawn anew with the entry
    cb.checked = true;
    cb.dispatchEvent(new s.win.Event('change', { bubbles: true }));
    t.ok(/No hints for this place/.test(s.box.querySelector('.entry').textContent), 'on: the live data does not give it away either');
    t.ok(!s.box.querySelector('[data-tab=people]').hidden && !s.box.querySelector('[data-tab=quests]').hidden, 'People and Quests tabs');
    s.click('[data-s="G9"]');
    const here = s.box.querySelector('.entry .live');
    t.eq(here && Array.from(here.querySelectorAll('.nm')).map((e) => e.textContent), ['Ann', 'Bob'], 'who is here on the surface of G9');
    t.ok(/can be recruited/.test(here.textContent), 'Ann can be recruited');
    t.ok(s.box.querySelector('.grid rect[fill="#c09ad9"]'), 'a recruitable dot on the map');
    const blocks = Array.from(s.box.querySelectorAll('.entry .live'));
    const enemies = blocks.find((b) => /Enemies here now/.test(b.textContent));
    t.ok(enemies && /4 soldiers: 1 elite, 3 regular \(2 on the move\)/.test(enemies.textContent), 'the enemies in G9 (' + (enemies && enemies.textContent) + ')');
    const items = blocks.find((b) => /^Items \(/.test(b.textContent));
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

  guideTest(test, 'live game data: not read when the engine reports a new sector', async (t, s) => {
    let reads = 0;
    s.win.Module = { _ja2_world_report() { reads++; s.win.__ja2World = JSON.stringify(WORLD); return 1; } };
    s.loadSector('B13');
    await s.show();
    const cb = s.box.querySelector('.cats [data-cat="*live"]');
    cb.checked = true;
    cb.dispatchEvent(new s.win.Event('change', { bubbles: true }));
    const before = reads;
    t.ok(before > 0, 'read when the player turns it on (' + before + ')');
    // 'ja2state' fires inside the engine's frame, where its data may be half loaded: no calls into it.
    s.loadSector('A9');
    t.eq(s.box.querySelector('.entry h2').textContent, 'Omerta', 'the open guide moves to A9');
    t.eq(reads, before, 'without reading the report');
  });

  guideTest(test, 'live game data: done tips fold away, quests link to their places, item marks', async (t, s) => {
    const calls = [];
    const world = Object.assign({}, WORLD, { facts: [13], quests: [{ id: 0, name: 'Deliver Letter', state: 2 }, { id: 1, name: 'Food Route', state: 1 }] });
    s.win.Module = { _ja2_world_report() { s.win.__ja2World = JSON.stringify(world); return 1; },
                     _ja2_mark_items(on) { calls.push(on); } };
    s.loadSector('G9');
    await s.show();
    let cb = s.box.querySelector('.cats [data-cat="*live"]');
    cb.checked = true;
    cb.dispatchEvent(new s.win.Event('change', { bubbles: true }));
    s.click('[data-s="A9"]');
    t.ok(!s.tip('omerta-letter'), 'the letter tip is done (quest done) and folded away');
    const note = Array.from(s.box.querySelectorAll('.entry .off')).find((e) => /done, says the game/.test(e.textContent));
    t.ok(note && /^1 hint is done/.test(note.textContent), 'counted: ' + (note && note.textContent));
    s.click('[data-act=showdone]');
    t.ok(s.tip('omerta-letter') && s.tip('omerta-letter').querySelector('.flag.done'), 'Show brings it back, marked done');
    s.click('[data-act=showdone]');
    t.ok(!s.tip('omerta-letter'), 'Hide folds it again');
    s.click('[data-tab=quests]');
    const row = Array.from(s.box.querySelectorAll('.entry .quest')).find((r) => /Food for the rebels/.test(r.textContent));
    t.ok(row, 'the guide\'s name for quest 1');
    t.eq(row && Array.from(row.querySelectorAll('[data-open]')).map((b) => b.dataset.open), ['A10_B1', 'D13'], 'its places');
    s.click('[data-open="D13"]');
    t.ok(s.box.querySelector('[data-tab=map]').classList.contains('on') && /Drassen/.test(s.box.querySelector('.entry h2').textContent), 'a place button opens it on the map');
    // Items of other sectors: from their temp files where the player has been (C5 = 2 * 16 + 4), none elsewhere.
    s.win.Module._ja2_sector_items = (id, level) => {
      if (id !== 36 || level) return 0;
      s.win.__ja2Items = JSON.stringify({ sector: 'C5', level: 0, list: [{ name: 'Knife', n: 1, vis: 1 }] });
      return 1;
    };
    s.click('[data-s="C5"]');
    const c5 = Array.from(s.box.querySelectorAll('.entry .live')).find((b) => /^Items/.test(b.textContent));
    t.ok(c5 && /Knife/.test(c5.textContent) && !c5.querySelector('[data-act=marks]'), 'C5, where the player has been: its items, no marks button');
    s.click('[data-s="D5"]');
    const d5 = Array.from(s.box.querySelectorAll('.entry .live')).find((b) => /^Items/.test(b.textContent));
    t.ok(d5 && /You have not been here yet/.test(d5.textContent), 'D5, never entered: why nothing can be shown');
    t.ok(/items of sectors you have never entered/.test(s.box.querySelector('.cats .limits').textContent), 'the limits stand under the switch');
    // Marks: the button in the items of the loaded sector, on the tactical screen.
    const canvas = s.doc.createElement('canvas');
    canvas.width = 1024; canvas.height = 768;
    canvas.style.cssText = 'position:fixed;left:0;top:0;width:512px;height:384px';
    s.doc.body.appendChild(canvas);
    s.win.Module.canvas = canvas;
    s.click('[data-s="G9"]');
    s.click('[data-act=marks]');
    t.eq(calls, [1], 'Mark on screen asks the engine for marks');
    t.ok(!s.box, 'and closes the guide');
    s.win.__ja2GameState = { itemMarks: [{ x: 99, y: 49, k: 'trap' }, { x: 300, y: 200, k: 'box' }] };
    s.win.dispatchEvent(new s.win.CustomEvent('ja2state'));
    const marks = Array.from(s.doc.querySelectorAll('#ja2-marks i'));
    t.eq(marks.map((m) => m.style.left + ' ' + m.style.top), ['49.8px 24.8px', '150.3px 100.3px'], 'drawn over the canvas, scaled to its size');
    const off = s.doc.getElementById('ja2-marks-off');
    t.ok(off && !off.hidden, 'a button to turn them off');
    off.click();
    t.eq(calls, [1, 0], 'which tells the engine');
    t.ok(s.doc.getElementById('ja2-marks').hidden && off.hidden, 'marks and button gone');
  });

  // The battlefield without an engine: the canvas in Module, so the layers over it know where it is.
  function battlefield(s, more) { s.win.Module = Object.assign({ canvas: s.doc.getElementById('canvas') }, more); }

  guideTest(test, 'item marks carry names; no label covers a ring or another label', async (t, s) => {
    battlefield(s, { _ja2_mark_items() {} });
    const m = (x, y, k, name, n, more, money) => ({ x, y, k, name, n: n || 1, more: more || 0, money: !!money });
    const itemMarks = [m(200, 200, 'box', 'Medikit', 2), m(200, 300, 'unseen', 'Geld', 500, 1, true), m(300, 300, 'trap', ''), m(600, 200, 'hidden', 'A name that is really much too long', 1, 3)];
    for (let i = 0; i < 12; i++) itemMarks.push(m(500 + i % 4 * 26, 400 + (i >> 2) * 20, 'unseen', 'Item number ' + i));
    s.win.__ja2GameState = { sector: 'A1', level: 0, itemMarks };
    s.win.dispatchEvent(new s.win.CustomEvent('ja2state', { detail: s.win.__ja2GameState }));
    const texts = Array.from(s.doc.querySelectorAll('#ja2-marks b')).map((b) => b.textContent);
    ['Medikit ×2', '$500 +1', 'trap', 'A name that is reall… +3'].forEach((x) => t.ok(texts.includes(x), x));
    const rect = (e) => e.getBoundingClientRect(), rings = Array.from(s.doc.querySelectorAll('#ja2-marks i')).map(rect), labels = Array.from(s.doc.querySelectorAll('#ja2-marks b')).map(rect);
    const over = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
    t.eq(labels.filter((l, i) => labels.some((o, j) => j > i && over(l, o))).length, 0, 'no label over another');
    // The rings swell in their animation, at most to 23 px; the labels keep 22 clear.
    t.eq(labels.filter((l) => rings.some((r) => over(l, { left: r.left + 3, right: r.right - 3, top: r.top + 3, bottom: r.bottom - 3 }))).length, 0, 'none over a ring');
    t.ok(labels.length < itemMarks.length && labels.length > 6, labels.length + ' of ' + itemMarks.length + ' have room for one');
    // As big as the controls: an iPad has 1.5, a desktop up to 2. No name is cut off, in the letters before the
    // game's are there and in those after (a wide font of the system stands in for them).
    const whole = (when) => {
      const all = Array.from(s.doc.querySelectorAll('#ja2-marks b')), size = 12 * s.win.__ja2Pixels.px;
      t.eq(all.filter((b) => b.scrollWidth > b.offsetWidth).map((b) => b.textContent), [], when + ': no name is cut off');
      t.ok(all.length > 2 && all.every((b) => b.offsetHeight >= size && parseFloat(s.win.getComputedStyle(b).fontSize) === size), when + ': ' + all.length + ' names, ' + size + ' px');
      return s.doc.querySelector('#ja2-marks b').offsetWidth;
    };
    for (const px of [1, 1.5, 2]) {
      s.win.__ja2Pixels.px = px;
      s.win.dispatchEvent(new s.win.CustomEvent('ja2view'));
      whole('at ' + px);
    }
    const before = whole('before the letters');
    const face = await new s.win.FontFace('ja2 small', 'local("Courier New Bold"), local("CourierNewPS-BoldMT"), local("Verdana Bold"), local("Verdana-Bold")').load().catch(() => null);
    if (!face) return t.note('no wide font of the system to stand in');
    s.doc.fonts.add(face);
    s.win.dispatchEvent(new s.win.Event('ja2fonts'));
    t.ok(whole('with other letters') !== before, 'measured anew when the letters arrive');
  });

  guideTest(test, 'tips on the battlefield: level by level, the person named, the switch', async (t, s) => {
    const calls = [], people = [{ id: 7, name: 'Martha', here: true, kind: 'npc' }, { id: 8, name: 'Joey', here: false, kind: 'npc' }, { id: 9, name: 'Marth', here: true, kind: 'npc' }];
    battlefield(s, { _ja2_world_report() { s.win.__ja2World = JSON.stringify({ people }); return 1; }, _ja2_look_at(id, up) { calls.push([id, up]); return 1; } });
    s.win.__ja2View = { left: 0, top: 0, width: 1024, height: 768, scale: 1, fbW: 1024, bfH: 768 };
    const q = (x) => s.doc.querySelector('#ja2-field ' + x);
    s.loadSector('G8');
    t.ok(!q('.top') || s.doc.getElementById('ja2-field').hidden, 'nothing while the only tip is in a category that is off');
    await s.show();
    const cb = (c) => s.box.querySelector('.cats [data-cat="' + c + '"]');
    cb('subquest').click();
    s.guide.close();
    t.ok(q('[data-tip=cambria-martha]') && /Side quest: tap for a hint/.test(q('[data-tip=cambria-martha]').textContent), 'switched on, the tip is there, still closed');
    q('[data-tip=cambria-martha]').click();
    t.ok(/worried mother/.test(q('.row.on').textContent) && !/Martha/.test(q('.row.on').textContent) && !q('.look'), 'the first hint, without a name');
    q('[data-tip=cambria-martha]').click();
    t.eq(Array.from(s.doc.querySelectorAll('#ja2-field .look button')).map((b) => b.textContent), ['Martha'], 'the second one names her: a button, for her alone');
    q('.look button').click();
    t.eq(calls, [[7, 0]], 'which asks the engine to show her');
    s.win.setState({ sector: 'G8', level: 0, laptop: null, look: { id: 7, name: 'Martha', seen: false, x: 512, y: 400 } });
    const ring = s.doc.getElementById('ja2-look');
    t.ok(ring && !ring.hidden && ring.textContent === 'Martha (out of sight)', 'the ring with her name');
    s.win.setState({ sector: 'G8', level: 0, laptop: null, look: null });
    t.ok(ring.hidden, 'gone with the state');
    q('.top').click();
    t.ok(!q('.list') && !s.doc.getElementById('ja2-field').hidden, 'folded, the button stays');
    s.win.setState({ sector: 'G8', level: 0, laptop: null, talking: 'quote' });
    t.ok(s.doc.getElementById('ja2-field').hidden, 'gone while somebody talks');
    s.win.setState({ sector: 'G8', level: 0, laptop: null });
    await s.show();
    t.ok(s.tip('cambria-martha').querySelector('.look button'), 'the same button in the guide');
    cb('*field').click();
    s.guide.close();
    t.ok(s.doc.getElementById('ja2-field').hidden, 'the switch turns the tips on the battlefield off');
  });

  guideTest(test, 'the items: their list on the battlefield, a tap goes there, one place after the other', async (t, s) => {
    const tiles = [], it = (name, n, vis, grid, more) => Object.assign({ name, n, vis, grid, money: false, trap: false, roof: false }, more);
    let list = [it('Medikit', 2, -2, 500), it('Knife', 1, 1, 700), it('Medikit', 1, -2, 900), it('Rock', 1, 0, 800, { roof: true }), it('', 1, -1, 600, { trap: true }), it('Geld', 450, -2, 500, { money: true })];
    battlefield(s, { _ja2_world_report() { s.win.__ja2World = JSON.stringify({ minute: 1500, people: [], quests: [], secrets: [], enemies: [], items: { sector: 'G9', level: 0, list } }); return 1; },
      _ja2_mark_items() {}, _ja2_look_at() { return 1; }, _ja2_look_at_tile(grid, roof) { tiles.push([grid, roof]); return 1; } });
    s.win.__ja2View = { left: 0, top: 0, width: 1024, height: 768, scale: 1, fbW: 1024, bfH: 768 };
    const all = (x) => Array.from(s.doc.querySelectorAll('#ja2-field ' + x)), field = () => s.doc.getElementById('ja2-field');
    const state = (more) => s.win.setState(Object.assign({ sector: 'G9', level: 0, laptop: null, itemMarks: [], itemsLeft: list.length - 1 }, more));
    s.loadSector('G9');
    await s.show();
    const cb = s.box.querySelector('[data-cat="*live"]');
    cb.click();
    const rows = Array.from(s.box.querySelectorAll('.entry [data-spot]'));
    t.eq(rows.length, 5, 'in the guide a button for every row, the seen ones too');
    s.click('[data-act=marks]');
    state();
    t.ok(field() && !field().hidden && all('[data-field=items]').some((b) => /^5 items/.test(b.textContent)), 'marked: a button with the number of things not seen yet');
    t.eq(all('[data-spot]').map((r) => r.querySelector('span').textContent), ['Trigger', '$450', 'Medikit ×3', 'Rock'], 'its list: traps first, the same thing in one row, nothing seen');
    const tap = (name) => all('[data-spot]').find((r) => r.textContent.indexOf(name) === 0).click();
    tap('Medikit'); tap('Medikit'); tap('Medikit'); tap('Rock');
    t.eq(tiles, [[500, 0], [900, 0], [500, 0], [800, 1]], 'each tap goes to the next place, and to the roof');
    state({ look: { grid: 800, roof: true, x: 512, y: 400 } });
    const ring = s.doc.getElementById('ja2-look');
    t.eq(ring.hidden ? null : ring.textContent, 'Rock · not seen yet', 'the ring with the name');
    state({ look: { grid: 800, roof: true, x: 40, y: 400 } });
    const lb = ring.querySelector('b').getBoundingClientRect();
    t.ok(lb.left >= 0, 'its words stay inside the battlefield (' + lb.left + ')');
    list = list.filter((i) => i.name !== 'Rock');            // somebody picked it up
    tap('Rock');
    t.eq(tiles.length, 4, 'what is gone is not shown');
    t.ok(!all('[data-spot]').some((r) => /Rock/.test(r.textContent)), 'and leaves the list');
    list = [];
    state({ itemsLeft: 0 });
    await sleep(700);
    t.ok(/Nothing left/.test(field().textContent), 'found by the count in the state: nothing left');
    s.doc.getElementById('ja2-marks-off').click();
    t.ok(!all('[data-field=items]').length || field().hidden, 'gone with the marks');
  });

  guideTest(test, 'on the laptop it opens on the Screens tab', async (t, s) => {
    await s.show();
    t.ok(s.box.querySelector('[data-tab=screens]').classList.contains('on'), 'the Screens tab is on');
    t.ok(s.box.querySelectorAll('.list [data-entry^="screen:"]').length >= 3, 'a list of screen entries');
    s.click('[data-tab=topics]');
    t.ok(s.box.querySelectorAll('.list [data-entry^="topic:"]').length >= 1, 'the Topics tab lists topics');
  }, 10);

  guideTest(test, 'on the laptop it opens at the page the engine reports', async (t, s) => {
    s.win.setState({ sector: 'A9', level: 0, laptop: 12 });     // LAPTOP_MODE_AIM_MEMBERS
    t.eq(s.guide.laptopPage(), 'aim', 'A.I.M. members is the A.I.M. page');
    await s.show();
    const on = s.box.querySelector('.list .on');
    t.eq(on && on.dataset.entry, 'screen:laptop/aim', 'the A.I.M. entry is selected');
    s.win.setState({ sector: 'A9', level: 0, laptop: 10 });     // LAPTOP_MODE_WWW, the browser's start page
    t.eq(s.guide.laptopPage(), null, 'the browser start page has no page of its own');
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
