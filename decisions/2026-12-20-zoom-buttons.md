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

## 2026-12-21: zoom out for conversations, not for every quote

Found in a review of the changes: `DialogueActive()` is also true for every short call of a merc in combat ("enemy spotted", a hit), so the view zoomed out and back again and again during a battle, also while the player aimed. And a tap during a quote did not count as "moved": the view glided back after the quote, and the tile tapped at 1x moved away from under the second tap.

- Engine patch 0020 (build `9df9ea48e1b3`): `talking` is `"panel"` while a talk panel is open, `"quote"` while someone speaks without one, else `false`; the new field `subtitles` says whether the subtitles option is on.
- `controls.js` (`speaks()`): a talk panel always zooms out; a quote only with subtitles on and not in turn-based combat (`battle`). An older engine's `true` zooms out as before.
- `controls.js` (`hold()`): a finger on the battlefield while zoomed out for a quote keeps the view as it is (nothing put back); taps on a talk panel do not count, so after a conversation the zoom comes back.
- Not run: tests (`suite-engine.js` has no speech test yet); check on the iPad: zoomed in, talk to someone (out and back), a fight with calls (stays zoomed), a quote outside combat with subtitles on, then a tap during it (stays at 1x).

## 2026-12-29: placed beside the panel

The slider sits in the battlefield's bottom right corner, beside the iPhone's column, and above the strip or the × where it would cover them: [The zoom slider and the stance buttons keep clear of the panel](2026-12-29-controls-beside-the-panel.md).
