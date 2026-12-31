# Quick save and quick load buttons

- **Status:** implemented, works on the iPad; since 2026-12-29 Load also offers a restart and stays tappable while a quick load is not possible, see [The clock cursor that stays](2026-12-29-clock-cursor-freeze.md); since 2026-12-31 Load also works after a visit to the save screen (patch 0052), iPad test of that pending
- **Date:** 2026-12-20
- **Builds on:** [Quick save and quick load buttons (idea)](2026-12-15-quick-save-and-load-idea.md) and [the engine hooks](2026-12-19-quick-save-and-load-hooks.md)

## Decision

Asked for by the user on 2026-12-20. `controls.js` shows two buttons, "Save" and "Load", under the guide's book at the top right, on the tactical screen and the strategic map, on touch devices (a desktop has Alt+S and Alt+L).

- They call the engine's hooks `Module._ja2_quick_save()` and `Module._ja2_quick_load()`, which check what Alt+S and Alt+L check and run at the end of the frame.
- A button is greyed out when the game state says it is not possible now (`canSave`, `canLoad`). Load is also greyed out while there is no `QuickSave.sav`.
- Save shows "Game saved (quick save)" once the file is written. The save reaches IndexedDB and the Mac backup by the usual path (`__ja2Sync` after every save).
- Load throws the game in progress away, so the first tap only asks: the button turns gold and says "Load?". A second tap within 3 s loads.
- Touches on the buttons do not reach the game.

The open questions of the idea, answered for now: one quick save slot, as in the game; on the iPhone the buttons sit at the top right like on the iPad.

## Load after the save screen (2026-12-31)

After a save on the game's own save screen, Load asked "Load?", and then nothing happened. The engine makes one list of savegames for both screens and leaves the quick saves out of the one for saving. The quick load took whichever list was meant last. It now asks for the one for loading (`DoQuickLoad` in `SaveLoadScreen.cc`). Alt+L had the same fault, and the original's code still reads the same. Found while testing [the hidden places](2026-12-31-hidden-places-by-the-savegame.md).

## Test

A new test in the phone session (touch): the buttons are shown on the tactical screen, Load is disabled without a quick save, Save writes `QuickSave.sav` and shows the toast, the first tap on Load asks and does not load, the second loads and the game is back in the same sector, and the buttons hide off the tactical screen and the map. The session "new game" loads a quick save right after the save screen; the engine of before fails there.
