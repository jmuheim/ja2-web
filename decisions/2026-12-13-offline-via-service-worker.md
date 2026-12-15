# Offline play via a service worker

- **Status:** implemented, offline play on the iPad confirmed 2026-12-13
- **Date:** 2026-12-13

## Context

Without caching, every start downloaded the whole data package again. The user wants to play on the iPad without a network.

## Decision

`sw.js` keeps everything the game needs in Cache Storage. `manifest.webmanifest` makes the page a full-screen, landscape home-screen app that starts with `index.html`.

- **Engine files** (`e/<hash>/…`): cached once; a new engine has a new path anyway.
- **Data package** (`ja2-gamedata.js` and `.data`):
  - Downloaded in **32 MB HTTP Range parts**. `server.py` answers range requests and sends `Last-Modified` with them.
  - Each part is streamed to the page while it downloads and goes into the cache only when complete.
  - An interrupted download resumes at the first missing part, and within a part at the break point. Each part gets up to 3 tries.
  - Since 2026-12-15 a part request that sends nothing for 15 s is retried, and the page resumes a broken stream at its own byte offset (`?from=`), see [Resume a broken download and watch the start](2026-12-15-resume-download-and-watch-start.md).
  - When the Mac is reachable, a HEAD request compares `Content-Length` and `Last-Modified`; a rebuilt package is downloaded again.
- **Pages** (`index.html`, `controls.js`, `settings.html`, the manifest): network first, cache as fallback. Page loads wait up to 10 s (a waking Tailscale tunnel can be slow), other requests 4 s. A request that fails in under 1.5 s is retried twice after 300 ms: iOS seems to kill the connections of a frozen web app, which made the page look offline.
- **`?nosw`** removes the worker and its caches. Savegames in IndexedDB stay. Since 2026-12-15 it is a one-time reset: afterwards the page starts again without `?nosw`, so the worker comes back and caches a fresh download. Before, the parameter stayed in the address, and on the iPhone every reload deleted the cache and downloaded the whole package again.

## Update 2026-12-15: no redirect loop offline

Offline on a device without the cached package, the game page looped forever: `index.html` found no data and sent the visitor to the chooser (`launcher.html`), and the worker answered that uncached page with `index.html` again. The worker also answered any uncached page, for example under `tests/`, with `index.html`, whose relative URLs then pointed into the wrong folder.

- `index.html` goes to the chooser only when the Mac answers that it has no package. When it cannot reach the Mac and has no cached package, it says "The game data is not on this device yet" and stays.
- The worker falls back to `index.html` only for the site root and `launcher.html`. Other uncached pages fail offline as usual.

## Alternatives

- **`file_packager --use-preload-cache`:** rejected. It stores the package in 64 MB chunks in IndexedDB, but `packageData.slice()` copies each chunk, so the package is briefly in memory twice (about 1.2 GB extra on the iPad).
- **One stream into the cache:** the first version. In the home-screen app the download stalled at 371 MB, and every retry started from 0. Replaced by the range parts.

## Facts learned

- The home-screen app has its own storage, separate from Safari: it downloads the data again and does not see Safari's savegames.
- Safari's 7-day eviction does not apply to home-screen apps. The page also requests `navigator.storage.persist()`.

## Limit

This only saves the download. At every start the whole package is still copied into memory (see [iPad memory limit](2026-12-13-ipad-memory-limit.md)).
