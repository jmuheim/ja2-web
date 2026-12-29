# Incomplete savegames are refused, and not stored in the backup

- **Status:** implemented (engine patch 0032, `server.py`, `controls.js`, `page/options.js`), tests pass
- **Date:** 2026-12-29

## Context

`history/20261222-221435_QuickSave.sav` in the savegame backup made the engine stop when it was loaded: the file ends in the middle. Worse, such a file in the save folder stopped the engine at **every start**, because the main menu reads the list of all savegames. The last four bytes of a savegame say how long the part before them is. In a file that ends too early these are any four bytes, and the engine asked for gigabytes of memory.

Where it came from: `server.py` stored whatever had arrived when the connection broke during an upload (the iPad falls asleep), as if it were the whole file.

## Decision

- **The engine checks the length** of every savegame before it reads the part at the end. An incomplete one stays in the list; loading it says "Loading failed: The file is incomplete." and nothing else happens. The game that is running goes on, also after the Load button and Alt+L: these used to leave the battlefield before they looked at the file.
- **`ja2_quick_load()` returns 2** for an incomplete quick save, so the page's Load and Restart buttons can say so.
- **The server drops an upload that breaks off** and keeps the file it had. The page sends it again with the next save.

A file that is damaged in the middle but has its full length still fails while loading: a message, then the main menu, no crash.

## Alternatives

- **Hide incomplete savegames from the list:** the player would look for the file and not know why it is gone.
- **Repair them:** what is missing at the end cannot be made up.
