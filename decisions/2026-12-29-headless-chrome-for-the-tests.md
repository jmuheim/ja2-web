# A headless Chrome instead of the Claude extension

- **Status:** implemented for scripts (`tests/browser.mjs`, `tests/drive.mjs`) and for the regression tests (`tests/run.mjs`)
- **Date:** 2026-12-29
- **Asked for by:** the user ("a headless browser instead of MCP and the Claude extension", Chrome, not Firefox)

## Decision

Puppeteer with its `chrome-headless-shell`, in `tests/` (`tests/node_modules/` and `tests/.browsers/` are not in git). Set up once with Node 22.12 or newer:

```sh
cd tests && npm install
PUPPETEER_CACHE_DIR=.browsers npx puppeteer browsers install chrome-headless-shell
```

- `browser.mjs` starts it, `drive.mjs` drives the game: boot, load any savegame file, real touch events, the engine's game state, screenshots into `screenshots/`.
- Every run has its own profile, so several can run at the same time and none sees the user's saves. The backup to the server is off unless asked for.
- `run.mjs` runs the regression tests, starts the test server itself when none answers, and prints the failures. `--only <regex>` and `--engine <hash>` as in the page.
- The scripts need a test server: `tests/serve.sh`, another port with `PORT=8798`, then `JA2_TEST_ORIGIN=http://localhost:8798`.

## Flags

- `--single-process --no-zygote --in-process-gpu`: Claude's sandbox forbids the Mach ports Chrome's processes talk through. That was why [the regression tests](2026-12-19-regression-tests-before-engine-changes.md) had no headless browser. Outside the sandbox `JA2_CHROME_MULTI=1` starts it normally.
- `--use-angle=swiftshader --enable-unsafe-swiftshader`: WebGL without a graphics card.
- `--enable-features=SharedArrayBuffer`, `--autoplay-policy=no-user-gesture-required`, `--mute-audio`, no throttling in the background.

## Limits

It is Chrome, not Safari: memory limits, sound and app switches of the iPad need the iPad.

## Next

Collect more savegames for known situations. So far: a fence with wire cutters, a battle in our turn, an unlocked door, mercs beside a vehicle. A wounded merc and a medic, a roof, the shop and a conversation: [done the same day](2026-12-29-savegames-from-test-keys.md).
