# The page makes the engine's memory, with a 1 GB maximum instead of 4 GB

- **Status:** implemented, tested in desktop Chrome, iPad test pending
- **Date:** 2026-12-20

## Context

On the iPad, after other apps had run (Documents playing a video, Ultimate Guitar), a reload hung at "Waiting for: engine", with "RangeError: Out of memory". The server log showed the page loading and then asking for nothing more: the engine's `ja2.js` threw before the engine was there.

The engine is built with 512 MB of WebAssembly memory that may grow to 4 GB (`maximum: 65536` pages), shared between its threads. Shared memory cannot be moved when it grows, so WebKit reserves the whole maximum up front. On a reload the old page's reservation is not always given back yet, and a second one of 4 GB does not fit.

## Decision

- `index.html` makes the memory itself and hands it to the engine as `Module.wasmMemory`, which the engine's loader takes instead of making its own (`withEngineMemory`). No new engine build.
- 512 MB to start, as before, with a maximum of 1 GB. In the whole regression suite (savegames, sector changes, the strategic map, the laptop) the engine never grew beyond its 512 MB, so 1 GB leaves twice what it needs.
- If that fails with a `RangeError`, it tries a maximum of 768 MB, then 512 MB (no growth), and if none fits it waits and tries again five times (0.5 to 2.5 s apart, 7.5 s in all), in case the old page lets go late. After that the loading screen says "Not enough memory for the game · Close other apps and tabs, then reload" instead of hanging.
- Any other error (no shared memory in the browser) leaves it to the engine's loader, as before.

## Risks

- A game that needs more than the maximum it got: `malloc` then fails in the engine. Not seen in any test; the console says which maximum was taken when it was not the first.

## Test

- Desktop Chrome: the engine runs on the page's memory (`Module.wasmMemory === wasmMemory`) and reaches the main menu; regression tests pass.
- The fallbacks with a stand-in for `WebAssembly.Memory` that fails as the iPad does: 1 GB when it fits, 768 MB when only that fits, a start after two waits when the old memory goes late, the message after 7.5 s when nothing fits.

## On the iPad (2026-12-20)

- After a reload the console said "[boot] engine memory: maximum 768 MB after 1 rounds · RangeError: Out of memory": 1 GB no longer fitted, 768 MB did, and the engine started instead of hanging.
- In the same start, the service worker could not read a 32 MB part of the cached data package ("Out of memory"). So after a reload in the same tab, memory is short for the whole process: probably the old page's memory is not given back yet, and the service worker runs in the page's process. Fixed for the service worker by streaming the parts ([offline via service worker](2026-12-13-offline-via-service-worker.md)). Whether a new tab starts with room to spare is still to be tested.

## Next

- On the iPad: reload after other apps have run, several times; compare with closing the tab and opening a new one.
- ~~When the engine is built again, `-sMAXIMUM_MEMORY=1GB` in `engine/build.sh` makes the same limit the engine's own.~~ Done on 2026-12-20: `engine/build.sh` sets 1 GB (and configures the build again when the link flags change); build `0e09913446df` declares 1 GB at most.
