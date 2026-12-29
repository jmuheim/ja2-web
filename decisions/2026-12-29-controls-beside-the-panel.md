# The zoom slider and the stance buttons keep clear of the panel

- **Status:** still so for the zoom slider (`placeCorner`, `view.keep`), since the same day without a margin ([The buttons touch](2026-12-29-buttons-without-gaps.md)). The stance buttons moved into the button bar the same day, and the × is gone: [the dock on the right](2026-12-29-dock-right-messages-lifted.md)
- **Date:** 2026-12-29 (found in the review of 2026-12-21)
- **Changes:** the placement in [Zoom with a slider](2026-12-20-zoom-buttons.md) and [Stance and stealth buttons](2026-12-20-stance-buttons.md)

## Problem

Found in a review of the changes (both decisions had it as open): the slider sat in the window's bottom right corner and the stance buttons in the bottom left, wherever the panel was.

- **iPhone (side panel):** the slider lay over the bottom of the panel's column, right of the battlefield.
- **iPad (panel over the map):** the strip is 640 framebuffer px wide, centred. On the 11" iPad at scale 1.5 that leaves 117 px beside it, enough by chance; on a narrower window or at a bigger scale the strip reaches the corners and both controls covered its ends (portraits, buttons).
- **Panel hidden:** the × moves to the window's bottom edge, at the strip's right end, and could lie under the slider.

## Decision

Both controls sit in the bottom corners of the battlefield as shown, not of the window, and rise above what the page asks to keep clear where they would cover it.

- `index.html` (`layoutCanvas`): `window.__ja2View.keep` lists the rects to keep clear, in CSS px: the strip (also while it steps aside for the shot menu, so the controls do not jump) and the overlay's × (44 px around its 30 px button). A change of the view or of `keep` sends a `ja2view` event, as a zoom already did (the guide's item marks listen to it too).
- `controls.js` (`placeCorner`): the control goes 8 px inside the battlefield's bottom corner (and the safe area), so on the iPhone left of the column. If it then overlaps a rect of `keep`, it moves up to 8 px above it, a few rounds for the × above the strip. Beside the strip, where there is room, it stays at the bottom. Placed anew only when the view, the window or the control's size changed.

The stance buttons stay a column of four (194 px). On the iPhone that is half the battlefield's left edge; a row or smaller buttons would be the next step if it is in the way.

## Tests

`suite-controls.js`, "zoom slider and stance buttons keep clear of the panel": a strip with little room beside it and a × (both controls off them), a narrow strip (both at the bottom), a column right of the battlefield (the slider left of it). Not run yet. `suite-engine.js` measures the slider where it is, so its zoom test needs no change.

## Open

- Check on the iPad with the panel shown and hidden, and on the iPhone beside the column.
- Over the strip, the slider and the stance buttons cover more of the battlefield's lower part: whether that is in the way.
