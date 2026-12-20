# Reopen the savegame database when a flush fails

- **Status:** implemented, tested in desktop Chrome, iPad test pending
- **Date:** 2026-12-20

## Context

On the iPad, after switching to other apps for a while (Documents playing a video, Ultimate Guitar), the red bar "Saving to browser storage failed (storage full or blocked)" came up. The storage was not full.

The savegames and the config live in `/userdata`, which Emscripten's IDBFS copies to IndexedDB every 15 s, when the page goes to the background, and after every save (`__ja2Sync`). IDBFS opens its database once and keeps the connection in `IDBFS.dbs` for good. iPadOS closes IndexedDB connections of a page in the background, and from then on every flush failed with the dead connection: saves made after that would have been lost on a reload.

## Decision

- `syncSaves()` in `index.html` does the flush. When it fails, it closes and forgets the connections in `IDBFS.dbs` and flushes once more; IDBFS then opens a new connection.
- Only when the second try fails too does the red bar come up. It now names the browser's error instead of guessing "storage full or blocked", and a tap hides it.
- All flushes go through it: the interval, going to the background, after a save, before a restart and before the log opens.

## Test

Desktop Chrome: the connection closed from outside (`IDBFS.dbs['/userdata'].close()`), then a flush: the first try fails with `InvalidStateError: The database connection is closing`, the second writes a new file into IndexedDB, and no bar comes up.

## Next

On the iPad: play, switch to other apps for a few minutes, come back, save; the bar should not come up, and the save is there after a reload.
