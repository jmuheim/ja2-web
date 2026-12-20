# The touch menu next to the finger needs an engine change

- **Status:** implemented on 2026-12-19 in engine build `0b096cf6d383` (patch `0004`), the default engine since 2026-12-20; works on the iPad (2026-12-20)
- **Date:** 2026-12-13

## Context

The user asked whether Stracciatella's touch menu (Do/Item/Run/X, Do/Aim/Mode/X, Do/Run/X), which always sits in the bottom-right corner, could appear where you tapped, like a context menu.

## Decision

Not from `controls.js`. The engine draws the menu at a fixed spot, and JavaScript knows neither whether it is visible nor which buttons it has. An HTML menu at the finger would have to guess and would be unreliable.

In the engine it is a small change, deferred until engine builds are set up (see [No engine changes yet](2026-12-13-no-engine-changes-yet.md)):

- The buttons are positioned in one place (`rebuiltButtons` in `Touch_UI.cc`), and the engine already knows the last tap position.
- Place the menu next to the finger, so the finger does not cover it.
- Keep it inside the screen edges.
- Make the buttons larger than 32 px.

## Implementation (2026-12-19)

- The menu is a column of 48 px buttons, 28 px right of the tapped spot (left of it where the viewport ends), centred on it across and kept inside the viewport. Order as before: Do at the bottom, X at the top. It moves along when another spot is tapped in the same mode.
- A finger that lands beside the menu clears the cursor pin first (`TacticalViewPortTouchCallback`), so a tap on another merc selects that merc. This was the second candidate in [No engine changes yet](2026-12-13-no-engine-changes-yet.md); the [two-finger tap](2026-12-14-two-finger-tap-closes-touch-menu.md) stays as a way to close the menu.
- The engine reports the menu's rect in the [game state](2026-12-19-game-state-to-javascript.md); controls.js passes touches on it straight to the engine. With the prebuilt engine it keeps the bottom-right corner.
- Tests: the menu opens beside the finger and X closes it; a tap on another merc while it is up selects that merc. Screenshot: `screenshots/touch-menu-at-finger.png` (not in git).

## Drawn on top (2026-12-20, patch `0010`, build `0e09913446df`)

On the iPad the mercs and the name above one of them covered the menu. The world, the mercs and their names are drawn every frame, the engine's buttons only when they are dirty, and beside the finger the menu often stands over mercs. `RenderTopmostTacticalInterface` now marks the menu's buttons dirty before `RenderButtons`, so they are drawn on top every frame. Screenshot: `screenshots/touch-menu-on-top-of-mercs.png`.

With the side panel (iPhone) the arrow pad sat on the battlefield's bottom left and could cover the menu: `controls.js` made the pad invisible while the menu was under it (`screenshots/touch-menu-pad-steps-aside.png`). The pad is gone since the same day ([No arrow pad, no long press](2026-12-20-no-arrow-pad-no-long-press.md)).

The two-finger tap stays (user's question, 2026-12-20): the menu no longer needs it, but it is the only Escape on the iPad, which also drops an item from the cursor or leaves the aim mode.
