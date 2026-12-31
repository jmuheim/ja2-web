# Set the scale on the options screen

- **Status:** implemented; not tested on the iPad yet. Since 2026-12-31 the setting is called "Map", and "Controls" is beside it, see [The controls in a size of their own](2026-12-31-controls-size-apart-from-the-map.md)
- **Date:** 2026-12-14

## Context

The scale could only be set with [`?scale` in the address](2026-12-13-scale-parameter.md). The home-screen app has no address bar, so changing it meant opening the game in Safari first.

## Decision

- On the game's **options screen only** (`OPTIONS_SCREEN`, from the main menu or during a game), a panel at the top right shows "Scale" with one button per factor: 1×, 1.25×, 1.5×, 1.75×, 2×. The active factor is highlighted.
- A tap stores the factor in `localStorage` (`ja2_scale`, the same key `?scale` uses). A `?scale` in the address is removed, so it cannot set the old value again when the page reloads.
- A note under the buttons says that the change shows in the tactical view only after a restart: Quit on the main menu (the page then reloads), or close and reopen the app.
- Only factors the display can use are offered: the engine never renders below 640×480, so in landscape the largest factor is `min(width / 640, height / 480)`. One more factor is offered if it gets clearly closer to that limit (on an 11" iPad, 1.75× gives about 1.71×). A factor set through `?scale` that is not in the list is shown as well.
- The panel lives in `index.html` next to the savegame export/import bar, because the scale logic is there too.
- The same line also holds the Log button, see [Show the engine log](2026-12-14-engine-log-on-options-screen.md).

## Alternatives

- **Change the scale without a restart:** not possible without engine changes, see [the `?scale` decision](2026-12-13-scale-parameter.md).
- **A restart button in the panel:** left out. A restart from the options screen during a game would drop unsaved progress.
- **The settings page (`settings.html`):** it is not linked from the app, so it cannot be reached in the home-screen app.
