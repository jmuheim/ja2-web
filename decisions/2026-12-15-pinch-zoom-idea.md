# Pinch to zoom the battlefield

- **Status:** implemented on 2026-12-20, see [Pinch zoom of the battlefield](2026-12-20-pinch-zoom.md)
- **Date:** 2026-12-15

## Idea

Two fingers pinching apart enlarge the battlefield, pinching together make it smaller again.

## Context

- **The iPhone needs this most.** The engine never renders below 640×480, so on an iPhone in landscape the image is already scaled down (zoom 0.82 with the side panel, see [Side panel on wide screens](2026-12-15-side-panel-on-wide-screens.md)). The scale setting cannot make anything bigger there, because it is already at its limit.
- **Everything is too small on the iPhone today** (user, 2026-12-15). [Floating panel pieces](2026-12-15-floating-panel-pieces-idea.md) would make it about a fifth bigger without any zoom, because the battlefield could then fill the screen.
- **The engine cannot zoom.** Its resolution is fixed at boot (see [Enlarge the game with `?scale`](2026-12-13-scale-parameter.md)). A pinch that picks the scale for the next start and then restarts was offered on 2026-12-13 and declined. It would not help on the iPhone anyway.
- **Two fingers already scroll the map** (see [Scroll the map through simulated arrow keys](2026-12-13-map-scrolling-through-arrow-keys.md)), and a short two-finger tap sends Escape (see [Two-finger tap closes the touch menu](2026-12-14-two-finger-tap-closes-touch-menu.md)). A pinch must be told apart from both: the distance between the fingers changes, not just their midpoint.

## Possible shape

A purely visual zoom in the web layer. The engine keeps rendering the same frame, and the page shows part of it enlarged (CSS `transform: scale()` on the canvas, or the battlefield drawn enlarged into its own canvas).

- Zoom in only, from 1× up to maybe 2×. Zooming out beyond the engine's frame is not possible.
- The bottom panel or the side panel column stays at its size. Only the battlefield is zoomed.
- When zoomed in, two fingers first move the visible section within the frame, and scroll the map only once that section reaches the frame's edge. Alternatively the section stays fixed and two fingers always scroll the map.

## Work to investigate

- **Pointer coordinates:** a CSS transform on the canvas distorted the coordinates SDL measures (see [Long press centers the map](2026-12-13-long-press-centers-map.md)). Every touch on the zoomed battlefield would have to be replayed with corrected coordinates, as the side panel does for its column.
- **The battlefield's limits:** `controls.js` (`onBattlefield`, the arrow pad, long press) and the side panel's `clip-path` assume an unzoomed canvas.
- **Sharpness:** the enlarged image gets softer. On the iPhone, up to about 1.2× only undoes the current downscaling.
- **Combining pinch and scroll** in one gesture, as map apps do, or one of the two per gesture.

## Open questions

- Should the zoom be remembered across starts, or always start at 1×?
- How does the zoom go back to 1×: pinch together, or also a two-finger double tap?
