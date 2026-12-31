# Placing the mercs before a battle: a full screen without our controls

- **Status:** implemented (patch 0049, build `01e2938ebae0`); tests pass in the headless Chrome, iPad and iPhone test pending
- **Date:** 2026-12-31
- **Corrects:** [the panel over the map](2026-12-20-panel-over-the-map.md) and [the side panel](2026-12-15-side-panel-on-wide-screens.md), whose decision named this screen as not tested

## Context

Whoever enters a sector with enemies from the strategic map first chooses where each merc starts. Our button bar, the panel, the zoom slider and the hints lay over that screen. The "Done" button was under them or cut off, and one had to move the panel away to reach it (user, 2026-12-31).

For the engine this is the battlefield's screen (`GAME_SCREEN`), so the page showed it like the battlefield. But the engine draws it like a menu: 640×480 in the middle of its frame, with its own buttons at the bottom, just where the page cuts the panel out.

## Decision

- **It fills the window like the menus and the strategic map**, as large as 640×480 fit.
- **Nothing of ours is on it:** no button bar, panel, zoom slider, exits or hints, and not the guide's book either. There is nothing on that screen they could do.
- **A message there** ("Place your mercs in the marked sector") keeps that size.
- **No quick save there.** Our button offered one, although nobody is in the sector yet. The game itself has no way to save on that screen.

After "Done" the battlefield comes with all controls, as before.

## How

The engine reports a screen of its own for it, 100 (`WEB_PLACING_SCREEN`, `GetWebScreen` in `WebState.cc`), to `__ja2SetScreen` and in the game state. The page needed no change: every screen it does not know is shown that way.

## Alternatives

- **A flag in the game state** instead of a screen: every control of the page would have to ask for it, and the screen is reported before the state, so the controls would show for a moment.
- **Hide the controls only:** the screen's lower part would still be cut off by the panel's place.

## Not changed

The overview map (Insert key, or a right click on the radar map) is drawn in the same place, but the panel belongs to it. On an iPad with the map at 1.5× the button bar and the hints cover a little of its edge.

## Checked

`suite-engine.js`, the sessions "placing the mercs", on the iPad's and the iPhone's size: from D13 to D15 with the game's own test keys, the size, no control of ours, every button of the game on top, a wrong place and its message, all four placed with taps, "Done", and the controls after it. The test fails with the build before.

In the full run 230 of 231 tests passed. The other one, "some in the vehicle, some on foot" (an exit's button on the zoom slider), fails now and then with the build before, too: once in two runs, and not in two repeated runs with this one.
