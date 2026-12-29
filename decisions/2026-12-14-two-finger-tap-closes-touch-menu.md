# Two-finger tap closes the touch menu

- **Status:** superseded on 2026-12-29: a two-finger tap switches to the right click, Escape is a button ([decision](2026-12-29-right-click-and-original-controls.md))
- **Date:** 2026-12-14

## Problem

With a merc selected, a tap on the ground opens the engine's touch menu at the bottom right (Do/Item/Run/X and its variants). While it is open, a tap on another merc does not select him. The menu's target moves onto his tile instead. Usually the menu is what the user wants, but sometimes they want to pick another merc. Until now that meant hitting X, a 32 px button at the top of the menu column.

## Cause

While the menu is open, the engine pins its cursor to the menu's target. `UIHandleCWait` calls `ShowTacticalTouchUI` every frame, which calls `SetManualCursorPos` (`Touch_UI.cc`). The touch callback (`TacticalViewPortTouchCallbackRT`/`TB`) records the merc under the finger when it lands. That lookup still reads the pinned cursor, so it finds the old target and not the merc. When the finger lifts, the menu is gone and the cursor is free again. The target under the finger is now the merc, which differs from the one recorded on landing, so the engine does not select him. Instead it opens the menu again on the merc's tile.

## Decision

A quick two-finger tap on the battlefield sends **Escape** to the engine. A short ring between the fingers confirms it.

- Escape (`GetKeyboardInput` in `Turn_Based_Input.cc`) switches to move mode when a merc is selected. Move mode hides the menu and releases the cursor, so the next tap on a merc selects him.
- A keyboard event does not switch the engine out of touch mode, unlike a synthetic mouse event.
- Counts as a tap: exactly two fingers, both lifted within 400 ms of the first one landing (`TAP2_MS`), and neither moved more than 10 px (`MOVE_SLOP`).
- Two-finger scrolling now starts only once a finger has moved past those 10 px. Then the map catches up at once, so nothing is lost. The scroller works in whole steps anyway, so the dead zone is not visible.

Tested in desktop Chrome with synthetic touch events, in turn-based combat. With the menu open, a tap on another merc's tile did not select him. After a two-finger tap, the same tap did. A two-finger drag still scrolls without sending Escape. A two-finger tap held for 600 ms does nothing.

## Side effects

Escape does what it does on a desktop:

- It stops the selected merc if he is walking, and it cancels his first aid (`StopSoldier`).
- It skips a "Meanwhile" cutscene.
- It closes an item description box or the key ring popup.

## Alternatives

- **Tap X from `controls.js`:** not possible reliably. X is always the top button, but the menu has two to four buttons, and JavaScript cannot tell which variant is open. A tap one slot too low would hit Run or Mode, and one slot too high would hit the battlefield.
- **A tap on an own merc always selects him, even with the menu open:** that would be one gesture instead of two. From `controls.js` this would mean closing the menu before every tap, for example with a synthetic mouse move, which briefly switches the engine to mouse mode. That delays every tap and changes how all of them are handled. In the engine it is a small fix: look up the target from the real finger position on finger-down. Added to [No engine changes yet](2026-12-13-no-engine-changes-yet.md).
- **A synthetic mouse move to another tile:** in mouse mode the engine leaves the confirm mode when the cursor moves to another tile. Rejected because it switches to mouse mode and leaves a cursor and path preview on the map.
