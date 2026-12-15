# Extend Stracciatella's touch mode with synthetic mouse events

- **Status:** implemented
- **Date:** 2026-12-13

## Context

Stracciatella has its own touch mode, inherited from its Android version:

- Tap: select a merc or plan a path.
- A small menu at the bottom right with 32 px buttons (`Touch_UI.cc`): Do, Item, Run, X after a tap on the ground; Do, Aim, Mode, X on an enemy; Do, Run, X otherwise.
- A touch double tap walks, two fingers pan the map, a long press triggers the secondary action.

The engine switches between touch and mouse mode by the type of the last event. Touch mode has **no multi-selection** (no rubber band, no Alt+click) and no "double click = run".

JavaScript knows almost nothing about the game state. The engine only reports `Module.onGameReady`, `window.__ja2SetScreen(id)`, `window.__ja2Sync` and audio hooks; the only export is `_ja2_pump_frame`. The canvas is WebGL without `preserveDrawingBuffer`, so its pixels can only be read (for example with `drawImage` into a 2D canvas) in the same task right after a `_ja2_pump_frame` call that drew: such a call makes one `drawArrays`, most calls draw nothing, and after the next composite the buffer reads as black (found on 2026-12-15). JavaScript does not know which merc is selected, what is under the finger, whether combat is running or whether the touch menu is visible.

## Decision

- Keep Stracciatella's touch mode as the base.
- `controls.js` intercepts selected gestures with capture-phase listeners on `window`, which run before SDL's listeners on the canvas (`preventDefault` + `stopImmediatePropagation`). It replays them as synthetic mouse and key events. Everything else passes through unchanged.
- Synthetic sequences move the pointer first and press later, about 60 ms per state: the engine polls the button state once per frame and decides on the press from what is under the cursor.

The individual gestures are separate decisions:
- [Drag draws the rubber band](2026-12-13-drag-draws-rubber-band.md)
- [Double tap runs](2026-12-13-double-tap-runs.md)
- [Long press centers the map](2026-12-13-long-press-centers-map.md)
- [Two-finger tap closes the touch menu](2026-12-14-two-finger-tap-closes-touch-menu.md)
- [Map scrolling through arrow keys](2026-12-13-map-scrolling-through-arrow-keys.md)
- [iOS keyboard button](2026-12-13-ios-keyboard-button.md)

## Alternatives

- **All touch as mouse:** rejected. Multi-selection and Alt+click would work, but the Do/X menu, the touch double tap and two-finger panning would be lost.
- **Shift as a modifier:** wrong idea at first; the user found that Shift does nothing. Multi-selection by keyboard is Alt (⌥), and only in mouse mode.

## Side effects

After a synthetic action the game briefly shows the mouse cursor or a path preview. The next tap switches it back to touch mode.

## Not added

- A button for the merc detail panel: a long press on a portrait (or the backtick key) already toggles it. The user was fine with that.
