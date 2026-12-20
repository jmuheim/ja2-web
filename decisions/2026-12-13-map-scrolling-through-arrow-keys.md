# Scroll the map through simulated arrow keys

- **Status:** implemented; the arrow pad and the long press removed on 2026-12-20 ([No arrow pad, no long press](2026-12-20-no-arrow-pad-no-long-press.md))
- **Date:** 2026-12-13

## Context

- The engine's pan mode (Shift + middle mouse button, also used by Stracciatella's own two-finger pan) **drops a multi-selection**. `PAN_MODE` is missing from the list of modes that keep it (`Handle_UI.cc`, around line 591). This is an engine bug.
- Pan mode scrolls in 20 px steps, and horizontal steps drift vertically because of the rounding in the isometric conversion.
- On the desktop the user noticed that scrolling with the arrow keys keeps the selection.

## Decision

All map scrolling from `controls.js` simulates arrow keys. It counts the engine's scroll steps (40 px across, 20 px up and down) through the page's frame pump, so the map ends exactly where intended.

- **Arrow pad:** bottom left, in the black strip beside the bottom panel. If there is no room, e.g. in portrait, it sits on the map just above the panel.
  - A tap moves **3 tiles** (`TAP_STEPS`); taps add up.
  - Held longer than 150 ms, it keeps scrolling until release.
- **Two fingers:** single steps only, following the midpoint of the fingers. This gives a more even rhythm; during very fast swipes the map lags behind and catches up.
- **Mac trackpad and mouse wheel:** also active on the desktop. They may take double steps (with Shift) to keep up, with at most 8 steps queued. Pinching is swallowed so the page does not zoom.
- **Long press:** far jumps use Shift to go faster.

## History

1. The pad started at the top right, then moved to the bottom left at the user's request.
2. A tap first moved a quarter of the view (about 7 tiles); the user wanted less, now 3 tiles.
3. The first version used the engine's pan mode, with 40/20 px quantization against the vertical drift. Replaced by arrow keys to keep the multi-selection. The user had first said to leave the selection bug as it was.
4. CSS smoothing was removed (see [Long press centers the map](2026-12-13-long-press-centers-map.md)).

## Limit

The engine never renders positions between its steps, so scrolling is always visibly stepwise. Truly smooth scrolling needs an engine change (see [No engine changes yet](2026-12-13-no-engine-changes-yet.md)).

## Related desktop fix

When the mouse left the canvas, SDL reported the exit point as the new pointer position. That point lies in the engine's 15 px edge-scroll strip, so the map scrolled forever. `controls.js` now catches `mouseleave` and parks the engine's pointer just inside the strip. This applies only to devices without touch, on the tactical screen.
