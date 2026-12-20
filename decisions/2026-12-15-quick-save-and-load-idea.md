# Quick save and quick load buttons

- **Status:** implemented on 2026-12-20, see [Quick save and quick load buttons](2026-12-20-quick-save-buttons.md); engine hooks since 2026-12-19 ([hooks](2026-12-19-quick-save-and-load-hooks.md))
- **Date:** 2026-12-15

## Idea

One tap saves the game, one tap loads the last quick save, without going through the save and load screens.

## Context

- JA2 has a quick save slot of its own, and the engine build contains its name (`QuickSave`). On a desktop it is reached by keyboard: Alt+S saves, Alt+L loads, in the tactical view and on the strategic map, according to the original game's key list. Not yet checked in this build.
- The iPad and the iPhone have no keyboard in the game, so the quick save cannot be reached there at all.
- Saves already reach IndexedDB and the backup on the Mac by the usual path, because the engine writes the quick save like any other save (see [Back up savegames to the Mac](2026-12-13-savegame-backup-to-mac.md)).

## Possible shape

- Two buttons, shown only in the tactical view and on the strategic map, like the iOS keyboard button (see [iOS keyboard button for text fields](2026-12-13-ios-keyboard-button.md)).
- They send Alt+S and Alt+L as synthetic key events, the same way `controls.js` already sends the arrow keys and Escape. Its `keyEvent()` only knows Shift as a modifier so far, and its key table has no letters.
- No engine change, as long as the engine's keyboard shortcuts work in the web build.
- Quick load throws away the game's current state, so it needs a confirmation (or a long press). Whether the engine asks itself first remains to be checked.
- A short toast confirms the save.

## Open questions

- Where do the buttons go on the iPhone with the side panel: in the side panel column, or on the battlefield next to the arrow pad?
- Is one quick save slot enough, or should it rotate through several slots?
