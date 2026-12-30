# Drag draws the selection rubber band

- **Status:** implemented, confirmed on the iPad; the band left open fixed on 2026-12-20, iPad test pending. Briefly "rest first, then drag" on 2026-12-20, then back to drag at once ([pinch zoom](2026-12-20-pinch-zoom.md))
- **Date:** 2026-12-13

## Context

On the iPad several mercs could not be selected: the rubber band only exists in the engine's mouse path, and only in real time (not in turn-based combat).

## Decision

On the battlefield, a one-finger drag of more than 10 px draws the rubber band. `controls.js` replays it as a mouse drag: move the pointer, press at the **start point**, follow the finger, release. Since 2026-12-29 each step waits for the engine's frames, for a game that stutters ([decision](2026-12-29-touches-wait-for-engine-frames.md)); since 2026-12-30 only for them (below).

## History

1. First a **selection button** at the top right: tap it, then drag the frame. The user chose it over "long press + drag" and "all touch as mouse". On iOS the frame was drawn and all mercs in it got selected.
2. Then **drag = rubber band** at the user's request, and the button was removed. Dragging to move the target cursor is useless anyway, because the finger hides what is underneath.

## The band stayed open (fixed 2026-12-20)

On the iPad the band sometimes stayed open after the finger had left the screen. The engine takes the release only with the pointer on the battlefield and over a tile of the map (`Real_Time_Input.cc`: `gViewportRegion`, `usMapPos != NOWHERE`); a finger that ended on the bottom panel or in the black beyond the map's edge was released where the engine does not look. Now the pointer of the drag stays on the battlefield, and if the game state still says `RUBBERBAND_MODE` after the release, the pointer (button up) steps back toward the start of the drag, a quarter of the way each time, until it is over a tile and the engine closes the band. Two new tests in the controls suite.

## The cursor that flashed before the band (gone since 2026-12-30)

The user noticed that the move cursor shows for a moment where the finger landed, goes away, and only then the band is drawn. It was a side effect, not meant: the pointer waited there for 100 ms before the press and 100 ms after it, and until the band shows, the engine draws its cursor under the pointer.

Now each of the two steps waits for two engine frames and no fixed time. In the headless Chrome the cursor shows for about 80 ms instead of 220 ms, and the band comes that much sooner. Neither step can go: without the first one the press acts on what the pointer was on before (on an enemy it would be a shot), without the second one the band starts in the wrong place.

The rest needed the engine (patch 0043): right before its first mouse event the page announces the band (`ja2_band_next`), and the engine does not draw its cursor until the band is there, for 0.5 s at most.

**A mouse and Stracciatella's own controls stay as they were.** The user worried that our changes begin to affect each other, so this one is kept apart:

- Only `controls.js` announces a band, and only for a finger's drag with our gestures. A mouse never gets there. With Stracciatella's own controls every touch goes straight to the engine, and the engine refuses an announcement as well. Turn-based combat has no band, so there it refuses too.
- Only the drawing is left out (`DrawUICursor`). The engine's modes, its kind of cursor (which it also uses to decide things, such as reloading or leaving the sector) and what a click does are not touched.
- The same input on the engine before and after differed in one of 13 points, the cursor before our band. A regression test now checks all three kinds of input: our drag, a mouse right after it, and a drag with Stracciatella's own controls.

## Consequences

- A tap reaches the game only when the finger lifts: `controls.js` holds it until it is clear the touch is not a drag. Most actions fire on release anyway.
- Lost: the engine's own drag to move the target cursor, and its long press on the selected merc to change stance. The stance buttons in the bottom panel still work.
