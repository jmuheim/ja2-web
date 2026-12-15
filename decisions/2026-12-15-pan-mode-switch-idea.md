# A switch that makes a one-finger drag scroll the map

- **Status:** idea, deferred
- **Date:** 2026-12-15

## Idea

On the iPhone, scrolling the map with two fingers is tiresome: the screen is small, and two fingers cover much of the battlefield. A switch on the screen would choose what a one-finger drag on the battlefield does:

- **Scroll the map:** the map follows the finger, as it does with two fingers today.
- **Mouse:** the drag draws the selection rubber band, as it does today (settled with the user, 2026-12-15).

## Context

- Today a one-finger drag draws the selection rubber band (see [Drag draws the selection rubber band](2026-12-13-drag-draws-rubber-band.md)), and two fingers scroll the map (see [Scroll the map through simulated arrow keys](2026-12-13-map-scrolling-through-arrow-keys.md)).
- The rubber band only exists in real time, so in turn-based combat the map mode would not take it away.
- Scrolling stays stepwise (40 px across, 20 px up and down per engine step), so the map can follow the finger only roughly, as with two fingers today.

## Possible shape

- Taps, double taps and long press work the same in both modes. Only the drag changes.
- In map mode `controls.js` sends a one-finger drag to the scroller, like the two-finger pan.
- The switch shows its state clearly (two icons, or one icon that changes), so it is always clear what a drag will do.
- On the iPhone with the side panel it could sit next to the arrow pad at the battlefield's bottom left, or in the side panel column.

## Alternatives

- **One-finger drag always scrolls, the rubber band behind long press + drag.** Long press already centers the map (see [Long press centers the map](2026-12-13-long-press-centers-map.md)). On 2026-12-13 the user preferred a selection button to long press + drag.
- **Choose by device** (drag scrolls on the iPhone, draws the rubber band on the iPad): there would be no rubber band on the iPhone at all.

## Open questions

- Only on the iPhone, or on the iPad too?
- Should the mode be remembered across starts?
