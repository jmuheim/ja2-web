# Working on this repository

This is the ja2-web v1.0.4 release (JA2 Stracciatella as WebAssembly) with an added web layer for playing on the iPad. Read [decisions/README.md](decisions/README.md) first: it explains what was decided and why.

## Conventions

- **Language:** all text in the repository is English (docs, UI strings, comments, file names). Talk to the user in German (Swiss spelling, no ß) unless they write in English.
- **Decisions:** record every decision in `decisions/` as `YYYY-MM-DD-short-slug.md` and add a row to `decisions/README.md`. When a decision changes, update the old file's status instead of deleting it.
- **Knowledge:** project knowledge belongs in this repository, not in Claude's memory.
- **Git:** work on branch `ipad`. Commit only when the user says "commit". Never push. Never commit game data or savegames.
- **Engine:** the engine in `e/657728f4e689/` is the unchanged prebuilt build. Changes go into `index.html`, `controls.js`, `data-worker.js`, `sw.js`, `server.py` and `manifest.webmanifest`.
- **Screenshots:** show every visible change with screenshots. Save them in `screenshots/` (ignored by git) under a descriptive name and link each one in the reply as a clickable Markdown link, e.g. `[side-panel-team.png](screenshots/side-panel-team.png)`.

## Running and testing

- `python3 server.py` in this folder serves http://localhost:8795. The iPad reaches it through `tailscale serve --bg 8795`. The iPhone has no Tailscale and uses https on port 8796 in the same Wi-Fi, see [decisions/2026-12-15-iphone-over-lan-https.md](decisions/2026-12-15-iphone-over-lan-https.md).
- The game data package (`ja2-gamedata.js`, `ja2-gamedata.data`) is built outside the repository, see [decisions/2026-12-13-game-data-as-hosted-package.md](decisions/2026-12-13-game-data-as-hosted-package.md).
- Controls: open the game with `?dev` and `controls.js` reloads live. Check syntax with `node --check controls.js`. Test in desktop Chrome with synthetic touch events; the final test happens on the user's iPad.
- Phone-sized tests: open a page of the same origin (e.g. `50x.html`), put `index.html` into an iframe of the phone's size (an iPhone in landscape is about 734×393 inside the safe area) and script it through `contentWindow`. The game then sees that window size.
- `tests/lazy-read.html` checks whether game data can be read synchronously from storage, see [decisions/2026-12-15-read-archives-on-demand.md](decisions/2026-12-15-read-archives-on-demand.md).
- The sandbox cannot read the user's JA2 install or the prepared Data folder. Give the user the commands to run.
