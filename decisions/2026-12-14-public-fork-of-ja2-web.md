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
- Keep **all commits** (user, 2026-12-20): one commit stays one commit, with its reasons in the message.
- Rewrite the author and committer email to the user's **GitHub noreply address** (user, 2026-12-20). The personal address would be scraped from the public commits, and it stays in every clone and fork once pushed. The rewrite covers our web commits and our engine commits. Patch 0001 is a backport and keeps its author from Stracciatella. The address is `1814983+jmuheim@users.noreply.github.com` (from the user, 2026-12-20; it is meant to be public).
- Wait until the current version has proven stable on the iPad.
- A public site hosts no game data. Players import a ZIP of their own game in the browser, see [Import the player's own game ZIP in the browser](2026-12-16-import-own-game-zip-in-browser.md) (added 2026-12-16).

## Where our files go

Checked on 2026-12-29 against the full checkout of the original in `/private/tmp/claude-501/ja2-engine/src`: apart from the engine hash and the old `?import` workaround, the web files of our import commit equal the original's `play/` at `v1.0.4`.

| This repository | Fork |
|---|---|
| `index.html`, `page/`, `controls.js`, `guide.js`, `guide.json`, `data-worker.js`, `sw.js`, `server.py`, `manifest.webmanifest`, `icons/`, `launcher.html`, `settings.html` | `play/` |
| `engine/patches/` | gone: 40 ordinary commits on `source-ja2/` and `fsroot/` |
| `engine/` scripts | `engine/`, building from the fork itself |
| `e/` (17 builds) | not in git, neither now nor in the history |
| `ja2_compress_audio.py` | `wasm-build/` |
| `decisions/`, `tests/`, `walkthrough/`, `CLAUDE.md` | repository root |
| `README.md` | repository root, merged with the original's `README.md` |
| `.gitignore` | merged into the original's |
| Release bundle only: `Dockerfile`, `docker-compose.yml`, `nginx.conf`, `README.txt`, `50x.html`, `index.html.orig` | not carried over: the original has its own (`tests/` and `CLAUDE.md` mention `50x.html`, use another page there) |

## Steps (updated 2026-12-29)

Claude prepares the fork locally from that checkout, so the user needs no clone first. The conversion is a script: it can run again when more commits arrive here.

1. Claude: clone the checkout to `/private/tmp/claude-501/ja2-fork`, branch `touch-devices-and-walkthrough` from `engine-patches` (`v1.0.4` plus our 40 engine commits).
2. Claude: rewrite a copy of this repository with `git filter-repo` (paths as above, email through a mailmap, no `e/` and `engine/patches/`), then replay the 82 commits on the engine commits with `git rebase --rebase-merges`; there is one merge commit (`d1ea280`). A replay, not a graft: our commits do not contain the original's source, so a graft would look as if we had deleted it.
3. Claude: one or more commits that fit our files to the fork:
   - `Dockerfile`: copy `page/`, `icons/` and the new files in `play/`. `infra/nginx.conf` needs no change, it already sends `no-cache` for everything but the engine.
   - `index.html`: back to the placeholder `__ENGINE_VERSION__`, which `wasm-build/version-engine.sh` fills in.
   - The 1 GB memory maximum moves from `engine/build.sh` to `wasm-build/env.sh`, so the Docker build has it too.
   - Paths in `engine/build.sh`, `tests/`, `walkthrough/build-guide.py`, `CLAUDE.md`, `README.md` and the decisions.
4. Claude: build the engine from the fork and compare it with `7e8f2dd4684a`, run all tests, check the points below.
5. User: the fork exists since 2026-12-21 and is still untouched (only `main`, same commit as the original); switch Actions off in its settings, move the prepared folder out of `/private/tmp` (macOS empties it), push.
6. User: move the ignored files the work needs into the new folder: data package, savegame backup, TLS certificate, `engine/toolchain/`, `walkthrough/raw/`.

## Before pushing

- **Author email:** `git log --format='%ae %ce' v1.0.4..` shows only the noreply address, except the author of patch 0001; `git log -S'the personal address' v1.0.4..` finds nothing.
- **Menu icons (decided 2026-12-29):** three stance icons were cut out of the game's movement menu, which is game art. The buttons now have [text labels](2026-12-20-stance-buttons.md), and the files are gone. The rewrite also takes them out of the history: `icons/menu-stand.png`, `menu-crouch.png`, `menu-prone.png` and the data URIs in the older versions of `controls.js`.
- **Walkthrough texts:** spot check on 2026-12-20 for verbatim runs of 7 or more words between the sources in `walkthrough/raw/` and our notes, guide and `guide.json`: 78 runs, most of them short facts and name lists. Twelve sentences in the notes were too close to the source (`west.md`, `gamefaqs.md`, `manual.md`) and two tips in the guide (`guide/west.md` Tony, `guide/south.md` tank); all were reworded the same day and `guide.json` rebuilt. 44 runs of 7 to 10 words are left: name lists, game facts, button names and a few short manual phrases. The check only finds exact runs; reworded copies need a read. The sources with their own licences (the translated JAS guide, StrategyWiki) were not saved locally and are not covered. Checked again on 2026-12-29 with the new how-to and obscure tips: nothing new that is too close, `guide.json` has no run longer than 9 words.
- **License:** keep `LICENSE`, `NOTICE` and `THIRD-PARTY-LICENSES.md`. Our `README.md` already lists all changes (GPL-3.0 asks for a notice of modifications).
- **GitHub Actions:** the original's workflows run on Virtastic's self-hosted runner, one deploys to their server, one runs on every `v*` tag. Workflows are disabled in forks by default; keep it that way.
