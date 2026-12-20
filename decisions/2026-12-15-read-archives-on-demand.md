# Read archives on demand instead of keeping them in memory

- **Status:** implemented for the speech archives, works on the iPad (2026-12-15). Extended to all big archives in [Read all big archives on demand](2026-12-20-read-all-big-archives-on-demand.md).
- **Date:** 2026-12-15

## Context

The whole data package stays in memory (MEMFS) while the game runs (see [iPad memory limit](2026-12-13-ipad-memory-limit.md)). Reading the big archives from storage when the engine needs them would free most of it. This matters on the iPad Air 4 and even more on devices with less memory, for example for the [public fork](2026-12-14-public-fork-of-ja2-web.md).

| Archive | Size |
|---|---|
| `Speech.slf` + `Npc_speech.slf` | 177 MB |
| `Maps.slf` | 79 MB |
| `Tilesets.slf` | 72 MB |
| `Anims.slf` | 59 MB |
| `Loadscreens.slf` | 27 MB |

Speech is the safest start: it is read rarely and in small pieces.

## The problem

The engine reads files synchronously, and its main loop runs on the main thread. Cache Storage only answers asynchronously. Without an engine build, a read has to get the bytes before it returns. Emscripten's `createLazyFile` uses synchronous XHR and refuses to run outside a worker.

## Candidates

[`tests/lazy-read.html`](../tests/lazy-read.html) tried three ways. Each read is compared to an ordinary async read and timed:

- **A: synchronous XHR from the page** to `ja2-gamedata.slice?start=&end=`, which `sw.js` answered with bytes from the cached package parts. Removed after the test, together with that route in `sw.js`.
- **B: a worker reads Cache Storage** asynchronously into a SharedArrayBuffer. The page waits by spinning on `Atomics.load`. The main thread cannot use `Atomics.wait`.
- **C: like B, but the worker reads a copy in OPFS** through a synchronous access handle (`createSyncAccessHandle`). Nothing between the request and the answer waits for another thread.

## Results

Desktop Chrome, package cached:

| | Works | 4 KB | 64 KB | 1 MB |
|---|---|---|---|---|
| A | no: the synchronous XHR bypasses the service worker (404 from the server online, network error offline), an async `fetch` to the same URL is answered by it | | | |
| B | yes, online and offline | 0.3–0.5 ms | 0.4–0.7 ms | 1.1–2.1 ms |
| C | yes, online and offline | 0.03–0.06 ms | 0.03–0.07 ms | 0.3–0.4 ms |

Safari 26.6 on the iPad, LAN address, package cached, online and in airplane mode:

| | Works | 4 KB | 64 KB | 1 MB |
|---|---|---|---|---|
| A | no: 404 from the server online, network error offline | | | |
| B | no: no answer within 8 s | | | |
| C | yes, online and offline | 0.02 ms | 0.04–0.08 ms | 0.4 ms |

- **A** fails in both browsers: a synchronous XHR from the page never reaches the service worker.
- **B** hangs in WebKit, as expected: a worker's cache access goes through the main thread, which is busy spinning. Chrome does not have this dependency.
- **C** works everywhere. Copying 16 MB from the cache into OPFS took 0.6 s on the iPad, so the speech archives (177 MB) take about 7 s once per package version.

## How to test on a device

Open `https://<Mac>/tests/lazy-read.html` in Safari, for example on a weaker device; the home-screen app has no address bar and its own storage. If the package is not cached there, the page offers a button that downloads it into the cache without starting the game. Run the test once online and once in airplane mode, and copy the results with the button. The first line shows the address and the browser, so results from the wrong device or address are easy to spot.

The page caches itself and its worker on the online run. In airplane mode it then loads from the cache.

## Implementation

`Speech.slf` and `Npc_speech.slf` (177 MB) are read on demand. Code: `lazyArchives` in `index.html` and `data-worker.js`.

- **Storage:** OPFS, folder `ja2-lazy/`, one file per archive plus `version`, the version of the package the copies come from (`sw.js`: `Content-Length|Last-Modified`).
- **Three modes per start:**
  - *lazy:* the copies belong to the cached package. The buffer leaves the archives out, and the engine reads them from OPFS.
  - *fill:* first start after a new package, or no copies yet. Everything stays in memory as before. 3 s after the game runs, the archives go to OPFS in 4 MB pieces with a pause between them. The version is written last, so an interrupted copy is never used. The next start is *lazy*.
  - *off:* no OPFS sync access handles, no `crossOriginIsolated`, no cached package, another tab of the game holds the files, or `?nolazy`. Everything stays in memory.
- **Own setup instead of the package loader:** `index.html` takes the file list from `ja2-gamedata.js` but no longer runs it. It creates the MEMFS files itself, as slices of a buffer that leaves out the lazy archives. The package stays one file, and its build does not change.
- **Reading:** each lazy archive is a read-only MEMFS file whose `read` posts the request to `data-worker.js` and spins until the bytes are there, in pieces of up to 1 MB. A failed or timed-out read gives the engine an I/O error instead of stopping the runtime.
- **The download** still passes all bytes. In *lazy* mode the archive bytes are just not kept. In *lazy* mode a package of another version stops the start with an error; a reload then takes the *fill* path.
- **The version line** on the loading screen says which mode is active, for example "Speech read from this device (169 MB less memory)".

## Result in desktop Chrome

- First start: *fill*, both archives copied to OPFS a few seconds after the game ran.
- Second start: *lazy*. The buffer is 307,361,522 bytes instead of 484,664,755. All 177 files match the cached package (start, end and a random range of each).
- Reading all of `Npc_speech.slf` (77 MB) through MEMFS took 24 ms.
- In the game, the A.I.M. video call with Gus Tarballs read his lines from `Speech.slf` (3 reads, 23 KB). The engine log shows no errors besides the known missing intro videos.
- `?nolazy`: the buffer holds the whole package again.

## Next

- Works on the iPad, confirmed by the user on 2026-12-15. Still open: whether loading savegames with other apps open now holds, and the iPhone.
- `Maps`, `Tilesets`, `Anims` and `Loadscreens` (237 MB) the same way: done on 2026-12-20, see [Read all big archives on demand](2026-12-20-read-all-big-archives-on-demand.md).
- Possible later: in *lazy* mode, skip reading the archive bytes from the cache at all, which would shorten the start.

## Alternatives

These need an engine build (see [No engine changes yet](2026-12-13-no-engine-changes-yet.md)):

- **WasmFS with its OPFS backend:** the clean solution, but WasmFS replaces the whole file system layer, including IDBFS for the savegames.
- **JSPI or Asyncify:** the engine could wait for async reads directly.
- **`PROXY_TO_PTHREAD`:** the main loop in a worker could use synchronous XHR and `Atomics.wait`, but it changes how input, audio and canvas work.
