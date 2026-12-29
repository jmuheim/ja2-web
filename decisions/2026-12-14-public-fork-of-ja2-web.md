# Turn the work into a public fork of ja2-web

- **Status:** implemented: converted and published on 2026-12-29 as [jmuheim/ja2-web](https://github.com/jmuheim/ja2-web). This repository is the result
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
- Wait until the current version has proven stable on the iPad (see [Test the current version thoroughly first](2026-12-14-test-current-version-first.md)). The user published it on 2026-12-29.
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
| `README.md` | repository root, merged with the original's `README.md`; since 2026-12-29 three files: `README.md`, `CHANGES.md`, `ORIGINAL-README.md` ([decision](2026-12-29-start-page-and-readme-of-our-own.md)) |
| `.gitignore` | merged into the original's |
| Release bundle only: `Dockerfile`, `docker-compose.yml`, `nginx.conf`, `README.txt`, `50x.html`, `index.html.orig` | not carried over: the original has its own (`tests/` and `CLAUDE.md` mention `50x.html`, use another page there) |

## How it was converted (2026-12-29)

A script, `fork/convert.py` in the old repository, wrote the commits anew, without `git filter-repo` and without a rebase: each of our commits gets the original's files after our engine commits, plus our own files of that commit at their new places. So one commit stays one commit, with its message, dates and parents (the merge too), and nothing can conflict. Our 40 engine commits come first. Commits named in the messages and the decisions got their new names.

- **`README.md` and `.gitignore`:** ours and the original's, one after the other, in every commit.
- **`ja2-mov.mp4`, `privacy.html`, `data-manifests.json`, `og.png`:** the original's, untouched.
- **The engine's version:** `play/index.html` has the original's placeholder `__ENGINE_VERSION__`. The Docker build fills it in, and locally `play/server.py` does, from `play/e/default`, which `engine/build.sh` writes. The hash is over all three engine files in both.
- **1 GB of memory at most:** now in `wasm-build/env.sh`, so the Docker build has it too. `Dockerfile` copies our files as well; that image has not been built (it needs the original's base image from `Dockerfile.builder`).
- **The original's release workflow** (`.github/workflows/release.yml`) does not know our files. It is not used here.

The changes that fit the files to their new places are the commits after the conversion. Until the push, the script could run again for new commits in the old repository. Now that would rewrite published commits.

## Published (2026-12-29)

Checked on GitHub right after the push:

- The repository is public and a fork of `Virtastic/ja2-web`. Its default branch is `touch-devices-and-walkthrough`, pushed up to `dcd28ff`. `main` is the original's, at `f9d4465`.
- GitHub Actions are switched off for the whole repository.
- The fork has no tags. `v1.0.4`, where our commits start, is commit `c86e00a`.
- Issues are on (switched on by the user the same day), as our `README.md` asks to report problems there.

The repository's description on GitHub was replaced on the same day, and the link to the original's website removed; our own goes in once it is online.

Still open, places that present the original's site as ours:

- **`play/index.html`:** `canonical`, `og:url`, `og:image` and the descriptions name ja2.virtastic.app (`play/launcher.html` no longer does, see [our own start page](2026-12-29-start-page-and-readme-of-our-own.md)). On a site of our own, search engines and link previews would lead to the original.
- **`play/privacy.html`** names Virtastic as the contact and describes their service. The start page no longer links to it.
- **`.github/FUNDING.yml`** has Virtastic's donation links.

## Before pushing

All points were met when it was pushed.

- **Author email:** `git log --format='%ae %ce' v1.0.4..` shows only the noreply address, except the author of patch 0001. Checked again after the push: the noreply address is also the only one our commits added to files outside `source-ja2/` and `fsroot/`.
- **Menu icons (decided 2026-12-29):** three stance icons were cut out of the game's movement menu, which is game art. The buttons now have [text labels](2026-12-20-stance-buttons.md), and the files are gone. The rewrite also takes them out of the history: `icons/menu-stand.png`, `menu-crouch.png`, `menu-prone.png` and the data URIs in the older versions of `controls.js`.
- **Walkthrough texts:** spot check on 2026-12-20 for verbatim runs of 7 or more words between the sources in `walkthrough/raw/` and our notes, guide and `guide.json`: 78 runs, most of them short facts and name lists. Twelve sentences in the notes were too close to the source (`west.md`, `gamefaqs.md`, `manual.md`) and two tips in the guide (`guide/west.md` Tony, `guide/south.md` tank); all were reworded the same day and `guide.json` rebuilt. 44 runs of 7 to 10 words are left: name lists, game facts, button names and a few short manual phrases. The check only finds exact runs; reworded copies need a read. The sources with their own licences (the translated JAS guide, StrategyWiki) were not saved locally and are not covered. Checked again on 2026-12-29 with the new how-to and obscure tips: nothing new that is too close, `guide.json` has no run longer than 9 words.
- **License:** keep `LICENSE`, `NOTICE` and `THIRD-PARTY-LICENSES.md`. Our `CHANGES.md` lists all changes (GPL-3.0 asks for a notice of modifications).
- **GitHub Actions:** the original's workflows run on Virtastic's self-hosted runner, one deploys to their server, one runs on every `v*` tag. Workflows are disabled in forks by default; keep it that way.
