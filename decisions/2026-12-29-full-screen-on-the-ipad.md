# Full screen on the iPad, as a switch

- **Status:** implemented (`page/options.js`); tested in the headless Chrome only, iPad test pending
- **Date:** 2026-12-29

## Context

In the home screen app iOS keeps a black bar with the clock and the battery above the game. The user asked whether it can go.

- **The manifest cannot do it:** `"display": "fullscreen"` is there, but iOS treats it like `standalone`.
- **`apple-mobile-web-app-status-bar-style`** changes only the bar's look. With `black-translucent` the page lies under the bar, and the clock is over the game.
- **The browser's own full screen** (`requestFullscreen`) hides the bar. By all reports the iPad has it for pages and the iPhone does not. The iPhone shows no bar in landscape.

## Decision

- **A button "Full screen" on the options screen**, off at first and remembered (`ja2_fullscreen`). It is there only where the browser can do it, by the standard's names or WebKit's old ones, and the app does not fill the screen already.
- **A browser allows full screen only in a tap.** So a start with the switch on enters it with the first tap, and so does the way back from another app.
- **Left by the player** (iOS has a button and a swipe for it), it stays off until the next start or the next tap on the switch.

## The switch was missing on the iPad

In its first version the switch believed the media query `(display-mode: fullscreen)`, which says whether the app fills the screen. iOS says yes for every home screen app, with its bar on the screen ([WebKit bug 264218](https://bugs.webkit.org/show_bug.cgi?id=264218), open). So the switch was hidden exactly where it was meant for. Where `navigator.standalone` exists (only on Apple's devices), the query does not count any more.

Whether an iPad's home screen app can do full screen at all, nobody documents. If the switch is still missing there, it cannot. The log on the options screen has the answers of the browser in its line "page started".

## Why not on by default

iOS may lay its own close button over the top left corner, and may take a swipe down as "leave full screen". Both could get in the way of the game: the tips are in that corner, and a drag draws the rubber band. Only the iPad can show this.

## Open

- On the iPad, in the home screen app: is the switch there, does the bar go, does a drag downwards leave full screen, and what does the close button cover?
