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
- Rewrite the author and committer email to the user's **GitHub noreply address** (user, 2026-12-20). The personal address would be scraped from the public commits, and it stays in every clone and fork once pushed. The rewrite covers the commits and the `From:` headers of the engine patches. The address is `1814983+jmuheim@users.noreply.github.com` (from the user, 2026-12-20; it is meant to be public).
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
3. Engine (changed 2026-12-20): the prebuilt v1.0.4 engine is gone and our own build is the default ([Own engine as default](2026-12-20-own-engine-as-default.md)). In the fork, engine patches 0001–0009 become ordinary commits on top of `v1.0.4` (`git am`, as `engine/setup-source.sh` does), and `engine/patches/` and the builds in `e/` are not carried over; `engine/build.sh` builds from the fork itself. Check that the build gives `459a8a0c854c` or differs only in embedded paths, then run the regression tests.
4. This folder then becomes plain output (data package, savegame backup, TLS certificate), not a repository.
5. The user pushes once everything checks out.

## Before pushing

- **Author email:** rewritten to the noreply address, see the decision above. Check with `git log --format='%ae %ce' | sort -u` and `grep -r 'the personal address'` that the personal address is gone everywhere.
- **Walkthrough texts:** spot check on 2026-12-20 for verbatim runs of 7 or more words between the sources in `walkthrough/raw/` and our notes, guide and `guide.json`: 78 runs, most of them short facts and name lists. Twelve sentences in the notes were too close to the source (`west.md`, `gamefaqs.md`, `manual.md`) and two tips in the guide (`guide/west.md` Tony, `guide/south.md` tank); all were reworded the same day and `guide.json` rebuilt. 44 runs of 7 to 10 words are left: name lists, game facts, button names and a few short manual phrases. The check only finds exact runs; reworded copies need a read. The sources with their own licences (the translated JAS guide, StrategyWiki) were not saved locally and are not covered.
- **License:** keep `LICENSE` and `NOTICE`. Add a section to the README that this is a fork and how it differs from the original (GPL-3.0 asks for a notice of modifications).
- **GitHub Actions:** the original's workflows run on Virtastic's self-hosted runner, and one deploys to their server. Workflows are disabled in forks by default; keep it that way.
