# No arrow pad, no long press to center the map

- **Status:** implemented, tested in desktop Chrome, iPad test pending; what the long press does instead is open
- **Date:** 2026-12-20
- **Changes:** [Scroll the map through simulated arrow keys](2026-12-13-map-scrolling-through-arrow-keys.md) (the pad is gone) and [Long press centers the map](2026-12-13-long-press-centers-map.md) (gone)

## Decision

At the user's request, after trying the iPad with pinch zoom: the long press that scrolled the pressed spot to the middle was not useful, and the arrow pad at the bottom left is not needed now that two fingers move the map (and zoom). Both are removed from `controls.js`.

- A long press is now a plain tap: it reaches the engine when the finger lifts.
- The scroller stays, for two fingers and for the trackpad and mouse wheel on a desktop; its hold and step functions, used only by the pad, are gone. So is the pad's stepping aside for the touch menu.

## Open

What the long press should do. Ideas put to the user: a direct "Do" on the pressed spot (bandage a merc with the first aid kit in hand without the touch menu), the information the engine shows under a mouse pointer, or the engine's right click.

## Tests

The controls suite: a long press is a tap; the pad's tests are gone; "destroy" now holds arrow keys through two fingers. The phone session drags the battlefield with two fingers instead of the long press. The tablet session no longer checks the pad.
