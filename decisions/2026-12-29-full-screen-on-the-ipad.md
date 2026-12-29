# Full screen on the iPad, as a switch

- **Status:** implemented (`page/options.js`); tested in the headless Chrome only, iPad test pending
- **Date:** 2026-12-29

## Context

In the home screen app iOS keeps a black bar with the clock and the battery above the game. The user asked whether it can go.

- **The manifest cannot do it:** `"display": "fullscreen"` is there, but iOS treats it like `standalone`.
- **`apple-mobile-web-app-status-bar-style`** changes only the bar's look. With `black-translucent` the page lies under the bar, and the clock is over the game.
- **The browser's own full screen** (`requestFullscreen`) hides the bar. By all reports the iPad has it for pages and the iPhone does not. The iPhone shows no bar in landscape.

## Decision

- **A button "Full screen" on the options screen**, off at first and remembered (`ja2_fullscreen`). It is there only where the browser can do it and the app does not fill the screen already.
- **A browser allows full screen only in a tap.** So a start with the switch on enters it with the first tap, and so does the way back from another app.
- **Left by the player** (iOS has a button and a swipe for it), it stays off until the next start or the next tap on the switch.

## Why not on by default

iOS may lay its own close button over the top left corner, and may take a swipe down as "leave full screen". Both could get in the way of the game: the tips are in that corner, and a drag draws the rubber band. Only the iPad can show this.

## Open

- On the iPad, in the home screen app: does the bar go, does a drag downwards leave full screen, and what does the close button cover?
