# The page's scripts and styles in files by topic, not in index.html

- **Status:** implemented, regression tests done, iPad test pending
- **Date:** 2026-12-29

## Request

The user (2026-12-29): Claude's context fills up quickly. Can the big files be made smaller, in particular `index.html`, by moving its JavaScript out?

## Context

`index.html` had grown from 87 KB (the release) to 186 KB: 161 KB of JavaScript in two inline scripts, 14 KB of CSS and 11 KB of HTML. Claude had to page through one big file for every change to the page. The total does not shrink by splitting; what a single task has to read does.

## Decision

- The code moved unchanged into `page/`, one file per topic. `index.html` (11 KB) keeps the HTML, the small title script and the engine version.

| File | Topic |
|---|---|
| `page/style.css` | all styles |
| `page/boot.js` | loading screen status and progress, the start-up watch |
| `page/side-panel.js` | screen constants, the side panel and the panel over the map |
| `page/layout.js` | zoom, `layoutCanvas()`, screen changes, game state, selection, toast |
| `page/hosts.js` | loads `controls.js`; live reload of the controls and the guide with `?dev` |
| `page/resolution.js` | start resolution, the audio context made before the engine |
| `page/own-data.js` | `?src=local`: the player's own folder and its savegames |
| `page/cloud.js` | `?src=cloud`: the release's Cloud Locker (MD5, upload wizard, savegames) |
| `page/saves.js` | savegame backup on the Mac, export and import |
| `page/options.js` | options screen: scale setting, engine log; the flight recorder |
| `page/engine.js` | engine memory, `Module`, end of the game, savegame sync, audio resume, frame pump |
| `page/data-package.js` | data package, archives on demand, version line, service worker registration |

- **Classic scripts, in the old order, without `defer`, `async` or modules.** The parts share global variables (`Module`, `boot`, `flight`, `layoutCanvas()`), and `ja2.js`, `guide.js` and `controls.js` use some of them. No build step.
- **`__ENGINE_VER` stays in `index.html`**, in a small inline script before `page/engine.js`: `tests/run.html` reads the default engine from there, and `engine/README.md` and `engine/build.sh` point to it.
- **The files are cached for offline play** by `sw.js`, as one set of one version, see [The page's files start as one set of one version](2026-12-29-page-files-as-one-set.md).
- **`controls.js` and `guide.js` stay whole.** Each is one closure that `?dev` swaps while the game runs.
- **`page/cloud.js` stays**, although our setup does not use it: `server.py` only forwards `/api/` when `CLOUD_API` is set. It keeps later releases of ja2-web easier to take over.

Function hoisting does not cross files: code that runs while a file loads can only use what the files before it define. References to later files are fine inside functions that run later, e.g. `saveTransfer` and `scaleSetting` in `__ja2SetScreen()`.

## Changes made to `index.html` meanwhile

Another session changed `index.html` on the main branch while this was a worktree branch (`a581099`: savegames per device, restart and stuck watch, touch setting). A script split that version at the same places, proved that the parts put together give it back byte for byte, and merged each part into its file in `page/`. The restart and the stuck watch stand where they stood, between the flight recorder and the engine log, so they are in `page/options.js`.

Decisions from before the split name `index.html` for code that is in `page/` now.

## Checks

A script cut the file by line ranges. Put back together, the files are byte for byte the `index.html` of commit `71e022b`.

In desktop Chrome, without the game data (2026-12-29):

- Old and new page side by side: the same global names once the engine has loaded, the same CSS rules, no errors.
- The two test sessions without the engine pass (37 tests), and the server tests.
- Update from the old version with the old service worker: no errors, all files of `page/` in the cache afterwards. The start with the server stopped works.
- `?dev` still swaps in a changed `controls.js`.
- With one file of `page/` missing in the cache, the page started all the same, with errors only in the console (`mirrorSavesToMac is not defined`). Solved by the second step.

With the game data, in desktop Chrome (2026-12-29, engine `ddc5e424b0e9`, port 8811):

- Full run: 79 of 98 tests passed. 18 of the 19 failures came from the tab being hidden for part of the run (Chrome then draws 0 frames and runs timers once per second). Run again with the tab visible, their sessions pass: phone 13 of 13, tablets and gestures 44 of 44.
- The remaining failure is the frame of the options screen (0.256 % differ): only the music slider. A new port has no saved settings, so the [music starts at 0](2026-12-20-music-volume-starts-at-zero.md); the reference engine `0e09913446df` is older than that decision.
- The old version was not run again for comparison. One of its runs of the same morning on port 8797 has the same failures in the phone session (probably a hidden tab, too); run alone, that session passed.

After the merge with `a581099`, in the headless Chrome (`tests/run.mjs`, engine `19ab4a98e8be`): all 115 tests pass. The options frame no longer compares the music slider.

## Alternatives

- **ES modules:** no shared globals, always deferred, and every shared name would need an export. A rewrite, not a move.
- **Shorten the comments** (about a quarter of the old file): they hold the reasons, and cost little once a task reads only one topic.
- **Delete the Cloud Locker:** saves 28 KB, but makes merging releases harder. As its own file it is never read by accident.

## Second step

`sw.js` fetched each file on its own, the version line showed the date of `index.html` only, and a file that did not load was not reported. The second step solves this: [The page's files start as one set of one version](2026-12-29-page-files-as-one-set.md). Both go to the iPad together.
