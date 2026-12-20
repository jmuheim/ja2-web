# Read all big archives on demand, not only speech

- **Status:** implemented, tested in desktop Chrome, test on the iPad pending
- **Date:** 2026-12-20
- **Extends:** [Read archives on demand instead of keeping them in memory](2026-12-15-read-archives-on-demand.md), which did it for speech only

## Decision

`Maps.slf`, `Tilesets.slf`, `Anims.slf` and `Loadscreens.slf` (237 MB) are read on demand from OPFS like the speech archives. Together that is 414 of the 485 MB of the package. The game data in memory drops from about 307 MB to 71 MB.

- The only change in `index.html` is the list of archives (`NAMES` in `lazyArchives`). The version line now says "Archives read from this device" instead of "Speech …".
- Copies from before have the speech archives but not the new ones. `data-worker.js` then finds a file missing, and the start takes the *fill* path: everything in memory once, all six archives copied after the game runs (about 9 s more on the iPad than for speech alone). From the next start on, everything is *lazy*.

## Found on the way

- **The guide read `Maps.slf` from memory.** It took the archive's table of contents straight from `node.contents`, which an archive read on demand does not have, so it no longer knew the sector. `slfIndex` in `guide.js` now reads the table through the file's own `read`, which works for both.
- **A reload could fall back to keeping everything in memory.** After Quit or a reload, the new page asked for the OPFS files before the old page's worker had let go of them, got `NoModificationAllowedError`, and took the *off* path. `data-worker.js` now asks again for up to 4 s.

## Result in desktop Chrome

- Second start: the buffer holds 70,780,445 bytes instead of 484,664,755.
- Regression tests (`tests/run.html`): 53 of 53 pass with the archives read from OPFS. Loading the test save reads its map, tileset and animations from there, and the guide finds sector B13.
- The frames of a run with everything in memory and a run with the archives read on demand are identical byte for byte, except 24 pixels (0.006 %) in one small spot of the phone's tactical screen, an animation caught a frame apart. The tactical frame on the desktop is identical.

## Next

- On the iPad: start twice, check the version line, change sectors, load savegames with other apps open.
- In *lazy* mode the start still reads the archive bytes out of the cache and throws them away. Skipping them would shorten the start.
