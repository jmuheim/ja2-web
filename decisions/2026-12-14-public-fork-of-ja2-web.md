# Turn the work into a public fork of ja2-web

- **Status:** converted on 2026-12-29: this repository is the result. Publishing waits for the user, who wants the current version proven stable on the iPad first (see [Test the current version thoroughly first](2026-12-14-test-current-version-first.md))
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

## How it was converted (2026-12-29)

A script, `fork/convert.py` in the old repository, wrote the commits anew, without `git filter-repo` and without a rebase: each of our commits gets the original's files after our engine commits, plus our own files of that commit at their new places. So one commit stays one commit, with its message, dates and parents (the merge too), and nothing can conflict. Our 40 engine commits come first. Commits named in the messages and the decisions got their new names.

- **`README.md` and `.gitignore`:** ours and the original's, one after the other, in every commit.
- **`ja2-mov.mp4`, `privacy.html`, `data-manifests.json`, `og.png`:** the original's, untouched.
- **The engine's version:** `play/index.html` has the original's placeholder `__ENGINE_VERSION__`. The Docker build fills it in, and locally `play/server.py` does, from `play/e/default`, which `engine/build.sh` writes. The hash is over all three engine files in both.
- **1 GB of memory at most:** now in `wasm-build/env.sh`, so the Docker build has it too. `Dockerfile` copies our files as well; that image has not been built (it needs the original's base image from `Dockerfile.builder`).
- **The original's release workflow** (`.github/workflows/release.yml`) does not know our files. It is not used here.

The changes that fit the files to their new places are the commits after the conversion. If more commits arrive in the old repository before the move, the script runs again and these commits are cherry-picked onto the new result.

## Before pushing

- **Author email:** `git log --format='%ae %ce' v1.0.4..` shows only the noreply address, except the author of patch 0001; the old address is nowhere in the history.
- **Menu icons (decided 2026-12-29):** three stance icons were cut out of the game's movement menu, which is game art. The buttons now have [text labels](2026-12-20-stance-buttons.md), and the files are gone. The rewrite also takes them out of the history: `icons/menu-stand.png`, `menu-crouch.png`, `menu-prone.png` and the data URIs in the older versions of `controls.js`.
- **Walkthrough texts:** spot check on 2026-12-20 for verbatim runs of 7 or more words between the sources in `walkthrough/raw/` and our notes, guide and `guide.json`: 78 runs, most of them short facts and name lists. Twelve sentences in the notes were too close to the source (`west.md`, `gamefaqs.md`, `manual.md`) and two tips in the guide (`guide/west.md` Tony, `guide/south.md` tank); all were reworded the same day and `guide.json` rebuilt. 44 runs of 7 to 10 words are left: name lists, game facts, button names and a few short manual phrases. The check only finds exact runs; reworded copies need a read. The sources with their own licences (the translated JAS guide, StrategyWiki) were not saved locally and are not covered. Checked again on 2026-12-29 with the new how-to and obscure tips: nothing new that is too close, `guide.json` has no run longer than 9 words.
- **License:** keep `LICENSE`, `NOTICE` and `THIRD-PARTY-LICENSES.md`. Our `README.md` already lists all changes (GPL-3.0 asks for a notice of modifications).
- **GitHub Actions:** the original's workflows run on Virtastic's self-hosted runner, one deploys to their server, one runs on every `v*` tag. Workflows are disabled in forks by default; keep it that way.
