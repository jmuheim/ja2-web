# Pinch zoom of the battlefield

- **Status:** the zoom is implemented; the pinch gesture was replaced by a slider on 2026-12-20 ([Zoom slider](2026-12-20-zoom-buttons.md))
- **Date:** 2026-12-20
- **Builds on:** [Pinch to zoom the battlefield (idea)](2026-12-15-pinch-zoom-idea.md)

## Decision

Asked for by the user on 2026-12-20: the bottom panel stays at its size while the battlefield is zoomed. Two fingers move and zoom; one finger keeps drawing the rubber band (see "One finger moving the map" below).

**Zoom (index.html, `window.__ja2Zoom`).** A purely visual zoom of the tactical screen, 1x to 2.5x. The engine keeps drawing the same frame. `layoutCanvas()` enlarges the canvas through its CSS size and position and cuts it to the battlefield with `clip-path`. SDL measures the canvas's CSS box, so touches and clicks land on the right tile, as on the zoomed menu screens; a CSS `transform` would not have done that. `window.__ja2View` tells `controls.js` and the guide where the battlefield is shown.

- **The panel stays.** Where the bottom panel is part of the frame (iPad), the side panel's copying puts the whole panel into a strip at its usual place and size (`sidePanel.placeStrip`), and touches on the strip are replayed on the canvas's panel, as with the iPhone's column. With the side panel (iPhone) the column is already there; only the battlefield is zoomed.
- **What is shown** never reaches past the battlefield: the canvas's own panel never shows above the strip.
- Back to 1x on every other screen, and at every start (not remembered).
- The rubber band, the touch menu and the guide's item marks go by the battlefield as shown; the marks are cut to it and redrawn when the zoom changes (`ja2view` event).

**Gestures (controls.js).**

| Gesture | |
|---|---|
| tap | reaches the engine when the finger lifts, as before |
| one finger, dragged | the rubber band, as before |
| long press | a tap, since the same day ([No arrow pad, no long press](2026-12-20-no-arrow-pad-no-long-press.md)) |
| two fingers, moving together | move the map: while zoomed first what is shown, the rest scrolls the map at the frame's edge |
| two fingers, their distance changing by more than 8 % | zoom around their midpoint, starting from that distance (no jump); the midpoint also moves what is shown |
| two-finger tap | Escape, as before |
| double tap | double click (run), as before |

## The zoom's first moment (2026-12-20)

On the iPad the zoom jerked at first: it began only once the fingers' distance had changed by 12 %, and then jumped by those 12 % at once. Now it starts from the distance at which the pinch is recognised, and the threshold is 8 %. Test in the controls suite: the first zoom step is 1, and in all the zoom is the final distance over the recognised one.

## One finger moving the map (tried, taken back)

On the same day, at the user's request, one finger dragged at once moved the map like a map app, the rubber band came after resting the finger for 0.4 s (a ring showed it), and a tap while the map still moved only stopped it; the long press was dropped. Before the iPad test the user found the two-finger way better after all, so the gestures went back to how they were; only the zoom stayed.

## Tests

- A new session, "tablet 1180x706, touch, pinch zoom": pinching out zooms (the canvas larger and cut, the strip at its size and place and painted); a tap on the strip reaches the engine (map screen button), and on the map the zoom is back at 1x; two fingers move the zoomed view; a tap on a merc in the zoomed view selects that merc; pinching in goes back to 1x.
- Screenshot: `screenshots/pinch-zoom-2x-panel-in-strip.jpg`.

## Open

- Sharpness: the enlarged frame is scaled, so it gets softer.
- The map scrolls in the engine's steps (40 × 20 px), so a map moved with two fingers follows in small jumps.
