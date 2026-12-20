# Turn the work into a public fork of ja2-web

- **Status:** decided, on hold until the current version has proven stable (see [Test the current version thoroughly first](2026-12-14-test-current-version-first.md))
- **Date:** 2026-12-14

## Context

This repository is the **release bundle** of ja2-web v1.0.4 (built engine plus web pages) with our changes on top. The original repository, [Virtastic/ja2-web](https://github.com/Virtastic/ja2-web) (GPL-3.0), holds the **source** that bundle is built from.

Checked on 2026-12-14:
- At tag `v1.0.4`, `play/index.html` equals our `index.html.orig`, except for the engine hash placeholder `__ENGINE_VERSION__` that the build stamps in.
- `play/server.py` equals the release's `server.py` before our changes.
- `main` is one commit ahead of `v1.0.4`, and it only touches `deploy/ja2.caddy`.

## Decision

- Fork `Virtastic/ja2-web` on GitHub as **`jmuheim/ja2-web`**. A public fork is fine.
- Port our work onto a branch `touch-devices-and-walkthrough` (first called `ipad`, renamed 2026-12-20), started from tag `v1.0.4`. Keep the history by replaying our commits with rewritten paths.
- Wait until the current version has proven stable on the iPad.
- A public site hosts no game data. Players import a ZIP of their own game in the browser, see [Import the player's own game ZIP in the browser](2026-12-16-import-own-game-zip-in-browser.md) (added 2026-12-16).

## Where our files go

| This repository | Fork |
|---|---|
| `index.html`, `server.py` (changed) | `play/index.html`, `play/server.py` |
| `controls.js`, `sw.js`, `manifest.webmanifest` (new) | `play/` |
| `ja2_compress_audio.py` | e.g. `wasm-build/` |
| `decisions/`, `CLAUDE.md` | repository root |
| `.gitignore` additions | merged into the existing `.gitignore` |

Small changes to the original files come with it:
- `Dockerfile`: add the three new files to the runtime `COPY` line.
- `infra/nginx.conf`: make sure `sw.js` and `controls.js` are not cached long.
- Update the file paths in the decisions and in `CLAUDE.md`.

## Steps

1. The user forks on GitHub and clones the fork outside this folder, e.g. to `~/Projects/ja2-web`. Claude's sandbox cannot reach GitHub with `gh`.
2. In a Claude Code session opened in the clone: create the `touch-devices-and-walkthrough` branch from `v1.0.4`, replay the commits with rewritten paths, then apply the changes above.
3. Add a script that assembles the bundle for the Mac from `play/` and the prebuilt v1.0.4 engine. As long as the engine is unchanged, no Docker build is needed. This folder then becomes plain output (data package, savegame backup), not a repository.
4. The user pushes once everything checks out.

## Before pushing

- **Author email:** all commits carry the user's personal email address, which becomes public with the push. Decide whether to rewrite it to the GitHub noreply address first.
- **License:** keep `LICENSE` and `NOTICE`. Add a section to the README that this is a fork and how it differs from the original (GPL-3.0 asks for a notice of modifications).
- **GitHub Actions:** the original's workflows run on Virtastic's self-hosted runner, and one deploys to their server. Workflows are disabled in forks by default; keep it that way.
