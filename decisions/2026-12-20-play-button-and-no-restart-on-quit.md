# A Play button after loading, and no restart on quit

- **Status:** implemented, iPad test pending
- **Date:** 2026-12-20

## Decision

- When the game is ready, the loading screen shows a **Play** button instead of starting the frame loop. The tap starts the loop and wakes the audio context, so the music plays from the first frame (user, 2026-12-20, after the same screen in the GTA1 web project).
- When the game quits, the page flushes the saves and shows a closing screen: "Game ended", "Your saved games are kept. You can close the app now." and a **Play again** button that reloads the page. It no longer reloads by itself. This implements [Do not reload the page when the game quits](2026-12-15-no-reload-on-quit-idea.md).

## Reasons

- Browsers (iOS above all) start audio only after a touch on the page. Without the tap the game ran silent until the player touched something, and the first sounds were lost.
- A quit that restarts the game is not a quit. The reload also hid the reason for the quit behind a fresh main menu.

## Details

- `onGameReady` in `index.html` shows the button; `showPlayButton()` is shared with the closing screen; `endGame()` replaces `restartGame()` and its reload-loop guard (there is no reload left to loop).
- `?autoplay` skips the button. The regression tests use it, except the new `play button` session.
- "Play again" reloads, and the new page shows Play once more: a tap on the old page cannot start audio on the new one. Two taps after a quit.
- The scale setting's note now says "Quit on the main menu and tap Play again".
- The version line on the next start still reads "Last session: game exited (quit)"; `ja2_alive` is cleared at the quit, so closing the app on the closing screen is not taken for a crash.

## Alternatives

- Keep the reload and only add the button: the player would still never see that the game ended.
- Skip the second tap after "Play again" by remembering the tap: not possible, audio needs a touch on the current page.
