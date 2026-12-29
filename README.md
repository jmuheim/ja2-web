# ja2-web for touch devices, with a walkthrough built in

This is a fork of [Virtastic/ja2-web](https://github.com/Virtastic/ja2-web), from its v1.0.4 (JA2 Stracciatella as WebAssembly), extended into a web app for the iPad and the iPhone. It plays offline as a web app, has more sophisticated touch controls and an optional in-game guide with tips for every place: quests, secret places, etc.

The first part of this file lists what we changed and added; [the original's README](#ja2-web) follows below it. The reasons, the alternatives and the details are in [decisions/](decisions/README.md), one file per decision. Branch `main` stays as the original's. This fork is not affiliated with Virtastic: please report problems with it [here](https://github.com/jmuheim/ja2-web), not there.

## Running it

- `engine/build.sh` builds the engine, after a one-time setup ([engine/README.md](engine/README.md)). No built engine is in git.
- `python3 play/server.py` serves http://localhost:8795 (see [CLAUDE.md](CLAUDE.md) for the iPad over Tailscale and the iPhone over HTTPS on the local network).
- The game data (`ja2-gamedata.js`, `ja2-gamedata.data`, in `play/`) is built from your own JA2 Gold, see [the data package](decisions/2026-12-13-game-data-as-hosted-package.md). No game data is in git.

## Platform and hosting

- **Web app for the iPad**, added to the home screen, built on the release ([decision](decisions/2026-12-13-web-app-on-ipad.md)).
- **Served from the Mac**: to the iPad through Tailscale ([decision](decisions/2026-12-13-host-from-mac-via-tailscale.md)), to the iPhone over HTTPS on the local network, port 8796 ([decision](decisions/2026-12-15-iphone-over-lan-https.md)).
- **Our own engine**, built from the source in this repository with our changes ([decision](decisions/2026-12-19-build-engine-from-source.md), [engine/README.md](engine/README.md)).
- **A JA2 icon** for the browser tab and the home screen ([decision](decisions/2026-12-14-ja2-icon.md)).
- **The page in files by topic**: the scripts and styles of `index.html` are in [play/page/](play/page/) ([decision](decisions/2026-12-29-page-in-files-by-topic.md)).
- **English UI strings** throughout; the video `ja2-mov.mp4` is the original's and not used here ([decision](decisions/2026-12-14-remove-unused-video.md)).

## Game data, offline play and memory

- **The game data as a prebuilt package**, so the player does not pick a folder ([decision](decisions/2026-12-13-game-data-as-hosted-package.md)).
- **German edition**: GOG data with the Compiware German patch; the package decides the language ([decision](decisions/2026-12-20-german-edition.md)).
- **Smaller audio**: speech and music as MP3; sounds and ambient stay WAV so loops play without gaps ([decision](decisions/2026-12-14-audio-as-mp3.md)).
- **No intro videos** ([decision](decisions/2026-12-13-drop-intro-videos.md)).
- **Offline play** through a service worker ([decision](decisions/2026-12-13-offline-via-service-worker.md)); since 2026-12-22 also when the Mac is awake but `server.py` is not running. An update starts only when all its files are there, and a missing file is named on the loading screen ([decision](decisions/2026-12-29-page-files-as-one-set.md)).
- **Download that survives**: the package loads in parts, a broken download resumes, the start is watched and retried ([decision](decisions/2026-12-15-resume-download-and-watch-start.md)); the package goes into one buffer instead of many copies ([decision](decisions/2026-12-15-load-data-package-into-one-buffer.md)).
- **Less memory on the iPad**: the big archives are read on demand from storage instead of kept in memory, 395 MB less ([speech](decisions/2026-12-15-read-archives-on-demand.md), [all big archives](decisions/2026-12-20-read-all-big-archives-on-demand.md)); the page makes the engine's memory, with a 1 GB maximum instead of 4 GB ([decision](decisions/2026-12-20-engine-memory-maximum.md)).
- **Version and status line** on the loading screen, with the dates of the page's files and of controls.js ([decision](decisions/2026-12-13-loading-screen-version-line.md)).

## Savegames

- **Backup to the Mac** after every save ([decision](decisions/2026-12-13-savegame-backup-to-mac.md)).
- **Export and import** on the main menu ([decision](decisions/2026-12-13-savegame-export-import.md)).
- **Quick save and quick load buttons** in the button bar on the tactical screen, at the top right on the strategic map; Load asks once before it throws the game away ([decision](decisions/2026-12-20-quick-save-buttons.md)).
- **Restart** beside "Load?": loads the app again and then the quick save, in seconds and without another tap. A bar offers the same when the game seems to be stuck ([decision](decisions/2026-12-29-clock-cursor-freeze.md)).
- **Several devices**: each has its own quick save and autosaves on the Mac, and the others' quick saves are in the load screen, e.g. "QuickSave (iPad)". A save changed on two devices is kept twice ([decision](decisions/2026-12-29-savegames-on-several-devices.md)).
- **The savegame database is reopened** when a write fails, which iOS causes after an app switch ([decision](decisions/2026-12-20-reopen-savegame-database.md)).
- **Incomplete savegames** are refused with a message instead of stopping the game, and an upload that breaks off no longer replaces a good backup ([decision](decisions/2026-12-29-incomplete-savegames.md)).

## Display and sound

- **Bigger game**: `?scale`, and a scale setting on the options screen ([parameter](decisions/2026-12-13-scale-parameter.md), [setting](decisions/2026-12-14-scale-setting-on-options-screen.md)).
- **The bottom panel over the map**, so the battlefield fills the window ([decision](decisions/2026-12-20-panel-over-the-map.md)). It is in the bottom right corner with the buttons above it; an arrow moves both to the top right, flush with the edge, and back ([decision](decisions/2026-12-29-dock-right-messages-lifted.md)).
- **The selected merc's inventory** comes up by itself. With several mercs selected, their portraits are above the buttons, the leader's in gold; a tap on one gives that merc the lead and keeps the group ([decision](decisions/2026-12-29-dock-right-messages-lifted.md)).
- **The engine's messages** ("hears a noise from the northwest") stay readable: above the panel and the buttons, and also while zoomed in ([decision](decisions/2026-12-29-dock-right-messages-lifted.md)).
- **A margin beside the strategic map** for the page's buttons, so they no longer cover its frame ([decision](decisions/2026-12-29-dock-right-messages-lifted.md)).
- **Side panel on wide screens** (the iPhone): the merc panel beside the battlefield ([decision](decisions/2026-12-15-side-panel-on-wide-screens.md)). Each piece is cut between the panel's frames, and the team panel is recognised by the game state, so it is never cut like the inventory.
- **Zoom slider** at the battlefield's right edge, right above the buttons and portraits ([placement](decisions/2026-12-29-controls-beside-the-panel.md)), stepless and animated, instead of a pinch ([decision](decisions/2026-12-20-zoom-buttons.md)). During a conversation, and outside combat while someone speaks with subtitles on, the view zooms out so the speech is visible; not for the short calls in combat.
- **The canvas's clip box** takes the window's size, so the picture fits after an app switch ([decision](decisions/2026-12-20-clip-box-from-window-size.md)).
- **A Play button after loading** (iOS needs a touch before sound), and a closing screen instead of a restart when the game quits ([decision](decisions/2026-12-20-play-button-and-no-restart-on-quit.md)).
- **Sound comes back** after an app switch, also on a touch ([decision](decisions/2026-12-20-resume-audio-after-app-switch.md)), and plays when the iPhone is set to silent ([decision](decisions/2026-12-15-sound-in-silent-mode.md)).
- **The music volume starts at 0** in a new installation (engine patch 0014, [decision](decisions/2026-12-20-music-volume-starts-at-zero.md)).
- **The volume sliders** stay where the finger lets them go (engine patch 0028, [decision](decisions/2026-12-29-sliders-and-escape-fixes.md)).

## Touch controls

All in [controls.js](play/controls.js), on top of Stracciatella's touch mode, through synthetic mouse and keyboard events ([decision](decisions/2026-12-13-touch-input-through-synthetic-mouse.md), [live reload](decisions/2026-12-13-controls-js-live-reload.md)).

| Gesture | Does |
|---|---|
| Tap | selects a merc, anywhere on the figure ([decision](decisions/2026-12-29-finger-finds-the-figure.md)), or shows the target of a move or an action |
| Second tap on the same tile | does it: walk there, open the door, get into the vehicle, talk, cut the fence with wire cutters in action mode, also right after the first tap ([decision](decisions/2026-12-20-no-touch-menu.md), [action targets](decisions/2026-12-13-double-tap-runs.md)) |
| Double tap | the mercs run there, in real time and in turn-based combat; crouched and prone mercs keep their stance ([decision](decisions/2026-12-13-double-tap-runs.md)) |
| Tap on an enemy | the crosshair with a small menu: Do (shoot), Aim, Mode |
| Long press (0.2 s) | on the selected merc: the movement menu, or he bandages himself when he bleeds and holds a first aid kit; on another merc of ours: bandage him with a first aid kit in hand, else his assignment menu; with a tool in hand on a spot that fits it: use it at once (wire cutters on a fence, tool kit or gas can on a vehicle; not weapons); on a door, container, switch or items: use the hand, so it opens and closes doors; on a vehicle: all selected mercs get in ([decision](decisions/2026-12-20-long-press-on-the-battlefield.md)) |
| Drag | draws the selection rubber band, from where the finger landed ([decision](decisions/2026-12-13-drag-draws-rubber-band.md)) |
| Two fingers drag | scrolls the map |
| Two-finger tap | the next tap is a right click, held as long as the finger rests; then taps are left clicks again ([decision](decisions/2026-12-29-right-click-and-original-controls.md)) |

- **When the game stutters**, taps, long presses, right clicks and rubber bands still do what was meant ([decision](decisions/2026-12-29-touches-wait-for-engine-frames.md)).
- **A button bar** at the panel, in groups that wrap instead of covering each other: Save and Load, the engine's keys (below), the stances, Left/Right and Esc ([decision](decisions/2026-12-29-dock-right-messages-lifted.md)). The buttons touch, and where they fit they are one row, as wide as the panel ([decision](decisions/2026-12-29-buttons-without-gaps.md)).
- **Buttons for the engine's keys**: Level (roof or ground), Next (merc), Burst, Enemy (look at the next one), Done (end the turn), and Solo, which keeps only the active merc selected ([decision](decisions/2026-12-29-dock-right-messages-lifted.md)).
- **Left/Right and Esc buttons**: which mouse button the next tap is, and Escape. On the options screen, "Touch: Original" switches to Stracciatella's own touch controls ([decision](decisions/2026-12-29-right-click-and-original-controls.md)).
- **Stance and stealth buttons** for the selected mercs: stand, crouch, prone and sneak, like the keys S, C, P and Z ([decision](decisions/2026-12-20-stance-buttons.md)). Sneaking makes a running merc walk (engine patch 0019).
- **Muted mercs are named** above the button bar, with a button that lets them speak again ([decision](decisions/2026-12-29-silent-mercs.md)).
- **The engine's touch menu beside the finger**, with bigger buttons, drawn on top (engine patches 0004 and 0010, [decision](decisions/2026-12-13-touch-menu-at-finger-needs-engine-build.md)).
- **A keyboard button** on the screens with text fields (laptop, save names), since iOS shows no keyboard otherwise ([decision](decisions/2026-12-13-ios-keyboard-button.md)).
- **On the desktop**, the map stops scrolling when the mouse leaves the page.

## The in-game guide

- **An overlay** over the game, opened with the book at the top right, at the place the player is in: the player's own strategic map with tips per sector, and pages for the laptop, the shop and topics ([decision](decisions/2026-12-19-guide-overlay.md)).
- **Tips with spoiler levels**, grouped by category, "Open all" and "Always show full contents"; the tips are written from rated sources ([walkthrough/](walkthrough/), [decision](decisions/2026-12-15-walkthroughs-in-game-idea.md)).
- **How-to topics**: paying money into the account, repairs, finding and disarming mines and traps, locks and fences, healing, step by step ([decision](decisions/2026-12-29-how-to-topics-in-the-guide.md)).
- **Tips on the battlefield**: the tips for the sector as a list that folds away, top left. Where a tip names somebody who is there, a button brings the view to them ([decision](decisions/2026-12-29-tips-on-the-battlefield.md)).
- **Jump to an item**: while the items are marked, a list of them, top left; a tap goes to where one lies. The guide's item list has the same button ([decision](decisions/2026-12-29-jump-to-items.md)).
- **Obscure tips**: the fast way to the end and oddities as topics, more at the places themselves ([decision](decisions/2026-12-29-obscure-tips.md)).
- **Live game data from the engine** ("god mode"): where everyone is, quests, secret places, enemies per sector, items of the sectors visited, unseen items marked on screen with their names (engine patches 0006–0009, [decision](decisions/2026-12-19-live-game-data-in-the-guide.md)).

## Engine patches

The first commits after v1.0.4, one for each, in this order (`git log --reverse v1.0.4..`):

| Patch | Change |
|---|---|
| 0001 | Fix: a militia soldier who spotted a buried mine no longer stops in front of it until the AI's 15 s deadlock break; backported from Stracciatella ([decision](decisions/2026-12-19-small-engine-fixes.md)) |
| 0002 | Fix: the multi-selection stays in pan mode |
| 0003 | The game state goes to the page (screen, mercs, menus) ([decision](decisions/2026-12-19-game-state-to-javascript.md)) |
| 0004 | The touch menu beside the finger, with bigger buttons |
| 0005 | Quick save and quick load hooks for the page's buttons ([decision](decisions/2026-12-19-quick-save-and-load-hooks.md)) |
| 0006–0009 | Live game data for the guide: people, quests, secret places, enemies, items, stored facts |
| 0010 | The touch menu drawn on top every frame |
| 0011 | Fix: a quote no longer waits for a sound when the audio is stopped |
| 0012 | Long press on the battlefield |
| 0013 | No touch menu for moves: a second tap on the same tile is Do |
| 0014 | The music volume starts at 0 |
| 0015 | The shot menu: Do, Aim, Mode |
| 0016 | Game state `talking`, for the zoom-out while someone speaks |
| 0017 | A bleeding medic with a first aid kit bandages himself on a long press |
| 0018 | The double tap runs, also in turn-based combat |
| 0019 | Sneaking makes a running merc walk |
| 0020 | Game state `talking` says "panel" or "quote", and `subtitles` |
| 0021 | The movement menu's action button (wire cutters, first aid kit, tool kit) keeps action mode ([decision](decisions/2026-12-22-movement-menu-action-keeps-action-mode.md)) |
| 0022 | A long press with a tool in hand uses it at once ([decision](decisions/2026-12-20-long-press-on-the-battlefield.md)) |
| 0023 | The game state reports the lock behind the clock cursor, `ja2_diag()` what it waits for ([decision](decisions/2026-12-29-clock-cursor-freeze.md)) |
| 0024 | Fix: the clock cursor no longer stays after a double tap without a path, or after a quick load in the enemy's turn |
| 0025 | Fix: quick load works from a pause, a menu and the main menu |
| 0026 | The load screen says which device a savegame comes from ([decision](decisions/2026-12-29-savegames-on-several-devices.md)) |
| 0027 | A long press closes doors, uses the hand and boards vehicles, also with several mercs; Stracciatella's own controls as an option ([decision](decisions/2026-12-29-right-click-and-original-controls.md)) |
| 0028 | Fix: a volume slider follows only the finger that is on it ([decision](decisions/2026-12-29-sliders-and-escape-fixes.md)) |
| 0029 | Fix: Escape no longer swallows the next release, which left a rubber band open |
| 0030 | For the panel and the buttons on the right: messages drawn higher and listed in the game state, the panel switched by the page, a merc selected without losing the group, portraits ([decision](decisions/2026-12-29-dock-right-messages-lifted.md)) |
| 0031 | Fix: of several mercs sent to a vehicle, the selected one no longer stays outside ([decision](decisions/2026-12-29-right-click-and-original-controls.md)) |
| 0032 | Fix: an incomplete savegame is refused with a message; it stopped the game, even at every start ([decision](decisions/2026-12-29-incomplete-savegames.md)) |
| 0033 | Fix: after loading, no merc is held for still speaking ([decision](decisions/2026-12-29-silent-mercs.md)) |
| 0034 | For the page: names of the marked items, who is muted, showing a person on the battlefield ([decision](decisions/2026-12-29-tips-on-the-battlefield.md)) |
| 0035 | Fix: marks and rings sit right with the roofs shown |
| 0036 | A finger finds our mercs by their figure, not only by the tile they stand on ([decision](decisions/2026-12-29-finger-finds-the-figure.md)) |
| 0037 | For the page: showing a place on the battlefield, and how many of the marked items are left ([decision](decisions/2026-12-29-jump-to-items.md)) |
| 0038 | German: the inventory's label "Tarnung" is "Tarnen", which fits its place ([decision](decisions/2026-12-15-side-panel-on-wide-screens.md)) |
| 0039 | Fix: two quick taps on two places are two taps; of two mercs tapped quickly one after the other, the second one was neither selected nor did he answer ([decision](decisions/2026-12-29-silent-mercs.md)) |
| 0040 | Fix: a savegame loaded with the movement menu open no longer keeps the menu, which took the taps ([decision](decisions/2026-12-29-android-emulator-tests.md)) |

## Debugging and tests

- **`?dev`** reloads `controls.js`, `guide.js` and `guide.json` live while the game runs ([decision](decisions/2026-12-13-controls-js-live-reload.md)); `?engine=<hash>` starts another engine build ([engine/README.md](engine/README.md)).
- **The engine log** on the options screen, with a Copy button ([decision](decisions/2026-12-14-engine-log-on-options-screen.md)).
- **A flight recorder** for the 15 s hangs in turn-based combat, shown after the engine log, also from the run before a reload ([decision](decisions/2026-12-20-flight-recorder.md)). It also notes how long each tap and long press on the battlefield rested, to check the long press's 0.2 s ([decision](decisions/2026-12-29-tap-durations-in-flight-recorder.md)).
- **Regression tests** in the browser and for the server, run before engine changes ([tests/README.md](tests/README.md), [decision](decisions/2026-12-19-regression-tests-before-engine-changes.md)).
- **An Android emulator** for features that are done ([decision](decisions/2026-12-29-android-emulator-tests.md)).
- **A headless Chrome** that runs the regression tests (`node tests/run.mjs`) and drives the game for checks and screenshots ([decision](decisions/2026-12-29-headless-chrome-for-the-tests.md)).
- **Test savegames** for known situations (a wounded merc, a roof, the shop), built with the game's own test keys ([decision](decisions/2026-12-29-savegames-from-test-keys.md)).

## Licence

GPL-3.0-or-later, as ja2-web and JA2 Stracciatella. JA2 itself is not included; bring your own JA2 Gold data.

---

# ja2-web

**Play Jagged Alliance 2 in your browser.** The JA2 Stracciatella engine, compiled to WebAssembly, by [Virtastic](https://virtastic.app).

<p>
  <a href="https://ja2.virtastic.app"><b>▶ Play now at ja2.virtastic.app</b></a> ·
  <a href="https://discord.gg/PzFfDkbSue">Discord</a> ·
  <a href="https://www.youtube.com/@Virtastic-Apps">YouTube</a> ·
  <a href="https://github.com/Virtastic/ja2-web/releases">Releases</a> ·
  <a href="https://github.com/Virtastic/ja2-web/issues">Issues</a> ·
  <a href="https://github.com/Virtastic/ja2-web/discussions">Discussions</a>
</p>

[![Discord](https://img.shields.io/badge/Discord-join%20the%20server-5865F2?logo=discord&logoColor=white)](https://discord.gg/PzFfDkbSue)
[![Support on Patreon](https://img.shields.io/badge/Patreon-support-F96854?logo=patreon&logoColor=white)](https://www.patreon.com/virtastic)
[![Support on Ko-fi](https://img.shields.io/badge/Ko--fi-buy%20us%20a%20coffee-FF5E5B?logo=ko-fi&logoColor=white)](https://ko-fi.com/virtastic)
[![YouTube](https://img.shields.io/badge/YouTube-Virtastic-FF0000?logo=youtube&logoColor=white)](https://www.youtube.com/@Virtastic-Apps)
[![Reddit](https://img.shields.io/badge/Reddit-r%2Fvirtastic-FF4500?logo=reddit&logoColor=white)](https://www.reddit.com/r/virtastic)
![License: GPL-3.0-or-later](https://img.shields.io/badge/license-GPLv3-blue)
![Platform: Chrome desktop](https://img.shields.io/badge/browser-Chrome%20%2F%20Chromium-brightgreen)
[![Latest release](https://img.shields.io/github/v/release/Virtastic/ja2-web)](https://github.com/Virtastic/ja2-web/releases)

ja2-web is a WebAssembly build of [JA2 Stracciatella](https://ja2-stracciatella.github.io/),
the open-source engine for *Jagged Alliance 2*. It is cross-compiled with Emscripten so
the whole engine - tactical combat, the strategic map, the laptop, sound - runs
client-side in a desktop browser. There is no plugin and no streaming service. The
engine runs locally and reads game data from your machine.

The `source-ja2/` tree tracks JA2 Stracciatella **v0.22.1**, plus local changes for the
WASM target: threading and main-loop changes, an AudioWorklet sound backend, wasm-SIMD
software blitters, browser-persistent saves, and a File System Access virtual
filesystem, among others. [`WASM_ADAPTATIONS.md`](WASM_ADAPTATIONS.md) is a writeup of
how the native desktop engine was made to run in a browser tab.

## Playing

Open [ja2.virtastic.app](https://ja2.virtastic.app) in desktop Chrome (or Chromium /
Edge / Brave), then:

- **Bring your own JA2.** Point the browser at the `Data` folder of a legally-obtained
  *Jagged Alliance 2 Gold* install. Files are read straight from disk via the File
  System Access API and copied into the engine, so there is no upload to a server. The
  folder you pick is remembered for next time.
  - On Windows, first copy that `Data` folder somewhere outside a protected system
    location, such as your Documents or Desktop folder: browsers refuse to open folders
    inside `Program Files`, and Steam's default library lives there.

Saves persist to disk in a `ja2-web-saves` folder inside the folder you picked (real
files, via the File System Access API), so they survive clearing browser data and can
be backed up like any other file. Config and the game log persist in the browser
(IndexedDB) and survive reloads. A themed loading screen shows real mount progress on
the way in.

The tactical (battle) screen renders at your full browser resolution - more of the
sector is visible than the classic 640×480 - while the fixed-art screens (menu, laptop,
A.I.M., strategic map) keep their original look. Add `?res=classic` to force
640×480-everywhere.

**Jagged Alliance 2 game data is not included or distributed here.** You need your own
legally-obtained copy to play. Vanilla JA2 (Gold) is what runs; expansions such as
Wildfire are detected but load as vanilla and are not supported.

## What's in this repo

This is a code-only repo. Large binaries (game data, dependency caches, build
artifacts) are excluded via [`.gitignore`](.gitignore) and must be provided or rebuilt
locally.

| Path | Purpose |
|------|---------|
| `source-ja2/` | JA2 Stracciatella engine source (upstream v0.22.1 plus local WASM changes under `#ifdef __EMSCRIPTEN__`) |
| `wasm-build/` | Toolchain pin (`env.sh`) + configure/build/package scripts, the CDP test harness, smoke tests |
| `fsroot/` | Small preloaded tree baked into `ja2.data`: `externalized/`, `mods/` |
| `play/` | Browser front-end: `launcher.html`, `index.html`, `server.py` dev server, built `ja2.{js,wasm,data}` |
| `infra/` | `nginx.conf` (COOP/COEP + gzip_static) and Terraform (DNS) for production |

### Not included (kept local)

- `gamedata-src/`, `gamedata-lean/`, `fsroot/gamedata/`, `play/ja2*.data`: commercial
  JA2 game data (`Data/*.slf`). Never committed - copyright.
- `build-wasm/` and all `*.wasm` / `*.data` build outputs.
- Prebuilt desktop SDL2 binaries and bulky community mods (get them from upstream
  Stracciatella if you need them).

## Running (dev)

You need your own JA2 game data to build the bundled dev package. Then:

```bash
# 1. one-time: stage your JA2 Data/ and repackage the data blob
wasm-build/bundle-data.sh ~/path/to/ja2install

# 2. build the engine
wasm-build/configure-ja2.sh                  # emcmake configure
. wasm-build/env.sh && ninja -C build-wasm ja2

# 3. serve play/ over a cross-origin-isolated origin
python3 play/server.py                       # http://localhost:8795 (set PORT= to change)
```

The dev server sets the cross-origin-isolation headers SharedArrayBuffer needs. Open the
URL in desktop Chrome. Set `OPENMW_LAUNCHER=0` to boot straight into the game instead of
the data chooser.

## Building

You need **Emscripten 6.0.1**, a **Rust nightly** toolchain, CMake, and Ninja. The exact
pins live in [`wasm-build/env.sh`](wasm-build/env.sh) (a mismatched Rust nightly
miscompiles `std::path` on `wasm32-unknown-emscripten` - do not drift off the pin).

```bash
wasm-build/configure-ja2.sh                  # emcmake cmake -S source-ja2 -B build-wasm
. wasm-build/env.sh && ninja -C build-wasm ja2
cp build-wasm/ja2.{js,wasm,data} play/
```

Things to watch, which is why the flags are scripted in `env.sh`:

- The whole build uses `-fexceptions` (JS exceptions, the rustc emscripten ABI) and
  `-pthread`. Do **not** add `-flto`.
- `-sSTACK_SIZE=8388608` (8 MB) - the world-map loader overflows the default 64 KB wasm
  stack.
- `-msimd128` (C++ and Rust `+simd128`) vectorizes the software blitters.
- Audio defaults to a Wasm AudioWorklet backend; `?audio=legacy` selects the old
  SDL/ScriptProcessor path.

## Hosting on a real server

Serve `play/` over HTTPS (`http://localhost` also counts) with these headers on every
response, so the page is cross-origin isolated (required for SharedArrayBuffer /
pthreads):

```
Cross-Origin-Opener-Policy:   same-origin
Cross-Origin-Embedder-Policy: require-corp
Cross-Origin-Resource-Policy: cross-origin
```

Serve the precompressed `.gz` siblings with `Content-Encoding: gzip` (nginx
`gzip_static on;`). That takes the ~10 MB wasm down to ~3 MB over the wire (the `.js`
loader and small preloaded `.data` blob compress too). The reference vhost is
[`infra/nginx.conf`](infra/nginx.conf). The
engine files are content-versioned into `e/<hash>/`, so a new build is served at a fresh
URL and the CDN can never serve a mismatched build.

To run your own instance without building anything, grab a
[release](https://github.com/Virtastic/ja2-web/releases) and follow
[`SELF_HOSTING.md`](SELF_HOSTING.md) (nginx / Caddy / static-host examples).

## Browser support

Requires SharedArrayBuffer + WebAssembly threads (pthreads) and the File System Access
API - desktop **Chrome / Chromium / Edge / Brave**. Firefox and Safari are not
supported. Mobile and touch are out of scope (no on-screen controls).

## License

ja2-web is licensed under the **GNU General Public License, version 3 or later**. It is a
derivative work of JA2 Stracciatella, which is GPLv3, so the combined work is GPLv3. The
full text is in [`LICENSE`](LICENSE).

- Engine code (the `source-ja2/` tree and the WASM build changes) is GPLv3, following
  upstream Stracciatella.
- The front-end and tooling (`play/`, `wasm-build/`, `fsroot/` config, scripts) is
  released under the same GPLv3.
- Bundled dependencies keep their own licenses (SDL2, miniaudio, string_theory, and the
  rest) - see [`THIRD-PARTY-LICENSES.md`](THIRD-PARTY-LICENSES.md).

### Game data and trademarks

*Jagged Alliance* is a trademark of its respective owners. This project is not
affiliated with, endorsed by, or associated with them. No Jagged Alliance 2 game data is
included or distributed here; you must own and supply your own legally-obtained copy. The
engine is an independent, open-source reimplementation (JA2 Stracciatella) and ships no
copyrighted assets.

## Community

- **[Discord](https://discord.gg/PzFfDkbSue)** - the fastest place for help, screenshots,
  and news.
- **[YouTube (@Virtastic-Apps)](https://www.youtube.com/@Virtastic-Apps)** - demos, build
  logs, and other native-to-browser ports we're working on.
- **[Reddit (r/virtastic)](https://www.reddit.com/r/virtastic)** - releases and discussion.
- **[LinkedIn](https://www.linkedin.com/company/virtastic)** - company news.
- **[GitHub Discussions](https://github.com/Virtastic/ja2-web/discussions)** - longer-form
  questions and showcase threads.

Found a bug or want a feature? Open an [Issue](https://github.com/Virtastic/ja2-web/issues).
Pull requests are welcome; see [`CONTRIBUTING.md`](CONTRIBUTING.md). Deployment and CI are
maintainer-only.

## Support the project

ja2-web is built and hosted by [Virtastic](https://virtastic.app). If you enjoy it, you
can support us on [Ko-fi](https://ko-fi.com/virtastic) or
[Patreon](https://patreon.com/virtastic). It pays for the servers that keep
ja2.virtastic.app free to play.

## Credits

- WASM port, tooling, and hosting: © 2025-2026 [Virtastic](https://virtastic.app). See
  [`NOTICE`](NOTICE).
- [JA2 Stracciatella](https://ja2-stracciatella.github.io/): the engine this is built on,
  by the ja2-stracciatella team.
