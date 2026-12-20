# Long press centers the map on that spot

- **Status:** removed on 2026-12-20, not useful (user), see [No arrow pad, no long press](2026-12-20-no-arrow-pad-no-long-press.md); the same day it had already been replaced for a few hours by one-finger dragging of the map ([Pinch zoom of the battlefield](2026-12-20-pinch-zoom.md))
- **Date:** 2026-12-13

## Decision

A long press (0.5 s) on the battlefield scrolls the map so that the spot ends up in the middle. A short ring at the finger confirms that the press registered. The scrolling goes through the arrow-key scroller (see [Map scrolling through arrow keys](2026-12-13-map-scrolling-through-arrow-keys.md)), so it moves in visible steps and gets as close to the map edge as possible. Near the tips of the diamond-shaped map there is little room sideways.

## Alternatives

- **A dark, blurred veil over the battlefield** to hide the stepwise scrolling: built, then removed at the user's request (not needed).
- **CSS shifting of the canvas between engine steps** for smoother panning: built, then removed ("it doesn't help much"). A CSS transform on the canvas also distorted the pointer coordinates SDL measures.
