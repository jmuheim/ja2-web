# The bottom panel over the map, with a × to hide it

- **Status:** implemented. Changed on 2026-12-29 by [the dock on the right](2026-12-29-dock-right-messages-lifted.md): the strip is right-aligned instead of centred, an arrow that moves it to the top replaces the × and the peek, and the frame has 140 rows below the battlefield instead of 120, so the 20 empty rows under "Limits" are gone
- **Date:** 2026-12-20
- **Builds on:** [Floating panel pieces (idea)](2026-12-15-floating-panel-pieces-idea.md), [Side panel on wide screens](2026-12-15-side-panel-on-wide-screens.md), [Pinch zoom](2026-12-20-pinch-zoom.md)

## Request

The user (2026-12-20, from a screenshot of the iPad/desktop layout with the panel below the map and black bars beside it): draw the panel over the map, with a small × that hides it and shows it again.

## Decision

The default on every screen where the side panel is not taken (iPad, desktop). Web layer only, no engine change.

- **Resolution (`overlayRes`)**: the battlefield, i.e. the frame above the panel's 120 rows, fills the window; the panel's rows lie below it, off screen. iPad 1194×834 at scale 1.5: framebuffer 796×676, battlefield 796×556 instead of 796×416. `?scale` works as before; the engine's minimum (640×480) gives a battlefield of at least 360 rows.
- **Drawing**: `layoutCanvas` fits the battlefield to the window and cuts the canvas above the panel. The panel is shown in the strip that the pinch zoom already uses (`sidePanel.placeStrip`), bottom-aligned over the battlefield's bottom edge, with the same copying from the engine's frame and the same replayed touches.
- **The ×** (`#ja2-panel-x`): at the strip's top right corner while the panel is shown; a click hides the strip and moves the × to the bottom edge at the same x, dimmed; a second click shows it again. Remembered per device in `localStorage` (`ja2_panel_hidden`).
- **Peek when a merc is selected** (user's request, same day): while the player keeps the panel hidden, it comes up as soon as the selection changes to a merc (game state, `mercs[].sel`), and goes again after the next one-finger tap, drag or click on the battlefield that leaves the selection unchanged or empty. A tap that selects another merc keeps it up. Two fingers (zoom, scroll) and taps on the strip or the × do not count. A panel the player has shown stays as it is. The × while it peeks hides it again without changing the player's choice. The first state after entering the tactical screen is only the baseline, so a merc already selected on arrival does not make it peek. The page looks at the selection 600 ms after the finger lifts, which the engine needs to act. Code: `peekSelection` in `index.html`; `sidePanel.visible()` is the choice or a peek.
- **While hidden** the page keeps copying the panel (cheap), so it still knows whether the team or the single-merc panel is up and cuts the canvas right.
- **Touch menu**: the engine draws the Do/Run/X menu in the canvas, under the strip. While it overlaps the strip, the strip steps aside (`ja2state` event, `touchMenu` rect).
- **`controls.js`**: `onBattlefield` takes the battlefield's height from `window.__ja2View` (it was a fixed 140 rows above the bottom).
- **Off switch**: `?overlay=0` gives the old layout (panel below the map). Not remembered. `?res=…` and the side panel (`?side=1`, the iPhone) come first.

## Limits

- The map's bottom edge lies under the panel while it is shown; mercs there are hidden until the panel is hidden or the map scrolled. The engine does not know.
- The shop screen still fits the whole frame to the window, so it is smaller (the frame is 120 rows taller than the window).
- With the single-merc panel up and the strip hidden, the canvas is cut at its 140 rows, so the bottom 20 rows of the window show nothing.

## Tests

`tests/suite-engine.js`: the old desktop and pinch-zoom sessions now run with `?overlay=0`; a new session "tablet 1180x706, touch, panel over the map" checks the resolution, the strip's size and place, the ×, hiding and showing, a tap on the strip, and a tap on a merc above it.

## Open

- Run the tests and try it on the iPad.
- Whether the iPhone's side panel should become a choice between column and overlay.
