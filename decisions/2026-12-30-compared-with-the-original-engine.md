# Compared with the original engine: the differences stay, also with "Original"

- **Status:** decided; compared in the headless Chrome, not on the iPad or the iPhone
- **Date:** 2026-12-30
- **Extends:** [Left and right click, an Esc button, and the original controls as an option](2026-12-29-right-click-and-original-controls.md)

## Context

After 43 engine patches the user feared that our changes influence each other, and that the original input, a normal mouse and Stracciatella's own touch controls, no longer works as it used to. So the same input went to the engine of v1.0.4 and to ours, step by step.

## Result

**Mouse: 41 of 44 steps are the same.** All 3 differences come right after an Escape: the original swallows the next release, so a click does nothing or a rubber band stays open. That is the bug patch 0029 fixes.

**Stracciatella's touch controls** (options screen, "Touch: Original"), 40 steps: walking, running, the hand, X, doors, boarding, the stance and too few action points end the same. The differences:

| Situation | v1.0.4 | Ours | Patch |
|---|---|---|---|
| The menu | buttons of 32 px, at the bottom right | 48 px, beside the target | 0004 |
| The menu is open, a tap on another merc | does not select him, the pointer stays pinned to the first target | selects him | 0004 |
| The same, a finger held on the selected merc | no stance menu | the stance menu | 0004 |
| A tap on a merc's head | goes to the tile behind him | selects him | 0036 |
| Two quick taps on two mercs | the second is lost | both count | 0039 |
| A second volume slider dragged after a first one | the first one jumps, the second stays | only the touched one moves | 0028 |

With both kinds of input the music volume starts at 0 (patch 0014).

In these steps no difference turned out to be an unwanted side effect, and no two patches got in each other's way.

## Decision

**All of these stay, also with "Original".** They fix bugs or help the finger. "Original" means Stracciatella's menu instead of our gestures, not the engine of v1.0.4 with its bugs. The original itself is one link away on the start page.

What belongs to our gestures alone stays behind `gOriginalControls` in `Touch_UI.cc`: the second tap as Do, the menu without buttons, and no cursor before the rubber band.

## Known from the code only

These also reach a mouse or Stracciatella's controls, but did not show in the comparison:

- Sneaking makes a running merc walk (0019). This is the one deliberate change of the rules for a mouse player.
- The movement menu's action button keeps action mode (0021), the multi-selection stays in pan mode (0002).
- A click after a tap checks the way and the action points again (0018).
- The clock cursor lets go when there is no way (0024). Quick load works from a pause and from menus (0025).
- Messages, the load screen and incomplete savegames (0030, 0026, 0032).
- The page, not the engine: the mouse wheel and the trackpad scroll the map, and the map no longer scrolls on when the pointer leaves the window.

Since then: a finger resting on an item of the sector inventory shows its details instead of closing the view (0047, [decision](2026-12-31-details-in-the-sector-inventory.md)). A mouse sees no difference.

## Alternatives

- **Switch the differences off with "Original":** more special cases in the engine, each one to be tested twice, and exactly the interplay the user fears. The player would get the bugs back.
- **Take patches back:** none of them did harm in the comparison.

## How it was compared

- **The original:** the source of v1.0.4 with patch 0003 alone, which only reports the game state, built with today's flags (`9ea3b9da4ac8`). Ours: `aa49ad28ae38`. Both ran on our page in the headless Chrome at 1024×768, without the side panel.
- **After each step** the script compared the mode, the menu, the selection and the mercs' positions. The sliders were compared by picture.
- **The scenes:** the ice cream truck in F12 (real time), a fight in B13 (turn-based), the bar door in C13, the options screen.
- **For the next time:** right after a "Do" that was refused, the first Alt+L is lost, in both engines. The script did not notice at first and reported a difference in the double tap that does not exist. A script has to check that a savegame was really loaded.
- The script and the original's build are not in the repository.

## Not compared

- Shots at enemies, the inventory and the strategic map.
- The page of v1.0.4: its differences are known from the code only.
- Safari, the iPad and the iPhone.
