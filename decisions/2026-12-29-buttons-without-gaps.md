# The buttons touch, in one row where they fit

- **Status:** implemented (`controls.js`), tests pass, iPad and iPhone test pending. Since 2026-12-30 the buttons are 27 px with icons instead of 44 to 48 px with words, see [the look of the game's panel](2026-12-30-pixel-look.md); still without gaps, but the bar is no longer as wide as the panel
- **Date:** 2026-12-29
- **Changes:** the button bar of [the dock on the right](2026-12-29-dock-right-messages-lifted.md), the place of Restart from [the clock cursor that stays](2026-12-29-clock-cursor-freeze.md)

## Context

The user on 2026-12-29: gaps between the buttons do not help much and take more room than needed. Then, with the screenshots: the portraits and the zoom slider need no gap either, and the active merc should not stick out of the row, another color is enough.

## Decision

- **No gaps** between the buttons, the groups and the rows, and none between the bar and the panel. A thin line parts them, like the keys of a keypad. The same for the column beside the strategic map.
- **One row where each button gets 44 px**, the usual least size for a finger. On the iPad all 14 share the panel's width, 45.7 px each, so the bar is exactly as wide as the panel and covers half the height it did. On a phone 915 px wide they fit in one row as well.
- **Otherwise two rows** (a phone 734 px wide, a big scale): Save, Load and the engine's keys at the panel, the stances and the mouse buttons above.
- **Load keeps its size and place while it asks**, and Restart stands over it instead of beside it. Before, Load grew and Restart appeared to its right: Load moved away, and a second tap at the same place would have hit Restart.
- **The portraits of a group and the zoom slider** belong to the same block: the portraits stand side by side right on the bar, as wide as its buttons, and the slider right on them, as wide as one. The active merc is in gold (frame and name) instead of raised, and nobody's portrait is half covered by the next one any more. On the iPad a button is 2.3 px narrower than a portrait, which loses a pixel on each side. With more mercs than fit, they go into a second row. The notice about muted mercs touches as well.
- **A button that is off** has faint letters on the same background, so the bar does not look as if it had holes.

## Alternatives

- **Small gaps (2 px):** still cost width, and with 14 buttons the one row would not fit on the iPad.
- **Two rows of seven on the iPad:** wider buttons, but twice the height.

## Open

- Whether neighbours are hit by mistake on the real devices. The buttons are not smaller than before except by 2 px on the iPad, and the ones that matter most ask first (Load) or are off when they do not apply (Done).
