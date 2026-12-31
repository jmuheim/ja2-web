# No tests on GitHub for now; the original's workflows and funding file stay

- **Status:** decided
- **Date:** 2026-12-31
- **Asked by:** the user: should the tests run on GitHub too, so that other people can work on this?

## Context

`.github/` is the original's:

- `workflows/deploy-ovh.yml` and `workflows/release.yml` need Virtastic's own runner. They are turned off in the fork's settings on GitHub and stay in the repository as they are.
- `FUNDING.yml` shows the Sponsor button for Virtastic. That is right: the fork needs no funding, the original project is the one to support (user, 2026-12-31).

The tests run on the Mac ([tests/README.md](../tests/README.md)). Nothing of ours runs on GitHub.

## What could run there, and what could not

Read from the tests, not tried:

- **Without game data:** `test_server.py`, `test_sw.mjs`, a syntax check of the page's files, and the suites for the controls and the guide, which run on stubs without the engine (`node tests/run.mjs --only 'no engine'`, 58 of the 233 tests in the browser). For those two, `tests/browser.mjs` would have to learn Linux first: it looks for a `mac*` build of Chrome and keeps its profiles in a folder of this Mac.
- **Also without game data:** a job that builds the engine when `source-ja2/` changes. It takes long.
- **Not:** `suite-engine.js`, which is most of the tests, `test_update.mjs` and `test_zip.mjs`. They need the game data, which is commercial and may not be on GitHub, and an engine build.
- **No runner of our own on the Mac:** the repository is public, so code from somebody's pull request would run on that Mac.

## Decision

None of it for now (user, 2026-12-31).

## If this comes up again

GitHub is not the first obstacle for somebody else. The test saves in `tests/saves/` are not in git (`*.sav` is ignored, and savegames are [never committed](2026-12-13-git-history-without-game-data.md)), so nobody but the user can run `suite-engine.js`, even with a game of their own. They come from the user's own game and hold no game files. Whether they load with the English edition is not known.
