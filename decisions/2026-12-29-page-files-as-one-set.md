# The page's files start as one set of one version

- **Status:** implemented, tested in desktop and headless Chrome, iPad and iPhone test pending. Since 2026-12-30 a new release waits for the player's yes, and `guide.json` is in the set: [what's new](2026-12-30-whats-new-and-ask-before-an-update.md)
- **Date:** 2026-12-29

## Context

Since [the page is in files by topic](2026-12-29-page-in-files-by-topic.md), a start loads 16 files that share global variables. `sw.js` fetched each one on its own and fell back to the cache file by file. On a bad connection a start could mix two versions, and with a file missing the page started half, with errors only in the console. The iPhone has no console.

## Decision

- **All or nothing.** `index.html`, everything its tags load (`page/`, `guide.js`), `controls.js` and `data-worker.js` are one set. A new set replaces the last one only when every file is there; until then the last complete one starts (user, 2026-12-29).
- **One question per start.** Opening `index.html` asks the server for all files with HEAD requests and downloads only the changed ones. Everything else the page loads comes from the set, without network. Without an answer the start waits once, 10 s as before for a page load; before, the other files waited up to 4 s more. A failed connection or a 502 is noticed at once.
- **A slow server** does not hold up the start: after 10 s the last set starts, the new one goes on loading in the background (at most 60 s) and is there for the next start. The version line then says "newer version loaded, reload to start it".
- **A running page keeps its set**, also when a newer one arrives or the worker restarts. Two tabs can run two versions.
- **The engine belongs to it.** Its files are cached only when the page asks for them. If the connection breaks before that, a start without network falls back to the newest set whose engine is on the device. The loading screen then asks first: "Try again" asks the server once more, "Start the cached version" plays the older one (user, 2026-12-29).
- **The install needs a complete set.** Otherwise it fails, and the worker before it stays with its files.
- **A missing file is named on the loading screen**, and the game does not start: "A part of the game did not load. Missing: page/saves.js - tap to reload." The code is inline in `index.html`, before the first file, so it does not depend on any of them.
- **"Page" in the version line** is the newest date of `index.html` and the files it loads. `controls.js` keeps its own date. When an older version started although the server has a newer one, the line says why.
- **`?live`** on a file asks the server and not the set: for the live reload of `?dev`, and for the tests that load `controls.js` or `guide.js` without the game.

## How the sets are stored

All sets are in one cache entry (`page-sets` in `ja2-shell-v2`), as JSON with the text and headers of each file, about 300 KB per set. Cache Storage writes one entry whole or not at all, but cannot replace several entries together. Kept are the newest set, the one of the running page and the newest one with a cached engine.

The list of files is read from the tags of `index.html`, so a new file in `page/` needs no entry in `sw.js`, and an older worker handles a newer page.

Files are compared by equal `Last-Modified` and, where the server sends them, `Content-Length` and `ETag`. `If-Modified-Since` would miss a file replaced by an older copy.

Until 2026-12-31 a file without a stored length counted as changed. The public site packs its files and says no length, so every start there loaded all 26 files again, about 220 KB. Its ETag, which Apache makes of size and date, now does what the length does with `server.py`. `deploy.sh` copies with the files' own dates (`cp -p`), so that a release loads only what changed; only `index.html` gets a new date each time, because another engine changes neither its size nor its date. Checked in `tests/test_sw.mjs`, and in `tests/test_zip.mjs` with the built site behind Apache.

## Not covered

- `settings.html` stays network first, on its own (`guide.json` too, until 2026-12-30).
- A server whose files change during the few milliseconds of a check can still hand out a mix. The next start corrects it.

## Checks (2026-12-29)

- `tests/test_sw.mjs`: tests with a simulated server, cache and clock. 16 of the 20 for the set fail with the worker of the first step.
- Desktop Chrome, without game data: update from the version before the split (first start under the old worker without errors, second start with HEAD requests only); a server that never answers (10.0 s, then all files within 14 ms); a 502; an update with a missing file, and its completion; missing `page/saves.js`, `page/style.css` and `controls.js` without a worker; `?dev` with a changed `controls.js` and `guide.js`; the question about the cached version with both answers, also at the iPhone's size.
- Regression tests with the engine and the game data (engine `ddc5e424b0e9`): 97 of 98 pass. The one failure is the music slider on the options frame, see [the first step](2026-12-29-page-in-files-by-topic.md).
- After the merge with `a581099` (engine `19ab4a98e8be`), in the headless Chrome: all 115 regression tests pass.
- Starts without network with the game data on the device, in the headless Chrome with a proxy in front of the test server and a restart of the browser before each start. Both with every connection refused and with a 502: main menu after about 2 s, archives read from the device, the quick save from before is there and loads, no errors. With a new version whose engine did not arrive: the question comes, "Try again" without connection asks again, "Start the cached version" starts the engine from before, "Try again" with connection starts the new version, which then also starts without network.
- Not tested: Safari, the iPad and the iPhone.

## Alternatives

- **A cache per version, plus a pointer to the current one:** needs clean-up after broken updates, and the pointer and the files are again several entries.
- **Versions in the file names, or a list with hashes:** needs a build step.
- **Always from the cache, update in the background:** the fastest start, but a change on the Mac would show only at the second start.
