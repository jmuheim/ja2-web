# Working on this repository

This is a fork of [Virtastic/ja2-web](https://github.com/Virtastic/ja2-web) (JA2 Stracciatella as WebAssembly), from its v1.0.4, extended into a version for touch devices with a walkthrough built in: a web app for the iPad and the iPhone that also plays offline, touch controls, an in-game guide with hints for every place, live game data from the engine for players who want to see everything ("god mode"), and our own changes to the engine for all that. Read [decisions/README.md](decisions/README.md) first: it explains what was decided and why. The work began in the release bundle, without the source; decisions from before the fork name the files at their old places ([what went where](decisions/2026-12-14-public-fork-of-ja2-web.md)).

## Conventions

- **Language:** all text in the repository is English (docs, UI strings, comments, file names). Talk to the user in German (Swiss spelling, no ß) unless they write in English. In everything players read, the guide's entries are called "hint", never "tip" (user, 2026-12-30), only a cited source keeps its own word ("GameStar 8/1999 Tipp 7"); the code and the guide's data still say `tip` ([decision](decisions/2026-12-30-hint-not-tip.md)).
- **Decisions:** record every decision in `decisions/` as `YYYY-MM-DD-short-slug.md` and add a row to `decisions/README.md`. When a decision changes, update the old file's status instead of deleting it. A change the player or the developer notices also gets a line in [CHANGES.md](CHANGES.md), which lists all our changes. [README.md](README.md) and the start page (`play/launcher.html`) are for players: short, only what matters most, with pictures from `play/shots/` (in git). [ORIGINAL-README.md](ORIGINAL-README.md) stays as the original's.
- **Knowledge:** project knowledge belongs in this repository, not in Claude's memory.
- **Known bugs:** [decisions/2026-12-31-known-bugs.md](decisions/2026-12-31-known-bugs.md) lists bugs that are found but not fixed, with their causes. Read it before fixing bugs, and keep it up to date (user, 2026-12-31).
- **Git:** work on branch `touch-devices-and-walkthrough`; `main` stays as the original's (see [decisions/2026-12-20-branch-touch-devices-and-walkthrough.md](decisions/2026-12-20-branch-touch-devices-and-walkthrough.md)). Commit only when the user says "commit". Push only as part of a deploy (user, 2026-12-30), and only this branch: `git push origin touch-devices-and-walkthrough`, never with force, never `main`. Never commit game data or savegames.
- **Engine:** its source is `source-ja2/`; files packed into `ja2.data` come from `fsroot/`, a second copy of `source-ja2/assets/`. One change is one commit, with its reasons in the message, apart from changes to the page. `engine/build.sh` builds it into `play/e/<hash>/` (not in git), see [engine/README.md](engine/README.md). `play/server.py` starts the build named in `play/e/default`; `?engine=<hash>` tries another one. Everything of the page is in `play/`: `launcher.html` (the start page at the site's root), `index.html` (HTML, the engine version and the message for missing files only), `page/`, `controls.js`, `guide.js`, `data-worker.js`, `import-worker.js`, `sw.js`, `releases.json`, `server.py` and `manifest.webmanifest`. A new file there also needs a `COPY` in the `Dockerfile`.
- **The page's code:** `index.html` loads `play/page/*.js` as classic scripts, in this order; they share globals. Read only the file of your topic. A new file needs only its tag in `index.html`: `sw.js` reads the list there and starts all files as one version (see [decisions/2026-12-29-page-in-files-by-topic.md](decisions/2026-12-29-page-in-files-by-topic.md) and [decisions/2026-12-29-page-files-as-one-set.md](decisions/2026-12-29-page-files-as-one-set.md)).

  | Topic | File |
  |---|---|
  | Styles | `play/page/style.css` |
  | The look of our controls and screens: metal, pixel icons, their size (`px-key`, `px-frame`, `--px`, `--key`, `--big`) | `play/page/pixels.js` |
  | The letters in pixels: our own fonts, the game's (`px-caps`, `px-plain`, `px-gold`); the start page and the privacy page load it and `pixels.js` too | `play/page/letters.js` |
  | Loading screen, start-up watch | `play/page/boot.js` |
  | Pieces of the engine's frame in canvases of our own: the frame as it is uploaded, touches handed back | `play/page/frame-copy.js` |
  | Screen constants, side panel, panel over the map | `play/page/side-panel.js` |
  | The engine's menus on the battlefield, enlarged to the size of the controls | `play/page/menus.js` |
  | Zoom, canvas layout, screen changes, game state, toast | `play/page/layout.js` |
  | Loading `controls.js`, live reload (`?dev`) | `play/page/hosts.js` |
  | Start resolution, the sizes of the map and the controls and their defaults, audio context | `play/page/resolution.js` |
  | Own data folder (`?src=local`) | `play/page/own-data.js` |
  | Own game from a ZIP: screen, messages, choice on the options screen (unpacking: `play/import-worker.js`) | `play/page/own-zip.js` |
  | Cloud Locker (`?src=cloud`, unused here) | `play/page/cloud.js` |
  | Savegame backup, export, import | `play/page/saves.js` |
  | Options screen (sizes, touch controls), flight recorder, restart and stuck watch, engine log | `play/page/options.js` |
  | What's new, the question before an update (`play/releases.json`) | `play/page/whats-new.js` |
  | The ways out of a sector and the vehicles as icons on the battlefield; the two switches there: exits, aim at both levels | `play/page/exits.js` |
  | Engine memory, `Module`, sync, audio resume, frame pump | `play/page/engine.js` |
  | Data package, version line, service worker registration | `play/page/data-package.js` |

- **Shell commands:** keep them simple, one command per call, no long `&&` chains: they get through the sandbox's review without asking the user (user, 2026-12-19).
- **Tests:** run the regression tests on your own when a change needs them (user, 2026-12-29).
- **On the device:** what only the iPad or the iPhone can show goes on the list [tests/on-the-device.md](tests/on-the-device.md). When the user has tried a line, take it off and update its decision's status.
- **Android emulator:** test on it too (`adb` is installed), but sparingly: only features that work in Chrome and that the user has accepted as good (user, 2026-12-29). The user starts the emulator, it does not run in the sandbox; how: [decisions/2026-12-29-android-emulator-tests.md](decisions/2026-12-29-android-emulator-tests.md).
- **Screenshots:** show every visible change with screenshots. Save them in `screenshots/` (ignored by git) under a descriptive name and link each one in the reply as a clickable Markdown link, e.g. `[side-panel-team.png](screenshots/side-panel-team.png)`.

## Running and testing

- `python3 play/server.py` serves http://localhost:8795. The iPad reaches it through `tailscale serve --bg 8795`. The iPhone has no Tailscale and uses https on port 8796 in the same Wi-Fi, see [decisions/2026-12-15-iphone-over-lan-https.md](decisions/2026-12-15-iphone-over-lan-https.md).
- The public site https://ja2.josh.ch: `deploy/uberspace/deploy.sh publish` builds, uploads and checks it, with the user's own SSH key. Call exactly that, alone and from the repository's root (no `cd`, `&&`, pipe or `allowed_domains`): only then does the user's exception from the sandbox apply. Never make a key for it. Only when the user says "deploy", and push first, so that GitHub has the source of what is online. Every upload is a release: before it, add one to `play/releases.json` (the next number, today's date, what is new and fixed, in short sentences for players), or the script stops; the game shows it and asks before it updates ([decision](decisions/2026-12-30-whats-new-and-ask-before-an-update.md)). A new file of the page also needs its name in that script. See [decisions/2026-12-29-public-website-on-uberspace.md](decisions/2026-12-29-public-website-on-uberspace.md).
- The game data package (`play/ja2-gamedata.js`, `play/ja2-gamedata.data`, ignored by git) is built outside the repository, see [decisions/2026-12-13-game-data-as-hosted-package.md](decisions/2026-12-13-game-data-as-hosted-package.md).
- Controls: open the game with `?dev` and `controls.js` reloads live. Check syntax with `node --check play/controls.js`. Test in desktop Chrome with synthetic touch events; the final test happens on the user's iPad.
- Phone-sized tests: open a page of the same origin (e.g. `privacy.html`), put `index.html` into an iframe of the phone's size (an iPhone in landscape is about 734×393 inside the safe area) and script it through `contentWindow`. The game then sees that window size.
- Headless Chrome for checks and screenshots: `tests/drive.mjs`, see [decisions/2026-12-29-headless-chrome-for-the-tests.md](decisions/2026-12-29-headless-chrome-for-the-tests.md).
- Regression tests: `node tests/run.mjs` (headless Chrome, Node 22.12 or newer, about two minutes; `--only <regex>`, `--engine <hash>`), or by hand `tests/serve.sh` and http://localhost:8797/tests/run.html?auto in a visible tab; `tests/results.py` prints the last result. `python3 -m unittest tests/test_server.py` for the server, `node --test tests/test_sw.mjs` for `play/sw.js`, `node --test tests/test_zip.mjs` for the own game from a ZIP (headless Chrome, half a minute; with `JA2_SITE=1` against the public site behind Apache), `node --test tests/test_update.mjs` for the question before an update, `node --test tests/test_saves.mjs` for the savegames in the browser's storage. Run them after every change to the engine or the web layer, see [tests/README.md](tests/README.md).
- `tests/lazy-read.html` checks whether game data can be read synchronously from storage, see [decisions/2026-12-15-read-archives-on-demand.md](decisions/2026-12-15-read-archives-on-demand.md).
- The sandbox cannot read the user's JA2 install or the prepared Data folder. Give the user the commands to run.
