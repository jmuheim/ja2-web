# Panel, avatars and buttons in one dock on the right; messages always readable

- **Status:** implemented (`controls.js`, `page/`, engine patch 0030, build `c8d8a7339d72`); tests pass in the headless Chrome; iPad and iPhone test pending
- **Date:** 2026-12-29
- **Changes:** [The bottom panel over the map](2026-12-20-panel-over-the-map.md) (no × and no peek any more), the placement in [The zoom slider and the stance buttons keep clear of the panel](2026-12-29-controls-beside-the-panel.md) and [Stance and stealth buttons](2026-12-20-stance-buttons.md)

## Request

The user's notes from the iPad (2026-12-29):

- The page's own buttons must not cover other controls or be covered; arrange them with flexbox.
- One merc selected: this merc's inventory at the bottom right. Several: their avatars stacked there too.
- A toggle moves all this to the top right; the × that hid the panel is no longer needed.
- The engine's messages at the bottom left ("hears a noise from the northwest") must always stay visible.
- More buttons, such as the click level (roof or ground), possibly in a row above the panel.

Known overlaps: the messages under "Sneak"; Save and Load over the panel's column on the iPhone; the map screen's buttons over the right edge of the map's frame.

## Decision

### The dock (iPad, desktop)

The panel strip sits in the battlefield's bottom right corner, right-aligned instead of centred. Above it, right-aligned too: the button bar, and above that the avatars. An arrow left of the strip moves the whole dock to the top right corner and back; there the bar and the avatars hang below the strip. Remembered per device (`localStorage` `ja2_dock`). At the top it starts 72 px down, below the guide's book and its badges.

`page/layout.js` works out the strip and hands it to `controls.js` as `__ja2View.dock`; `dockCtl` places one flex box (`#ja2-tools`) at it. The bar wraps when the window is narrow, new rows away from the strip. The zoom slider keeps clear of the box as it does of the strip.

### The iPhone

The panel is a column on the right there and stays one, so there is no arrow. The bar and the avatars sit in the battlefield's bottom right corner, left of the column, in two rows. The guide's badges moved from below the book to its left, because the merc's values are below it.

### One merc's inventory

Whenever the selection changes while the team panel is up, the page asks the engine for the single-merc panel (`ja2_panel`). Somebody who opens the team panel by hand keeps it until the next selection. Not while someone talks, while the shot menu is up, or with Stracciatella's original controls.

The two panels differ in height (120 and 140 rows). The framebuffer now has 140 rows below the battlefield (`PANEL_ROWS`), and the engine ends its view 20 rows above the team panel (`ja2_view_cut`), so the battlefield is the same size under both and no black strip shows beside the taller one.

### Several mercs: avatars

From two mercs in the multi-selection on, each gets a small portrait, overlapping like cards, the one in the lead raised. A tap hands the lead to that merc and keeps the group (`ja2_select`). The portraits come from the engine (`ja2_face`). Copying them out of the team panel was tried first: that panel is no longer up, and during a fade it gave dark pictures.

### The buttons

Four groups, each a flex row: Save and Load; the engine's own keys; the stances and Sneak; Left/Right and Esc.

| Button | Key | Does |
|---|---|---|
| Level | Tab | the click level: roof or ground |
| Next | Space | the next merc |
| Burst | B | single shot or burst |
| Enemy | E | look at the next visible enemy |
| Solo | none (`ja2_select`) | only the active merc stays selected |
| Done | D | ends the turn; only in combat, on the player's turn |

### Messages

The engine writes its messages at the bottom left. The page tells it how many rows higher they must be to clear whatever covers their place (`ja2_messages_up`), measured from the real layout, also for lines already on the screen. While the battlefield is zoomed in, that place can be out of view: then the page writes the lines itself (`#ja2-msgs`, from `messages` in the game state).

### The strategic map

On touch devices the map keeps a margin of 64 px on the right for the book, Save and Load, Left and Esc (`RAIL_W`, `rail()` in `page/layout.js`). The picture moves left for it and gets smaller only if there is no room: on the 11" iPad it moves 23 px, on the iPhone the black border was wide enough. Pushing the buttons in from the edge instead was tried and put them onto the map on the iPhone.

## Found on the way

`page/style.css` styles every `canvas` as the game's (`position:absolute` at the top left corner). The avatars' small canvases were pinned to the corner of their box by it and looked like a ghost portrait on the battlefield. A canvas of our own needs `position:static`.

## Alternatives

- **Hiding the panel** (the ×, and the peek when a merc was selected): dropped, the user no longer needs it. Moving the dock to the top frees the bottom of the map.
- **The avatars on top of each other in a column:** covers more of the battlefield's height, which the iPhone has little of.
- **Messages only as HTML:** they would be drawn in another font and need the engine's timing and colours. The engine's own lines stay the normal case.

## Tests

`suite-engine.js`: `checkOverlaps` compares every control of the page with every other one, the panel and the map's frame, and the window's edges. It runs with one merc, with three, with the dock at the bottom and at the top, zoomed in with messages, and on the map, on the iPad's and the iPhone's size. The new sessions "several mercs and messages" (tablet 1194x834 and phone 734x393) also check the avatars, a tap on one, Solo, and that a message's pixels are above whatever covers the corner. `suite-controls.js`: the bar's and the slider's placement, the keys, Done.

## Open

- Try it on the iPad and the iPhone: whether the buttons are easy to hit, and whether the arrow is found.
- On the iPhone the two rows and the avatars cover a good part of the battlefield's lower half. If that is in the way: a button that folds the bar.
- In the dock at the top, the strip covers the top right of the battlefield; the engine does not know that, so it centres a merc as before.
