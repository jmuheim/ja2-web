# What could be faster, smaller or tidier: a list from reading everything through

- **Status:** idea, nothing done. What is a bug is in [the known bugs](2026-12-31-known-bugs.md), not here
- **Date:** 2026-12-31
- **Asked for by:** the user: check what we have done so far, and find what can still be made better

Six read-throughs by area on 2026-12-31: the touch controls, the guide, the page while the game runs, loading and the public site, the engine's changes, the tests. Everything is read from the code unless a line says "measured". Nothing here was tried on an iPad or an iPhone, so measure there before a change that is made for speed alone.

## What was found in good order

- The page does nothing while nothing moves: the engine sends the game state only when it changed, and it is parsed once.
- No blur and no filter in the styles, small canvases, no reads of pixels back from the graphics card.
- The four lists of the page's files agree (`index.html`, `sw.js`, `deploy.sh`, `Dockerfile`).
- The public site sends no request to anybody else, and its headers are as the engine needs them. Its files arrive packed (`controls.js`: 29 of 80 KB, measured).
- The import of a ZIP holds about a megabyte at a time, and a tab closed half-way leaves nothing behind.
- No crash and no lost data found in the engine's 49 changes; every call from the page checks what it is given.

## Work at every frame while something moves

The game state changes at every frame while a merc walks or the map scrolls, because it holds the mercs' places on the screen. Each change is one `ja2state` event for eight listeners.

- **One update per frame instead of one per event.** `__ja2Controls.update()` runs all eleven parts each time: about 15 buttons queried, an `FS.stat` for the quick save, places measured. `exits.js` measures about 30 places two or three times. The guide places its list of hints. One `requestAnimationFrame` after the events would do all of it once, and in the right order (see the known bug with the zoom slider).
- **The engine's messages while zoomed in** are hidden and shown again at every update (`lift` in `controls.js`), which lays their text out twice.
- **The item marks** are all made anew at every event (`drawMarks` in `guide.js`), so their pulse probably starts over each time.
- **The flight recorder** does 24 `JSON.stringify` per event, and from about half an hour of play on writes all its 2500 events to the storage every 5 s.
- **The panel's and the menus' copies** are painted at every upload, changed or not. 0.6 ms a frame in desktop Chrome, as [measured before](2026-12-15-side-panel-on-wide-screens.md); Safari not known.
- **`layoutCanvas` runs twice** for every change: the guard `_fitBusy` is over before the observer it guards against calls back.
- **In the engine**, with its next build: `minute` is in the state, so with the time running fast on the map the state goes out up to 60 times a second for nothing anybody shows; the mercs' places could go out only when asked for. Count the events first (`?perf`).

## Starting and loading

- **Brotli for the engine:** 1.24 MB less to download for each engine build (measured: `ja2.wasm` 3.32 to 2.30 MB, `ja2.data` 0.97 to 0.75 MB). Whether Uberspace passes `br` on is not known.
- **The start page's pictures** are up to 1600 pixels wide, and no screen shows more than about 1100: about 1.5 MB could be 0.6 to 0.8 MB (estimated).
- **The first visit loads the page's files twice**, once by the page and once by the service worker, and every start reads 20 files again only to find the newest date for the version line.
- **The metal and the four fonts** are worked out at every start before the first picture: 54 and 13 ms on the Mac (measured in Node), more on a phone.
- **The loading screen stays** as an invisible layer over everything for the whole session, and its two animations can run on under it.
- **The engine's temp folder and `ja2.log`** are inside the folder that goes to IndexedDB at every flush and comes back at every start.
- **`settings.html`** is asked for at every install of the service worker and is not on the public site; three pictures go up that only the README uses.
- **The four mods in `fsroot/mods/`** are 1.4 of the 3.4 MB of `ja2.data`. Whether a player can reach them at all (only `settings.html` offers them) was not looked at.

## Questions for the user rather than faults

- ~~**The game goes on under the open guide:** real time passes while somebody reads, and the device works at full rate behind an opaque page.~~ It waits now (user, 2026-12-31): [decision](2026-12-31-the-game-waits-while-the-guide-is-open.md).
- ~~**Hidden places** (Tixa, Orta) are remembered by the browser, not by the savegame: a new game shows them from the start.~~ The savegame says it now (user, 2026-12-31): [decision](2026-12-31-hidden-places-by-the-savegame.md).
- **47 rows of [the decisions](README.md) wait for a test on the iPad or the iPhone.** One list to tick off on the device would say what is still open: [it is there now](../tests/on-the-device.md).

## The tests

- **Time:** 1.5 s of waiting after each of 21 sessions that `run.mjs` does not need; sessions are queued by their number of tests, not by their time; the longest one (176 s) sets the whole run's time; four copies of `quickLoad` each wait a fixed time.
- **Not tested at all:** that a double tap makes them run and sneaking stops it, the zoom out while somebody speaks, some of what the page does for the savegames' safety (the database opened anew after a failed write, the device's name, "kept twice"), the bar for a stuck game, a window that changes its size after the start.
- **Too kind:** taps are tried up to three times where one should do; `waitFor` turns an error in its condition into "timed out".
- **Housekeeping:** `2026-12-13t21-31-37z-start.sav`, which six sessions load, has no copy in `tests/saves/`; nothing removes old files from `tests/out/results/` (935).
- **Before an upload:** `deploy.sh` runs no test; the three quick ones (server, service worker, syntax) take under 10 s.

## Tidying

- **Docs that no longer fit:** the table of the engine's patches in `CHANGES.md` ends at 0048 of 49; `engine/README.md` names an old default build; `tests/README.md` names two different reference engines and "about two minutes"; `walkthrough/README.md` describes how the guide was once planned; `CLAUDE.md` calls `fsroot/` a second copy of `source-ja2/assets/`, which holds for `externalized/` only, and nothing checks that the two stay equal.
- **Code nobody runs:** `inBattle()` and `scroller.stop()` in `controls.js`, `fitCanvas()` in `layout.js`, the `#fps` counter, `differs:` in the guide; comments that still speak of a pinch zoom and of + and - buttons.
- **The same thing several times in `controls.js`:** four ways to press a key, seven copies of the lines that keep a touch on a button from the battlefield.
- **`?dev` is remembered:** a device on which it was once on fetches `controls.js`, `guide.js` and `guide.json` every 1.5 s for good.
- **On this Mac, not in git:** `screenshots/` 577 MB, eleven engine builds in `play/e/` 190 MB, ten of them old.
