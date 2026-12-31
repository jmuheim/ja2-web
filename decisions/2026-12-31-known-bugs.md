# Known bugs, for later

- **Status:** open list. Read it before fixing bugs. Add what is found but not fixed, and take out what is fixed (its own decision or `CHANGES.md` says so then)
- **Date:** 2026-12-31
- **Asked for by:** the user, about the first one

## The team panel stays instead of the inventory when somebody speaks on entering a sector

- **What happens:** the selected merc's inventory normally comes up by itself. After the mercs are placed before a battle ("Done"), the team panel sometimes stays, until another merc is selected.
- **When:** somebody starts to speak in the same moment in which the first merc is selected. Ira does so in D15. Seen on 2026-12-31 in one of two runs with the mercs placed by hand, in none of two with "Spread".
- **Why:** `panelCtl` in `play/controls.js` does not ask for the inventory while somebody talks (`st.talking`), which is [on purpose](2026-12-29-dock-right-messages-lifted.md). But it still notes the merc as seen (`lastSel = sel`), so it does not ask after the speech either. It depends on whether the engine reports the selection a frame before the speech, or both at once.
- **Way to fix it:** leave `lastSel` as it is while somebody talks, so that the inventory comes up when the speech ends. A player who opens the team panel by hand during the speech must keep it.
- **To see it:** the way to D15 is in `suite-engine.js`, sessions "placing the mercs". After "Done", watch `panel`, `talking` and the selected merc in `window.__ja2GameState`.

## An exit's button on the zoom slider for a moment

- **What happens:** the test "some in the vehicle, some on foot: each goes their own way" (`suite-engine.js`, tablet 1194x834, exits) fails now and then: "ja2-zoom × F13". Once in a full run with build `01e2938ebae0`, once in two runs with `e8d51cb6995e`.
- **Why:** not examined. A guess: the other bottom panel comes up and moves the zoom slider, and the buttons of the exits (`play/page/exits.js`) make room only with their next `update`, up to a second later.

## The overview map's edge under our buttons

- **What happens:** on an iPad with the map at 1.5×, the button bar and the hints cover a little of the overview map (a right click on the radar map, or Insert).
- **Why:** the engine draws it 640×320 in the middle of its frame and reports the battlefield. The panel belongs to it, so it cannot simply be shown like [the screen for placing the mercs](2026-12-31-placing-screen-without-our-controls.md).

## The guide opens at the surface while the strategic map shows a level below ground

- **What happens:** with a level below ground on the strategic map and a sector selected there, the guide [opens at that sector](2026-12-31-guide-follows-the-selected-sector.md), but at its surface, and the numbers on the book are the surface's. "B1" in the guide leads down. The other way round, the sector the team is in always opens at the team's level, also while the map shows another one.
- **Why:** the engine reports only the selected sector (`mapSel` in `source-ja2/src/game/WebState.cc`), not the level the map shows.
- **Way to fix it:** report the level as well (`sSelMap.z`, e.g. as `mapLevel`), and let `sectorHere` in `play/guide.js` make the key from both. Needs an engine build, so best together with another change to the engine.
