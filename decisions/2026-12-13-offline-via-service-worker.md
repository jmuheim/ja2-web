# Offline play via a service worker

- **Status:** implemented, offline play on the iPad confirmed 2026-12-13
- **Date:** 2026-12-13

## Context

Without caching, every start downloaded the whole data package again. The user wants to play on the iPad without a network.

## Decision

`sw.js` keeps everything the game needs in Cache Storage. `manifest.webmanifest` makes the page a full-screen, landscape home-screen app that starts with `index.html`.

- **Engine files** (`e/<hash>/…`): cached once; a new engine has a new path anyway. Old ones are removed since 2026-12-31 ([decision](2026-12-31-old-engines-leave-the-device.md)).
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

## Update 2026-12-20: cached parts are streamed, not read whole

On the iPad, after a reload that followed other apps, every start stopped at the same byte (384 MB, another time 320 MB) with "[data] download stopped at … TypeError: Load failed" and retried every 10 s, forever. The server log showed no request: the part was in the cache.

- First guess: the part was damaged. The worker was changed to drop a part it could not read and download it again. The iPad's console then said why the read failed: "Out of memory". The worker read each cached part into one 32 MB buffer (`arrayBuffer()`), and after the reload the process had no room for it; the worker shares the page's process, see [The page makes the engine's memory](2026-12-20-engine-memory-maximum.md).
- Now the worker passes a cached part on chunk by chunk, as the page reads it, and never holds a whole part. It drops a part only when its size is wrong; a failed read goes back to the page, which asks again from its byte (`?from=`).
- Tested in desktop Chrome: the bytes from the worker match the server's at four offsets, also across part boundaries; a part replaced by a 6-byte entry fails the first read, is downloaded again on the second and is 32 MB again; regression tests pass.

## Update 2026-12-22: a server error counts as offline

The game started on the iPad only while `server.py` ran. With the Mac awake but the server stopped, `tailscale serve` still answers, with "502 Bad Gateway". For the worker that was an answer, not a failure: it passed the 502 on for `index.html`, `controls.js` and the other pages instead of using the cached copies. Without network at all (flight mode, Mac asleep) the fetch fails, so that case already worked.

- `networkFirst` now treats every 5xx answer like a failed request: the cached copy is used, and without one the request fails.
- The data package and the engine already behaved: the HEAD check counts a 502 as "unreachable", and the engine and the cached parts never ask the network.
- Before going offline, start the game once with the server running, so the iPad gets the new worker, the current engine and the package. The loading screen then says "ready offline".

## Update 2026-12-29: the page's files are one set

`index.html`, `page/`, `guide.js`, `controls.js` and `data-worker.js` no longer follow "network first" one by one. They are kept and started as one set of one version, see [The page's files start as one set of one version](2026-12-29-page-files-as-one-set.md). `settings.html`, the manifest and `guide.json` work as before.

## Update 2026-12-29: a server error is not "no package"

With the Mac awake, `server.py` stopped and no package on the device, the page still took the 502 for the answer that the Mac has no package. It went to the chooser, and when that page had never been opened on the device, it looped again as on 2026-12-15, one round every two seconds.

- The page now counts every 5xx for `ja2-gamedata.js` as "unreachable" and says "The game data is not on this device yet". Only another error, such as 404, leads to the chooser.
- `tests/test_sw.mjs` runs the page's loader with the worker for each case. Seen in desktop Chrome before and after the change.

Later the same day the chooser went: without a package `index.html` itself [asks for a ZIP of the player's own game](2026-12-16-import-own-game-zip-in-browser.md), and "The game data is not on this device yet" has a button for it.

## Alternatives

- **`file_packager --use-preload-cache`:** rejected. It stores the package in 64 MB chunks in IndexedDB, but `packageData.slice()` copies each chunk, so the package is briefly in memory twice (about 1.2 GB extra on the iPad).
- **One stream into the cache:** the first version. In the home-screen app the download stalled at 371 MB, and every retry started from 0. Replaced by the range parts.

## Facts learned

- The home-screen app has its own storage, separate from Safari: it downloads the data again and does not see Safari's savegames.
- Safari's 7-day eviction does not apply to home-screen apps. The page also requests `navigator.storage.persist()`.

## Limit

This only saves the download. At every start the whole package is still copied into memory (see [iPad memory limit](2026-12-13-ipad-memory-limit.md)).
