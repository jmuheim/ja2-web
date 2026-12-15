# Resume a broken download and watch the start

- **Status:** implemented, test on the iPhone pending
- **Date:** 2026-12-15

## Problem

On the iPhone the user had to reload several times before the game data was complete, and sometimes once more before the game really started.

The iPhone has no console, so the causes are not confirmed. The likely ones:

- **Auto-lock.** An iPhone locks itself after 30 s by default. iOS then suspends the page and its service worker, and the 485 MB download breaks. Each reload resumed at the first missing 32 MB part, so a few reloads got it complete.
- **A stalled connection.** A dead Wi-Fi connection can stall without ever failing. The part downloads in `sw.js` had no timeout, so the download waited forever.
- **A new `sw.js` taking over mid-load.** It activates at once (`skipWaiting`, `clients.claim`), which can end the old worker's stream.
- **A hang after the download.** The start waits for several things (engine, worker threads, saves, the Mac's saves); nothing showed which one did not come.

## Decision

### Download (`readPackage` in `index.html`, `sw.js`)

- A broken or stalled download goes on by itself in the same page load. It waits 2, 4, 8, then every 10 s, and retries at once when the app comes back to the foreground. The loading screen says "Download interrupted" and counts down.
- A retry asks only for the rest: `ja2-gamedata.data?from=N` through `sw.js` (the response confirms the offset with `X-Ja2-From`), a Range request without the worker. A response that starts earlier is skipped up to the bytes the page has, so an older `sw.js` works too.
- **Stall timeouts:** no byte for 20 s on the page, 15 s in `sw.js` for one part request. The page gives a stalled attempt up directly: in Chrome, aborting the fetch did not end the read of a body that comes from the service worker. When the page gives up a stream, `sw.js` aborts that stream's part download.
- In `sw.js`, only failed tries without progress count against the 3 tries per part.
- The download stops for good only when the package on the Mac changed (`X-Ja2-Version` or the size differs from the loader), on a 4xx answer, or when the bytes do not fit the loader.
- The package is marked complete (`ja2-gamedata.version`) only when every part is in the cache. A stream that started at an offset may not have cached the parts before it.
- **Where the data comes from:** every start copies the package into memory, also from the cache, so the bar always counts to the full size. The loading screen therefore says "Downloading game data…" or "Loading game data from this device…" (the package is marked complete in the cache). Reading it from the device took 0.7 s in desktop Chrome.
- **Screen on:** the page holds a screen wake lock from the start of the download until the game runs (Safari 16.4+, in home-screen web apps from iOS 18.4). Without it the download still resumes after unlocking.

### Start (`boot` in `index.html`)

- Once the data is in, the loading screen says "Starting the game…" and what the start still waits for: `engine`, `saved games`, `saves on the Mac`, `engine threads`, `game`. "Engine threads" covers the engine's own run dependencies: its 8 worker threads and its `ja2.data`.
- No progress for 30 s of visible time: the page reloads once by itself, as the player would. A second hang within 5 minutes stays on screen ("The start is stuck", what it waits for, tap to reload).
- The next start's version line says "Last start hung, waiting for …", with the last error the engine or the page reported.
- Only for the bundled package; `?src=local` and `?src=cloud` have their own screens.

## Tested

Desktop Chrome against a copy of `server.py` on another port (its own origin and caches), capped at 15 MB/s:

| Test | Result |
|---|---|
| Server gone for 25 s during the download | Went on at 159 MB once it was back; game started; all 484,664,755 bytes in MEMFS equal the cached parts, which equal the package on disk (SHA-256 of two parts) |
| Server sends nothing for 32 s | Detected after 20 s, went on at 51 MB one second after the server sent again; bytes equal; 17 requests for 15 parts, no duplicate downloads |
| Start held by an extra run dependency | "Waiting for: engine threads"; after 30 s the page reloaded and the next start showed "Last start hung, waiting for engine threads"; a second hang showed the message on screen |

Chrome reports a covered window as hidden. Both watches pause while the page is hidden; on iOS a hidden page is suspended anyway.

## Alternatives

- **Retry only in `sw.js`:** does not help when iOS ends the service worker or the page's stream.
- **Restart the stream at byte 0 and skip what the page has:** reads up to 485 MB from the cache again on every retry.
- **Reload the page automatically on a broken download:** loses the bytes in memory and repeats the start.

## Results on the iPhone

- 2026-12-15: the download went through without a reload. The next few reloads (plain address, no `?nosw`) downloaded the whole package again; after that, reloads read it from the device in seconds. The cause is unknown. Suspects: a first start that did not wait long enough for the service worker (5 s) and so downloaded without caching, or parts the cache refused. The version line now shows the facts needed next time (below).
- 2026-12-15, 17:22: a reload on the iPhone says "Loading game data from this device…", the version line "SW v2 · Data 462 MB … ready offline". Reading from the device works there.
- Seen on the way: `?nosw` stayed in the address, so a reload after it would have deleted the cache again. It is now a one-time reset, see [Offline play via a service worker](2026-12-13-offline-via-service-worker.md).

## Version line additions

So that a start that keeps downloading explains itself on the iPhone:

- "No service worker (private tab?): data not kept" or "Not a secure page: data not kept" when there is no service worker.
- "SW failed: …" when registering `sw.js` fails.
- "SW: part N: …" when `sw.js` cannot serve or cache a part (it reports to the page with `postMessage`), and "SW: not every part is in the cache yet" when a complete download could not be marked as cached.
- "Data not cached (storage X of Y MB used)": the storage quota, in case it is too small for the package.

## Next

- iPhone: lock the screen during a download (`?nosw` once starts one), unlock: it should go on by itself. A reload afterwards should say "Loading game data from this device…" and take seconds. If a start hangs, note what the loading screen or the version line says.
