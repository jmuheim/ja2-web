# Live with the iPad memory limit for now

- **Status:** accepted, watch during testing
- **Date:** 2026-12-13

## Context

- The user's iPad is an **iPad Air 4 with 4 GB RAM**. A single web process probably gets about 1.5 GB; Apple does not publish the limit.
- The game needs the 508 MB data package in memory (MEMFS), at least 512 MB of WebAssembly heap (`INITIAL_MEMORY`), plus Safari itself.
- Loading a savegame reloaded the page (iPadOS killed it) until the user closed all other tabs and apps. Then it worked.

## Decision

- Accept it for now: close other apps and tabs before playing.
- Autosaves and the [backup to the Mac](2026-12-13-savegame-backup-to-mac.md) keep losses small. The [version line](2026-12-13-loading-screen-version-line.md) shows "Last session: CRASHED" after such a kill.

## If crashes recur

Keep the big archives (speech, about 175 MB) in Cache Storage and read them on demand instead of copying the whole package into memory at start. That frees about an eighth to a sixth of the memory, but it is a bigger change.

Any additional data, such as Wildfire maps, makes this tighter.

## Update 2026-12-15

- Until then the package was in memory twice for a moment at start. Fixed in [Load the data package into one buffer](2026-12-15-load-data-package-into-one-buffer.md).
- The speech archives (177 MB) are now read on demand from OPFS instead of being kept in memory, from the second start after a new package on. See [Read archives on demand](2026-12-15-read-archives-on-demand.md). Since 2026-12-20 also maps, tilesets, animations and load screens: 71 MB of game data stay in memory instead of 485 MB ([Read all big archives on demand](2026-12-20-read-all-big-archives-on-demand.md)).

## Update 2026-12-20

A reload after other apps had run hung with "RangeError: Out of memory": the engine reserved 4 GB of address space for its shared memory. The page now makes it with a 1 GB maximum and falls back to smaller ones, see [The page makes the engine's memory](2026-12-20-engine-memory-maximum.md).
