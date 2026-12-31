# Panel, avatars and buttons in one dock on the right; messages always readable

- **Status:** implemented (`controls.js`, `page/`, engine patch 0030, build `c8d8a7339d72`); tests pass in the headless Chrome and on [an Android emulator](2026-12-29-android-emulator-tests.md); iPad and iPhone test pending. Since 2026-12-31 the strip has [a size of its own](2026-12-31-controls-size-apart-from-the-map.md) and no longer steps aside for the touch menu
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

The panel strip sits in the battlefield's bottom right corner, right-aligned instead of centred. Above it, right-aligned too: the button bar, and above that the avatars. An arrow left of the strip moves the whole dock to the top right corner and back; there the bar and the avatars hang below the strip. Remembered per device (`localStorage` `ja2_dock`). Where the strip is as wide as the window (an iPad on end at a big scale), the arrow is at the left end of the button bar instead.

At the top the strip is flush with the edge, and the guide's book moves to its left, above the arrow. The first version left the book in its corner and started the strip 72 px down, which blocked that height across the whole panel (user, 2026-12-29). In combat the strip starts 20 rows lower: there the engine has its bar with whose turn it is, during the player's turn too, so the dock moves only when a combat starts or ends.

`page/layout.js` works out the strip and hands it to `controls.js` as `__ja2View.dock`; `dockCtl` places one flex box (`#ja2-tools`) at it. The bar wraps when the window is narrow, new rows away from the strip. The zoom slider keeps clear of the box as it does of the strip.

### The iPhone

The panel is a column on the right there and stays one, so there is no arrow. The bar and the avatars sit in the battlefield's bottom right corner, left of the column, in two rows. The guide's badges moved from below the book to its left, because the merc's values are below it. On long, low phones the panel fills the column up to the top; there the book itself is left of the column.

### One merc's inventory

Whenever the selection changes while the team panel is up, the page asks the engine for the single-merc panel (`ja2_panel`). Somebody who opens the team panel by hand keeps it until the next selection. Not while someone talks, while the shot menu is up, or with Stracciatella's original controls.

The two panels differ in height (120 and 140 rows). The framebuffer now has 140 rows below the battlefield (`PANEL_ROWS`), and the engine ends its view 20 rows above the team panel (`ja2_view_cut`), so the battlefield is the same size under both and no black strip shows beside the taller one.

### Several mercs: avatars

From two mercs in the multi-selection on, each gets a small portrait, side by side like the buttons, the one in the lead in gold (first they overlapped like cards, the lead raised; changed the same day, see [The buttons touch](2026-12-29-buttons-without-gaps.md)). A tap hands the lead to that merc and keeps the group (`ja2_select`). The portraits come from the engine (`ja2_face`). Copying them out of the team panel was tried first: that panel is no longer up, and during a fade it gave dark pictures.

### The buttons

Four groups, each a flex row: Save and Load; the engine's own keys; the stances and Sneak; Left/Right and Esc. Since later the same day [they touch, in one row where they fit](2026-12-29-buttons-without-gaps.md).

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

**The rubber band and a stuttering game.** When the game stuttered just as a finger started a rubber band, the band started where the finger was a moment later and could miss every merc. The engine reads the pointer once a frame, and `controls.js` waited a fixed 100 ms between moving there, pressing and following the finger; in a stutter no frame ran in that time. Now each step also waits until the engine has run three frames (`afterFrames`; `page/engine.js` counts them in `__ja2Frame`), at most 2 s. Without a stutter nothing changes: 100 ms are about six frames. The right click had the same weakness, its press and release could fall between two frames, and waits as well: with five games at once on the Mac its test failed in 11 of 20 runs before and in none of 20 after. The Android emulator showed the same weakness in the other gestures; the rule for all of them is in [Touches wait for the engine's frames](2026-12-29-touches-wait-for-engine-frames.md).

`page/style.css` styles every `canvas` as the game's (`position:absolute` at the top left corner). The avatars' small canvases were pinned to the corner of their box by it and looked like a ghost portrait on the battlefield. A canvas of our own needs `position:static`.

## Alternatives

- **Hiding the panel** (the ×, and the peek when a merc was selected): dropped, the user no longer needs it. Moving the dock to the top frees the bottom of the map.
- **The avatars on top of each other in a column:** covers more of the battlefield's height, which the iPhone has little of.
- **A button that folds the bar on the iPhone:** the two rows cover about a quarter of the map's height there, with the avatars almost half of it on the right. The user saw the screenshots and keeps it as it is (2026-12-29).
- **Messages only as HTML:** they would be drawn in another font and need the engine's timing and colours. The engine's own lines stay the normal case.

## Tests

`suite-engine.js`: `checkOverlaps` compares every control of the page with every other one, the panel and the map's frame, and the window's edges. It runs with one merc, with three, with the dock at the bottom and at the top, zoomed in with messages, with item marks on, and on the map. The new sessions "several mercs and messages" (tablet 1194x834, phone 734x393, phone 915x412, and tablet 834x1194 at scale 1.5) also check the avatars, a tap on one, Solo, and that a message's pixels are above whatever covers the corner. They draw the rubber band right after the item marks go, while the game stutters. `suite-controls.js`: the bar's and the slider's placement, the keys, Done, and a rubber band while the engine runs no frames.

## Open

- Try it on the iPad and the iPhone: whether the buttons are easy to hit, and whether the arrow is found.
- In the dock at the top, the strip covers the top right of the battlefield; the engine does not know that, so it centres a merc as before. The subtitles of our mercs are at the top left, so a strip as wide as the window covers them (an iPad on end at a big scale); at the bottom it does not.
