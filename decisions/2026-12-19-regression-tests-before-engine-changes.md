# Regression tests before changing the engine

- **Status:** implemented
- **Date:** 2026-12-19

## Context

The engine is about to change (see [Build the engine from source](2026-12-19-build-engine-from-source.md)). Everything the web layer does leans on the engine somewhere: the calls out of the wasm, the frame upload the side panel and the guide paint from, the file system, mouse, touch and keys through SDL. Until now all of it was checked by hand in desktop Chrome and on the iPad. After an engine change nobody could say what still works.

## Decision

Automated tests for what exists, first, then the engine changes. The details are in [tests/README.md](../tests/README.md).

- **A test page, not headless Chrome.** `tests/run.html` runs the game in an iframe and drives it from outside, like the phone-sized tests in `CLAUDE.md`. Headless Chrome does not start in Claude's sandbox (it needs `sysctl`); a normal tab, started through the Chrome extension or by hand, does. The page runs on the iPad too.
- **A test instance of the server** on port 8797 (`tests/serve.sh`): another origin, so its own IndexedDB, service worker and localStorage, and its own savegame backup (`tests/out/saves`). The saves of the game on 8795 are never touched. `server.py` got two settings for that: `SAVE_DIR` and `TEST_OUT` (PUT of results and frames, from this machine only).
- **The seams, not every pixel:** boot, screen changes, the pump, the data package and lazy speech archives, savegame export, import and flush, the options screen, loading a save with mouse and taps, the guide's sector, the side panel with a tap in its column reaching the engine, a long press scrolling the battlefield, Quit reloading the page.
- **Reference frames** from the prebuilt engine, copied from the engine's own frame upload (`texSubImage2D`), compared with every new build. Game art, so `tests/out/` is not in git.
- **controls.js and guide.js on stub pages**, without the engine: which events a gesture hands to SDL, how the guide overlay behaves. Exact and fast.
- **`server.py` with unittest**, a copy in a temporary folder.
- **`?engine=<hash>`** in `index.html` starts another build from `e/<hash>/`, so a new engine can be tested, on the Mac or the iPad, before switching.

## Result

49 browser tests and 7 server tests pass with the prebuilt engine and with the engine built from the unchanged source; that build's frames match the prebuilt engine's to 0.014 %.

## Found on the way

- One Escape on the options screen quits the game: the options screen leaves on key-down, the main menu quits on key-up. Not changed; worth knowing for the controls.
- The load screen ignores clicks while it fades in, after it already reported itself.
- `index.html` runs `controls.js` while it is still parsing.

## Alternatives

- **Playwright or Puppeteer:** need headless Chrome and npm, neither works in the sandbox.
- **Only manual tests on the iPad:** stay necessary for touch and memory, but cannot be repeated after every engine build.
