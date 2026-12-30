# Touches wait for the engine's frames, not for fixed times

- **Status:** implemented (`controls.js`); all tests pass in the headless Chrome, tried on an Android emulator at 2 to 30 frames a second; iPad test pending
- **Date:** 2026-12-29
- **Related:** [Drag draws the rubber band](2026-12-13-drag-draws-rubber-band.md), [Long press on the battlefield](2026-12-20-long-press-on-the-battlefield.md), [Left and right click](2026-12-29-right-click-and-original-controls.md), [Android emulator](2026-12-29-android-emulator-tests.md)

## Why

The engine reads the pointer once a frame. `controls.js` turns one touch into several events (go there, press, release) and put 50 to 100 ms between them, enough for some frames in a smooth game. When the game stutters, no frame runs in that time, and the engine sees the end of a gesture without its beginning. The browser has the same delay in the other direction: it hands a finger's moves to the page with the next frame, so a move can arrive after the 0.2 s of the long press although it happened before.

## Decision

1. **Between two events of one gesture, the time and a number of engine frames must pass** (`afterFrames`; `page/engine.js` counts the frames in `__ja2Frame`), at most 2 s should the engine stand still. In a smooth game nothing changes.

   | Gesture | Frames | Why that many |
   |---|---|---|
   | Rubber band: go there, press, follow | 2 each, no fixed time (since 2026-12-30; before, 3 and 100 ms) | the engine draws its cursor there until the band shows ([decision](2026-12-13-drag-draws-rubber-band.md)) |
   | Rubber band: release | 3 | nothing in the engine is timed there |
   | Tap, long press: down, up | 2 | the engine must know what is under the finger |
   | Double tap: each step of the double click | 1 | the engine wants both clicks within 300 ms |
   | Right click: press, release | 1, at least 16 ms | from 300 ms on, the engine takes the button for held and opens the menu |

2. **A finger has rested only when one more frame has run after the time** (`rested`: long press 0.2 s, right button 0.16 s), so that a late move or lift still counts. This costs up to 17 ms at 60 frames a second.
3. **A lift counts from when it happened** (the event's `timeStamp`), not from when it arrived: 0.2 s or more is a long press, also when the lift comes before that frame.
4. **The long press is announced to the engine right before the up**, not at the down: the engine forgets it after 1 s.

## Found

- With three frames for the right click (the first version, the same day) eight right clicks on the emulator opened the movement menu several times: three frames took more than 1 s there. With one frame the first click right after loading a save was lost once (cause not found); after a short pause 8 of 8 worked in all six runs since.
- At least three of nine rubber bands were taken for a long press; with `rested` 12 of 12 were drawn.
- With `rested` alone, slow frames turned a long press of 0.5 s into a tap (hence 3), and the engine had forgotten the announcement (hence 4). After both, the truck took all three mercs in 4 of 4 rounds on the phone's size and 2 of 2 on the tablet's.

## Tests

`suite-controls.js` runs the stub's engine frame by frame (`stalled`, `frame()`) and holds back the page's frames (`requestAnimationFrame`): rubber band, right click, tap, long press, double tap, and moves and lifts that arrive late.
