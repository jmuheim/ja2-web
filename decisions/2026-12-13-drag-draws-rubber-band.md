# Drag draws the selection rubber band

- **Status:** implemented, confirmed on the iPad; the band left open fixed on 2026-12-20, iPad test pending. Briefly "rest first, then drag" on 2026-12-20, then back to drag at once ([pinch zoom](2026-12-20-pinch-zoom.md))
- **Date:** 2026-12-13

## Context

On the iPad several mercs could not be selected: the rubber band only exists in the engine's mouse path, and only in real time (not in turn-based combat).

## Decision

On the battlefield, a one-finger drag of more than 10 px draws the rubber band. `controls.js` replays it as a mouse drag: move the pointer, press at the **start point** after 100 ms, follow the finger after another 100 ms, release. Since 2026-12-29 each step also waits until the engine has run three frames, for a game that stutters ([decision](2026-12-29-touches-wait-for-engine-frames.md)).

## History

1. First a **selection button** at the top right: tap it, then drag the frame. The user chose it over "long press + drag" and "all touch as mouse". On iOS the frame was drawn and all mercs in it got selected.
2. Then **drag = rubber band** at the user's request, and the button was removed. Dragging to move the target cursor is useless anyway, because the finger hides what is underneath.

## The band stayed open (fixed 2026-12-20)

On the iPad the band sometimes stayed open after the finger had left the screen. The engine takes the release only with the pointer on the battlefield and over a tile of the map (`Real_Time_Input.cc`: `gViewportRegion`, `usMapPos != NOWHERE`); a finger that ended on the bottom panel or in the black beyond the map's edge was released where the engine does not look. Now the pointer of the drag stays on the battlefield, and if the game state still says `RUBBERBAND_MODE` after the release, the pointer (button up) steps back toward the start of the drag, a quarter of the way each time, until it is over a tile and the engine closes the band. Two new tests in the controls suite.

## Consequences

- A tap reaches the game only when the finger lifts: `controls.js` holds it until it is clear the touch is not a drag. Most actions fire on release anyway.
- Lost: the engine's own drag to move the target cursor, and its long press on the selected merc to change stance. The stance buttons in the bottom panel still work.
