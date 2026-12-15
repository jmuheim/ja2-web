# Load the data package into one buffer

- **Status:** implemented, test on the iPad pending
- **Date:** 2026-12-15

## Problem

The loader that `file_packager.py` generates (`ja2-gamedata.js`) collects the downloaded pieces in an array and then copies them into a new buffer of the package size. For a moment the whole package (485 MB) is in memory twice, next to the WebAssembly heap. This peak comes before the game even starts, so it is the first point where a device with less memory than the iPad Air 4 fails.

## Decision

`index.html` loads the package itself and hands it to the loader (`loadDataPackage` and `readPackage`):

1. Fetch `ja2-gamedata.js` as text. `sw.js` decides on this request whether the cached package is still current, as before.
2. Read the package size from the loader (`remote_package_size`) and allocate one buffer of that size.
3. Stream `ja2-gamedata.data` into it and drive the progress bar.
4. Set `Module.getPreloadedPackage`, which the loader asks before it fetches anything itself, then run the loader text as a script. Since [Read archives on demand](2026-12-15-read-archives-on-demand.md), `index.html` no longer runs the loader: it takes the file list from it and creates the MEMFS files itself, the same way.

- MEMFS keeps the files as slices of that buffer without copying (`canOwn`), so the package is in memory exactly once.
- The engine (`ja2.js`) loads at the same time as the data. A run dependency holds `main()` until the loader has run.
- The engine's own `ja2.data` loader asks the same hook. The hook answers only for `ja2-gamedata.data`.
- A failed download now shows an error on the loading screen instead of hanging. Running out of memory for the buffer says so. Since [Resume a broken download](2026-12-15-resume-download-and-watch-start.md), a broken download goes on by itself instead.

## Result

Tested in desktop Chrome: the game starts to the main menu. All files under `/game/gamedata/data` share one buffer of 484,664,755 bytes (the package size), and the loader did not download anything itself.

## Alternatives

- **Patch `ja2-gamedata.js`:** rejected. It is generated, lives outside git and is overwritten by every package build.
- **`file_packager --use-preload-cache`:** already rejected in [Offline play via a service worker](2026-12-13-offline-via-service-worker.md), it also holds the package twice.

## Next

- Start the game on the iPad and load a savegame, also with other apps open.
- The steady state is unchanged: the package still stays in memory while the game runs. [Read archives on demand](2026-12-15-read-archives-on-demand.md) is the next step for that.
