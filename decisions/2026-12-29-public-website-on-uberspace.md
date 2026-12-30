# The public website: ja2.josh.ch on Uberspace

- **Date:** 2026-12-29
- **Status:** online since 2026-12-29; `deploy.sh check` finds everything in order, and the user reports that it works. Claude uploads it when the user says "deploy" (first time 2026-12-29, engine 963a8a7fec18)

## Context

The user wants to publish this version as https://ja2.josh.ch. josh.ch is at Uberspace (version 7: Apache behind nginx). Players bring their own game as a ZIP ([decision](2026-12-16-import-own-game-zip-in-browser.md)), so the site needs no game data and no program on the server, only files and a few headers.

## Decision

- **`deploy/uberspace/deploy.sh <user>@<host>.uberspace.de`** builds the site into `deploy/uberspace/site/` (not in git), uploads it with rsync to `/var/www/virtual/<user>/ja2.josh.ch/`, and then asks the site for what the game needs. `build` and `check` do only that part.
- **Only named files are published.** `play/` also holds the data package, the savegame backup and a TLS key, so it is never copied as a whole. The script also refuses files over 20 MB and names like `*gamedata*`, `*.slf`, `*.sav` and `*.pem`. Left out as unused: `settings.html`, the video, `og.png`, the test pages.
- **The engine's source comes first.** GPL-3.0 asks for the source of a published engine, so an upload stops when `source-ja2/`, `fsroot/`, `engine/` or `wasm-build/` differ from the branch on GitHub.
- **`.htaccess`** (`deploy/uberspace/htaccess`, and `htaccess-engine` for `e/`) has the rules of `server.py` and `infra/nginx.conf`: cross-origin isolation on every answer, pages never kept, the engine kept for good and sent packed (3 instead of 10 MB), `/` is the start page, no folder listings.
- **An upload never deletes an engine.** A page that is open, or kept offline, may still need the build before. Old folders in `e/` can be deleted by hand later (14 MB each).
- **No savegame backup.** `index.html` says with `<meta name="ja2-saves-backup">` that the server keeps a copy of the savegames; the script takes the line out. The page then asks for nothing at `/ja2-saves/` and says nothing about "the Mac". Savegames stay on the device; Export in the main menu makes a copy.
- **Texts** that said "the Mac" where any server is meant now say "the server".
- **`privacy.html`** is our own. The original's described Virtastic's service. It names the maintainer by the GitHub project, not by name.
- **`canonical`, `og:url`, `og:image`** in `launcher.html` and `index.html` point to ja2.josh.ch. The preview picture is `play/shots/og.jpg` (1200×630, a part of `battle.jpg`).

## Uploads by Claude (2026-12-29)

The user asked for this, without a new key and as in another project of theirs: the user's own SSH key signs in, and the script runs outside of Claude Code's sandbox, which hides `~/.ssh`.

- **The exception** is one line that the user adds to `~/.claude/settings.json`, as narrow as it can be:

  ```json
  { "sandbox": { "excludedCommands": ["deploy/uberspace/deploy.sh publish"] } }
  ```

- **How Claude calls it:** exactly `deploy/uberspace/deploy.sh publish`, from the repository's root and alone in its call: no `cd`, `&&`, `;` or pipe, no `allowed_domains`. Otherwise it runs in the sandbox, says so, and has built and uploaded nothing. That never means that a key is missing.
- **`publish`** takes the address from `deploy/uberspace/target` (not in git, as the repository is public) and asks no questions (`BatchMode`): a key with a passphrase has to be in the user's ssh-agent.
- **What this opens:** the script runs with all the user's rights, and Claude can edit it. So a change to it is shown to the user before the next upload.
- **Only when the user says "deploy".**
- **A deploy also pushes** (user, 2026-12-30; before, only the user pushed). The push comes first: the engine's source has to be on GitHub before the engine is online, and the commits of the page are then there too. Only the branch `touch-devices-and-walkthrough`, never with force, never `main`. Before it, `git log --format='%h %ae %ce' origin/touch-devices-and-walkthrough..HEAD` shows whether every commit has the noreply address, since a pushed address cannot be taken back. "Commit" alone does not push.
- **Every upload is a release** with an entry in `play/releases.json`, since the game shows it and asks before it updates; the script stops without one ([decision](2026-12-30-whats-new-and-ask-before-an-update.md)).
- **Not chosen:** a deploy key in the project folder (it would lie there for good), an ssh-agent of its own in a folder the sandbox allows (one more thing to start each time), and excepting `ssh` as a whole (every server, every command).

## Consequences

- ja2.josh.ch is another origin than the Mac's address: an iPad that played there starts empty here. The ZIP has to be chosen again, and savegames move with Export and Import.
- Uberspace sets some headers itself (HSTS, `X-Frame-Options` and others). They do not get in the way.
- The game on the Mac (`play/server.py`) works as before, with its data package and savegame backup.

## Alternatives

- **GitHub Pages:** cannot set headers, so no cross-origin isolation without a workaround in the service worker.
- **`uberspace web header set`** instead of `.htaccess`: the rules would be on the server only, not in the repository, and could not be tested here.
- **The Docker image** (`Dockerfile`): Uberspace 7 runs no containers.

## Tests

`JA2_SITE=1 node --test tests/test_zip.mjs` builds the site, serves it with the Apache of macOS and the same `.htaccess`, runs `deploy.sh check`, and plays through import, start and a start without network.

## Open

- `.github/FUNDING.yml` still names Virtastic.
