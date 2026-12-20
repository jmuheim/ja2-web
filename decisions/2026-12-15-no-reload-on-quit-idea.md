# Do not reload the page when the game quits

- **Status:** implemented 2026-12-20, see [A Play button after loading, and no restart on quit](2026-12-20-play-button-and-no-restart-on-quit.md)
- **Date:** 2026-12-15

## Idea

When the player quits the game, the page should not reload by itself. Quit means stop playing (user, 2026-12-15).

## Context

- Today a clean quit reloads the page: `onExit` and the frame pump's `ExitStatus` path in `index.html` call `restartGame()`. It flushes the saves to IndexedDB and then calls `location.reload()`, so the game boots back to the main menu. The reason given in the code: without that, the tab would stay dead and black. A guard stops reloading when the game keeps quitting within 4 seconds of each restart.
- The scale setting relies on it: its note says "Quit on the main menu" applies the new scale (see [Set the scale on the options screen](2026-12-14-scale-setting-on-options-screen.md)).
- This behavior was never recorded as a decision. It came with the web layer.
- A page cannot close itself: `window.close()` only works for windows a script opened, not for a tab or a home-screen app.

## Possible shape

- After a quit, flush the saves as today, then show a closing screen instead of reloading: "Game ended. You can close the app now." and a button "Play again" that reloads.
- iOS keeps a home-screen app in the app switcher. Brought back from there, it still shows the closing screen, and the button is the way back into the game. Closed for good, it starts normally next time.
- Adapt the scale setting's note: the new scale applies after Quit and "Play again", or after reopening the app.
