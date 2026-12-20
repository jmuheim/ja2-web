# Read all big archives on demand, not only speech

- **Status:** implemented; works on the iPad (second start: 395 MB less memory); sector changes and savegame loads with other apps in the background work since the fixes of 2026-12-20
- **Date:** 2026-12-20
- **Extends:** [Read archives on demand instead of keeping them in memory](2026-12-15-read-archives-on-demand.md), which did it for speech only

## Decision

`Maps.slf`, `Tilesets.slf`, `Anims.slf` and `Loadscreens.slf` (237 MB) are read on demand from OPFS like the speech archives. Together that is 414 of the 485 MB of the package. The game data in memory drops from about 307 MB to 71 MB.

- The only change in `index.html` is the list of archives (`NAMES` in `lazyArchives`). The version line now says "Archives read from this device" instead of "Speech …".
- Copies from before have the speech archives but not the new ones. `data-worker.js` then finds a file missing, and the start takes the *fill* path: everything in memory once, all six archives copied after the game runs (about 9 s more on the iPad than for speech alone). From the next start on, everything is *lazy*.

## Found on the way

- **The guide read `Maps.slf` from memory.** It took the archive's table of contents straight from `node.contents`, which an archive read on demand does not have, so it no longer knew the sector. First fixed by reading the table through the file's own `read`; the same day the hook went away altogether, since the default engine reports the sector ([own engine as default](2026-12-20-own-engine-as-default.md)).
- **The engine reads its archives field by field.** About 170,000 reads of 40 bytes on average at the start alone. One worker round trip each made the start 2.7 s slower (5.4 s instead of 2.7 s). Reads below 64 KB now come out of a cache of 32 blocks of 64 KB on the page (2 MB); bigger reads go straight to the worker. That leaves 115 round trips (73 ms) at the start, and the start takes as long as with everything in memory. `window.__ja2LazyStats` counts them.
- **A reload could fall back to keeping everything in memory.** After Quit or a reload, the new page asked for the OPFS files before the old page's worker had let go of them, got `NoModificationAllowedError`, and took the *off* path. `data-worker.js` now asks again for up to 4 s.

## Result in desktop Chrome

- Second start: the buffer holds 70,780,445 bytes instead of 484,664,755.
- Regression tests (`tests/run.html`): 53 of 53 pass with the archives read from OPFS (54 of 54 with the own engine as default). Loading the test save reads its map, tileset and animations from there, and the guide finds sector B13.
- The frames of a run with everything in memory and a run with the archives read on demand are identical byte for byte, except 24 pixels (0.006 %) in one small spot of the phone's tactical screen, an animation caught a frame apart. The tactical frame on the desktop is identical.

## iPad test (2026-12-20)

- The second start says "Archives read from this device (395 MB less memory)".
- After switching to other apps (a video in Documents, Ultimate Guitar) two things went wrong, neither from the archives: saving to IndexedDB failed, fixed in [Reopen the savegame database](2026-12-20-reopen-savegame-database.md); and a reload hung at "Waiting for: engine" with "RangeError: Out of memory", fixed in [The page makes the engine's memory](2026-12-20-engine-memory-maximum.md).

## Next

- On the iPad: change sectors and load savegames with other apps open, now with both fixes.
- ~~In *lazy* mode the start still reads the archive bytes out of the cache and throws them away.~~ Done on 2026-12-20: `readPackage` stops where an archive read on demand begins and asks again from where it ends (`?from=`, the way a broken download goes on), so it reads the 86 MB that go into memory, not the whole package. The progress bar counts those. In desktop Chrome the data is ready after about 450 ms instead of 780 ms, the main menu after about 970 ms instead of 1,300 ms; all 171 files in memory (82 MB) match the package byte for byte.
