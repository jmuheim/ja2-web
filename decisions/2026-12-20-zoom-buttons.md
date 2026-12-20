# Zoom with a slider, not a pinch (first with + and - buttons)

- **Status:** implemented in `controls.js` (the slider) and `index.html` (the zoom itself); tests rewritten, not run yet (the user saves credits); not seen in a browser yet; iPad test pending
- **Date:** 2026-12-20
- **Changes:** the gesture part of [Pinch zoom of the battlefield](2026-12-20-pinch-zoom.md)

## Decision

The user found moving the map with two fingers less smooth than before and suggested + and - buttons at the bottom right instead of the pinch. Cause, found in `controls.js`: the pinch was recognised once the fingers' distance differed by 8 % from the distance at the start of the gesture, and that distance was never updated while the fingers moved. On a long two-finger drag the distance drifts that far on its own; the gesture then turned into a zoom, and the map stopped scrolling for the rest of it.

Then the user asked for a smooth, stepless zoom and chose "the slider alone, without buttons" over "slider with + and - at its ends".

- Two fingers only move now: what is shown while zoomed, then the map at the frame's edge (or at 1x). The pinch is gone.
- `#ja2-zoom` (controls.js, `zoomCtl`): a vertical slider, 44 × 170 px, in the window's bottom right corner (8 px from the edges and the safe area), on the tactical screen. 1x at the bottom, 2.5x at the top, linear. A touch on the track glides to that level in 200 ms (ease-out); the handle then follows the finger directly; within 6 % of the bottom it snaps to 1x. The zoom is around the middle of what is shown. Two fingers moving the view stop a glide.
- The slider only calls `window.__ja2Zoom.by(f, cx, cy)` and `.level()` (index.html), and reads `__ja2View`; so `?dev` reloads the slider with `controls.js`, no page reload. (The first version, + and - buttons with steps of 0.5, then 0.25, lived in `index.html`; it is gone, and a leftover `#ja2-zoom` of an old page is removed.)
- Back to 1x on other screens, as before.
- **Speech:** the speech box of a merc and its subtitles are drawn at fixed places of the frame, which a zoomed view does not show (user, 2026-12-20). The game state has a new field `talking` (engine patch 0016: `DialogueActive()` or a talk panel open); while it is true the page glides out to 1x and, when the speech ends, glides back to the zoom and the part that was shown. If the user moved the slider or the view meanwhile, nothing is put back. Needs `window.__ja2Zoom.get()` and `.set()` (index.html).

## Talk panel in the middle (tried, taken back)

On 2026-12-20 the user asked for the panel of a conversation with a person to open in the middle of the battlefield instead of beside that person (engine patch 0017, build `2160be7384c0`) and took it back the same day. It was never committed; the panel opens where the engine always put it.

## Open

- Not seen in a browser (the Chrome extension was not connected): check on the iPad what the slider covers at the strip's right end, and on the iPhone over the column.
- Whether 170 px is long enough for fine steps with a thumb.
- Speech zoom: one more reload of the page, the engine `bce0c05f4ff2` and `index.html` changed; a very short quote zooms out and back at once, which may be restless: say so if it is.
- This change needs one reload of the page, because `index.html` lost the old buttons; after that `?dev` takes slider changes live.
