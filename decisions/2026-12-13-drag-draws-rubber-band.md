# Drag draws the selection rubber band

- **Status:** implemented, confirmed on the iPad
- **Date:** 2026-12-13

## Context

On the iPad several mercs could not be selected: the rubber band only exists in the engine's mouse path, and only in real time (not in turn-based combat).

## Decision

On the battlefield, a one-finger drag of more than 10 px draws the rubber band. `controls.js` replays it as a mouse drag: move the pointer, press at the **start point** after 100 ms, follow the finger after another 100 ms, release.

## History

1. First a **selection button** at the top right: tap it, then drag the frame. The user chose it over "long press + drag" and "all touch as mouse". On iOS the frame was drawn and all mercs in it got selected.
2. Then **drag = rubber band** at the user's request, and the button was removed. Dragging to move the target cursor is useless anyway, because the finger hides what is underneath.

## Consequences

- A tap reaches the game only when the finger lifts: `controls.js` holds it until it is clear the touch is not a drag. Most actions fire on release anyway.
- Lost: the engine's own drag to move the target cursor, and its long press on the selected merc to change stance. The stance buttons in the bottom panel still work.
