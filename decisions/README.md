# Decisions

The project: ja2-web v1.0.4 (JA2 Stracciatella as WebAssembly), extended into a version for touch devices with a walkthrough built in: a web app for the iPad and the iPhone that also plays offline, touch controls, an in-game guide, live game data from the engine, and our own engine builds.

Project decisions, one per file, named `YYYY-MM-DD-short-slug.md` after the date the decision was made. Each file gives the status, the reasons, the alternatives and what comes next. Superseded decisions stay, with their status updated. What says "iPad test pending" is in [one list to try on the device](../tests/on-the-device.md).

Until the fork, the web files were at the repository's root, the engine's changes were patch files in `engine/patches/` and its builds were in git: [what went where](2026-12-14-public-fork-of-ja2-web.md).

Decisions from before 2026-12-14 were written down afterwards from the Claude Code sessions of 2026-12-13 and the handover from an earlier Claude app chat.

## Platform and hosting

| Date | Decision | Status |
|---|---|---|
| 2026-12-13 | [Play on the iPad as a web app built on the ja2-web release](2026-12-13-web-app-on-ipad.md) | implemented |
| 2026-12-13 | [Host the game from the Mac through Tailscale](2026-12-13-host-from-mac-via-tailscale.md) | implemented |
| 2026-12-15 | [Reach the game from the iPhone over HTTPS on the local network](2026-12-15-iphone-over-lan-https.md) | implemented |
| 2026-12-31 | [The Mac's server keeps its secrets](2026-12-31-the-macs-server-keeps-its-secrets.md) | implemented, tests pass; `server.py` has to be started again |
| 2026-12-13 | [No engine changes yet](2026-12-13-no-engine-changes-yet.md) | superseded |
| 2026-12-19 | [Build the engine from source, with our changes as patches](2026-12-19-build-engine-from-source.md) | implemented |
| 2026-12-19 | [Regression tests before changing the engine](2026-12-19-regression-tests-before-engine-changes.md) | implemented |
| 2026-12-29 | [A headless Chrome instead of the Claude extension](2026-12-29-headless-chrome-for-the-tests.md) | implemented, also for the regression tests |
| 2026-12-29 | [Test savegames built with the game's own test keys](2026-12-29-savegames-from-test-keys.md) | implemented, tests pass |
| 2026-12-29 | [Test on an Android emulator too, once a feature is accepted](2026-12-29-android-emulator-tests.md) | done three times; a real Android device not tried |
| 2026-12-20 | [Our own engine build is the default; the prebuilt engine is removed](2026-12-20-own-engine-as-default.md) | works on the iPad |
| 2026-12-13 | [Keep game data and savegames out of git](2026-12-13-git-history-without-game-data.md) | implemented |
| 2026-12-20 | [Rename the working branch to `touch-devices-and-walkthrough`](2026-12-20-branch-touch-devices-and-walkthrough.md) | implemented |
| 2026-12-14 | [Knowledge lives in the repository](2026-12-14-knowledge-in-repository.md) | active |
| 2026-12-21 | [A README.md that lists our changes](2026-12-21-readme-lists-our-changes.md) | superseded, the list is in `CHANGES.md` |
| 2026-12-29 | [The public website: ja2.josh.ch on Uberspace](2026-12-29-public-website-on-uberspace.md) | online since 2026-12-29 |
| 2026-12-29 | [A start page and a README of our own](2026-12-29-start-page-and-readme-of-our-own.md) | implemented, tests pass, not yet looked at on the iPad |
| 2026-12-29 | [The page's scripts and styles in files by topic, not in index.html](2026-12-29-page-in-files-by-topic.md) | implemented and tested, iPad test pending |
| 2026-12-29 | [The page's files start as one set of one version](2026-12-29-page-files-as-one-set.md) | implemented, tests pass, iPad and iPhone test pending |
| 2026-12-30 | [What's new, and a question before an update](2026-12-30-whats-new-and-ask-before-an-update.md) | implemented, tests pass, iPad and iPhone test pending |
| 2026-12-14 | [Turn the work into a public fork of ja2-web](2026-12-14-public-fork-of-ja2-web.md) | implemented, published 2026-12-29 as [jmuheim/ja2-web](https://github.com/jmuheim/ja2-web) |
| 2026-12-14 | [Test the current version thoroughly first](2026-12-14-test-current-version-first.md) | active for Wildfire; the public fork is published |
| 2026-12-14 | [Remove the unused video `ja2-mov.mp4`](2026-12-14-remove-unused-video.md) | dropped 2026-12-31: it came back with the fork and stays |
| 2026-12-31 | [No tests on GitHub for now; the original's workflows and funding file stay](2026-12-31-no-tests-on-github.md) | decided |
| 2026-12-31 | [An iPad and a hand around the first picture](2026-12-31-ipad-and-hand-around-the-picture.md) | implemented, not yet looked at on the iPad |

## Game data, offline play and memory

| Date | Decision | Status |
|---|---|---|
| 2026-12-13 | [Serve the game data as a prebuilt package](2026-12-13-game-data-as-hosted-package.md) | implemented |
| 2026-12-13 | [Compress the audio inside the SLF archives](2026-12-13-audio-compression.md) | superseded |
| 2026-12-14 | [Encode all audio as MP3](2026-12-14-audio-as-mp3.md) | implemented; since 2026-12-20 sounds and ambient stay WAV (loops), works on the iPad |
| 2026-12-13 | [Drop the intro videos](2026-12-13-drop-intro-videos.md) | implemented |
| 2026-12-20 | [Play the German edition: GOG data with the Compiware German patch](2026-12-20-german-edition.md) | implemented, iPad test pending |
| 2026-12-13 | [Offline play via a service worker](2026-12-13-offline-via-service-worker.md) | implemented |
| 2026-12-31 | [Old engines leave the device](2026-12-31-old-engines-leave-the-device.md) | implemented, tests pass |
| 2026-12-13 | [Live with the iPad memory limit for now](2026-12-13-ipad-memory-limit.md) | accepted |
| 2026-12-15 | [Load the data package into one buffer](2026-12-15-load-data-package-into-one-buffer.md) | implemented, iPad test pending |
| 2026-12-15 | [Resume a broken download and watch the start](2026-12-15-resume-download-and-watch-start.md) | implemented, iPhone test pending |
| 2026-12-15 | [Read archives on demand instead of keeping them in memory](2026-12-15-read-archives-on-demand.md) | implemented for speech, works on the iPad |
| 2026-12-20 | [Read all big archives on demand, not only speech](2026-12-20-read-all-big-archives-on-demand.md) | works on the iPad (395 MB less memory) |
| 2026-12-20 | [The page makes the engine's memory, with a 1 GB maximum instead of 4 GB](2026-12-20-engine-memory-maximum.md) | implemented, iPad test pending |
| 2026-12-16 | [Import the player's own game ZIP in the browser, without MP3 conversion](2026-12-16-import-own-game-zip-in-browser.md) | implemented on 2026-12-29, tests pass, used on the iPad |
| 2026-12-13 | [Show a version and status line on the loading screen](2026-12-13-loading-screen-version-line.md) | implemented |

## Savegames

| Date | Decision | Status |
|---|---|---|
| 2026-12-13 | [Back up savegames to the Mac](2026-12-13-savegame-backup-to-mac.md) | implemented |
| 2026-12-13 | [Savegame export and import on the main menu](2026-12-13-savegame-export-import.md) | implemented; asks before it replaces a savegame since 2026-12-29 |
| 2026-12-20 | [Reopen the savegame database when a flush fails](2026-12-20-reopen-savegame-database.md) | implemented, iPad test pending |
| 2026-12-31 | [Nothing is written to the savegame database before it has been read](2026-12-31-no-flush-before-the-savegames-are-read.md) | implemented, tests pass, iPad and iPhone test pending |
| 2026-12-29 | [Savegames on several devices: quick saves per device, conflicts kept twice](2026-12-29-savegames-on-several-devices.md) | implemented (patch 0026), iPad and iPhone test pending |
| 2026-12-29 | [Incomplete savegames are refused, and not stored in the backup](2026-12-29-incomplete-savegames.md) | implemented (patch 0032), tests pass |

## Display and controls

| Date | Decision | Status |
|---|---|---|
| 2026-12-13 | [Enlarge the game with `?scale`](2026-12-13-scale-parameter.md) | implemented; since 2026-12-31 for the map only |
| 2026-12-14 | [Set the scale on the options screen](2026-12-14-scale-setting-on-options-screen.md) | implemented; since 2026-12-31 two settings, see the next row |
| 2026-12-31 | [The controls in a size of their own, apart from the map](2026-12-31-controls-size-apart-from-the-map.md) | implemented (patch 0048), tests pass, iPad and iPhone test pending |
| 2026-12-31 | [Placing the mercs before a battle: a full screen without our controls](2026-12-31-placing-screen-without-our-controls.md) | implemented (patch 0049), tests pass, iPad and iPhone test pending |
| 2026-12-29 | [Full screen on the iPad, as a switch](2026-12-29-full-screen-on-the-ipad.md) | implemented, iPad test pending |
| 2026-12-20 | [A Play button after loading, and no restart on quit](2026-12-20-play-button-and-no-restart-on-quit.md) | implemented, iPad test pending |
| 2026-12-20 | [Resume the audio after an app switch, on touches too](2026-12-20-resume-audio-after-app-switch.md) | implemented, iPad test pending |
| 2026-12-20 | [The music volume starts at 0](2026-12-20-music-volume-starts-at-zero.md) | implemented in patch 0014, tests not run yet, iPad test pending |
| 2026-12-20 | [The canvas's clip box takes the window's size, not 100vw](2026-12-20-clip-box-from-window-size.md) | implemented, iPad test pending |
| 2026-12-13 | [Keep the controls in `controls.js` with live reload](2026-12-13-controls-js-live-reload.md) | implemented |
| 2026-12-13 | [Extend Stracciatella's touch mode with synthetic mouse events](2026-12-13-touch-input-through-synthetic-mouse.md) | implemented |
| 2026-12-13 | [Drag draws the selection rubber band](2026-12-13-drag-draws-rubber-band.md) | implemented; band left open fixed 2026-12-20, no cursor flashes before the band since 2026-12-30 (patch 0043), iPad test pending |
| 2026-12-13 | [Double tap makes mercs run](2026-12-13-double-tap-runs.md) | implemented; since 2026-12-21 at the first tap's spot, and sneaking stops running (patch 0019); tests not run yet, iPad test pending |
| 2026-12-13 | [Long press centers the map on that spot](2026-12-13-long-press-centers-map.md) | removed 2026-12-20 |
| 2026-12-20 | [Pinch zoom of the battlefield](2026-12-20-pinch-zoom.md) | implemented; the pinch gesture replaced by a slider the same day |
| 2026-12-20 | [Zoom with a slider, not a pinch](2026-12-20-zoom-buttons.md) | implemented; since 2026-12-21 zooms out for conversations, not for every quote (patch 0020); tests not run yet, iPad test pending |
| 2026-12-20 | [Stance and stealth buttons for the selected mercs](2026-12-20-stance-buttons.md) | implemented, tests pass; since 2026-12-29 in [the button bar](2026-12-29-dock-right-messages-lifted.md) |
| 2026-12-29 | [The zoom slider and the stance buttons keep clear of the panel](2026-12-29-controls-beside-the-panel.md) | implemented for the slider; the stance buttons are now in [the button bar](2026-12-29-dock-right-messages-lifted.md) |
| 2026-12-29 | [The flight recorder notes how long each tap rested, to check the long press's 0.2 s](2026-12-29-tap-durations-in-flight-recorder.md) | implemented, waiting for an iPad session's log |
| 2026-12-20 | [No arrow pad, no long press to center the map](2026-12-20-no-arrow-pad-no-long-press.md) | implemented, iPad test pending; the long press's new use: next row |
| 2026-12-20 | [Long press on the battlefield: movement menu, bandage or assignment menu; after 0.2 s, at once; a tool in hand is used at once](2026-12-20-long-press-on-the-battlefield.md) | implemented, iPad test pending |
| 2026-12-20 | [Touch menu drawn after 300 ms (no flash at a double tap)](2026-12-20-touch-menu-delay.md) | superseded by the next row |
| 2026-12-20 | [No touch menu for moves: a second tap on the same tile is Do; the shot keeps its menu](2026-12-20-no-touch-menu.md) | implemented, tests not run yet, iPad test pending |
| 2026-12-20 | [The bottom panel over the map, with a × to hide it](2026-12-20-panel-over-the-map.md) | implemented; the × and the peek replaced by the next row |
| 2026-12-29 | [Panel, avatars and buttons in one dock on the right; messages always readable](2026-12-29-dock-right-messages-lifted.md) | implemented (patch 0030), tests pass, also on an Android emulator; iPad and iPhone test pending |
| 2026-12-20 | [Flight recorder for the 15 s hangs, shown in the log view](2026-12-20-flight-recorder.md) | implemented, iPad test pending |
| 2026-12-29 | [The buttons touch, in one row where they fit](2026-12-29-buttons-without-gaps.md) | implemented; the size and the words changed with [the look of the game's panel](2026-12-30-pixel-look.md) |
| 2026-12-29 | [The clock cursor that stays: cause, fix, and a restart button](2026-12-29-clock-cursor-freeze.md) | implemented (patches 0023-0025), tests pass, iPad test pending |
| 2026-12-22 | [The movement menu's action button keeps action mode (wire cutters on the iPad)](2026-12-22-movement-menu-action-keeps-action-mode.md) | implemented (patch 0021), tried in desktop Chrome, iPad test pending |
| 2026-12-14 | [Two-finger tap closes the touch menu](2026-12-14-two-finger-tap-closes-touch-menu.md) | superseded by the next row |
| 2026-12-29 | [Touches wait for the engine's frames, not for fixed times](2026-12-29-touches-wait-for-engine-frames.md) | implemented, tests pass, also on an Android emulator; iPad test pending |
| 2026-12-29 | [Left and right click with a two-finger tap, an Esc button, and the original controls as an option](2026-12-29-right-click-and-original-controls.md) | implemented (patches 0027 and 0031), tests pass, iPad test pending |
| 2026-12-31 | [A second swipe while the map still scrolls, and fingers left over from a gesture](2026-12-31-second-swipe-while-the-map-scrolls.md) | implemented, tests pass, iPad and iPhone test pending |
| 2026-12-31 | [A finger resting on an item of the sector inventory shows its details](2026-12-31-details-in-the-sector-inventory.md) | implemented (patch 0047), tests pass, iPad and iPhone test pending |
| 2026-12-29 | [Two old input bugs: volume sliders that jump, Escape that swallows the next release](2026-12-29-sliders-and-escape-fixes.md) | implemented (patches 0028 and 0029), tests pass, iPad test pending |
| 2026-12-29 | [A finger finds our mercs by their figure, not by their tile](2026-12-29-finger-finds-the-figure.md) | implemented (patch 0036), tests pass, iPad test pending |
| 2026-12-30 | [Shoot and throw from a roof to the ground, and up, without changing the level first](2026-12-30-shoot-at-the-other-level.md) | implemented (patch 0044), tests pass, iPad test pending; can be turned off on the options screen and by a switch on the battlefield; of two older bugs with clicks noted there, the one after a quick load is fixed (patch 0046), the one in slow frames open |
| 2026-12-30 | [The ways out of a sector, and vehicles, as icons to tap, on request](2026-12-30-exit-icons.md) | implemented (patch 0045), tests pass, iPad and iPhone test pending |
| 2026-12-30 | [Our controls and screens look like the game's own panel: rusty metal, pixel icons, the game's letters and a pixel font of our own](2026-12-30-pixel-look.md) | implemented, tests pass, iPad and iPhone test pending |
| 2026-12-30 | ["Hint", not "tip", in everything players read](2026-12-30-hint-not-tip.md) | implemented |
| 2026-12-29 | [Mercs that say nothing when tapped](2026-12-29-silent-mercs.md) | implemented (patches 0033, 0034, 0036 and 0039), tests pass, iPad test pending |
| 2026-12-13 | [Scroll the map through simulated arrow keys](2026-12-13-map-scrolling-through-arrow-keys.md) | implemented; arrow pad removed 2026-12-20 |
| 2026-12-13 | [iOS keyboard button for text fields](2026-12-13-ios-keyboard-button.md) | implemented |
| 2026-12-13 | [The touch menu next to the finger needs an engine change](2026-12-13-touch-menu-at-finger-needs-engine-build.md) | works on the iPad |
| 2026-12-19 | [The engine reports the game state to the page](2026-12-19-game-state-to-javascript.md) | implemented |
| 2026-12-19 | [Quick save and quick load hooks in the engine](2026-12-19-quick-save-and-load-hooks.md) | implemented |
| 2026-12-20 | [Quick save and quick load buttons](2026-12-20-quick-save-buttons.md) | implemented, iPad test pending |
| 2026-12-19 | [Small engine fixes: militia at mines, multi-selection in pan mode, the splash](2026-12-19-small-engine-fixes.md) | implemented |
| 2026-12-14 | [A JA2 icon for the browser tab and the home screen](2026-12-14-ja2-icon.md) | implemented, iPad test pending |
| 2026-12-15 | [Side panel on wide screens: the merc panel beside the battlefield](2026-12-15-side-panel-on-wide-screens.md) | implemented |
| 2026-12-15 | [Play the sound when the iPhone is set to silent](2026-12-15-sound-in-silent-mode.md) | superseded: music from other apps plays along instead |
| 2026-12-30 | [Music from other apps plays along](2026-12-30-music-from-other-apps.md) | implemented, iPad and iPhone test pending |
| 2026-12-19 | [The in-game guide: an overlay over the player's strategic map, the place detected from file reads](2026-12-19-guide-overlay.md) | implemented, iPad test pending |
| 2026-12-31 | [The guide opens at the sector selected on the strategic map, and a tapped sector stays](2026-12-31-guide-follows-the-selected-sector.md) | implemented, tests pass, iPad and iPhone test pending |
| 2026-12-31 | [The game waits while the guide is open](2026-12-31-the-game-waits-while-the-guide-is-open.md) | implemented (patch 0050), tests pass, iPad and iPhone test pending |
| 2026-12-31 | [Hidden places: found or not is the savegame's to say](2026-12-31-hidden-places-by-the-savegame.md) | implemented (patch 0051), tests pass, iPad and iPhone test pending |
| 2026-12-29 | [How-to topics in the guide: money, repairs, traps, locks, healing](2026-12-29-how-to-topics-in-the-guide.md) | implemented, iPad test pending |
| 2026-12-29 | [Tips on the battlefield, people shown in place, and item marks with names](2026-12-29-tips-on-the-battlefield.md) | implemented (patches 0034 and 0035), tests pass, iPad and iPhone test pending |
| 2026-12-29 | [A list of the marked items, and a jump to each](2026-12-29-jump-to-items.md) | implemented (patch 0037), tests pass, iPad and iPhone test pending |
| 2026-12-29 | [Obscure tips and the fast way to the end](2026-12-29-obscure-tips.md) | implemented, iPad test pending |
| 2026-12-30 | [Compared with the original engine: the differences stay, also with "Original"](2026-12-30-compared-with-the-original-engine.md) | decided; compared in Chrome, not on the iPad or iPhone |

## Debugging

| Date | Decision | Status |
|---|---|---|
| 2026-12-14 | [Show the engine log from the options screen](2026-12-14-engine-log-on-options-screen.md) | implemented; since 2026-12-20 reads `ja2.log` from the engine's memory, iPad test pending |
| 2026-12-31 | [Known bugs, for later](2026-12-31-known-bugs.md) | open list |

## Ideas

| Date | Decision | Status |
|---|---|---|
| 2026-12-14 | [Two-player skirmish: each player picks a merc team, then they fight on one map](2026-12-14-two-player-skirmish-idea.md) | idea, deferred |
| 2026-12-15 | [Pinch to zoom the battlefield](2026-12-15-pinch-zoom-idea.md) | implemented 2026-12-20 |
| 2026-12-15 | [A switch that makes a one-finger drag scroll the map](2026-12-15-pan-mode-switch-idea.md) | idea, deferred |
| 2026-12-15 | [Quick save and quick load buttons](2026-12-15-quick-save-and-load-idea.md) | implemented 2026-12-20, see [the buttons](2026-12-20-quick-save-buttons.md) |
| 2026-12-15 | [Do not reload the page when the game quits](2026-12-15-no-reload-on-quit-idea.md) | implemented 2026-12-20, see [the Play button](2026-12-20-play-button-and-no-restart-on-quit.md) |
| 2026-12-15 | [Floating panel pieces: portraits, radar and buttons over the battlefield](2026-12-15-floating-panel-pieces-idea.md) | idea, deferred |
| 2026-12-19 | [A "god mode" for the guide: live facts from the engine](2026-12-19-god-mode-guide-from-engine-data-idea.md) | implemented |
| 2026-12-19 | [Live game data in the guide: people, quests, secret places, enemies, items](2026-12-19-live-game-data-in-the-guide.md) | implemented, iPad test pending |
| 2026-12-22 | [Later: Back button stays in the game, better item marks, faster press and hold, two-finger tap keeps the main merc, MB counter on the loading screen](2026-12-22-touch-todos-idea.md) | idea, deferred |
| 2026-12-15 | [Walkthroughs and guides one tap away, with tips for the current sector](2026-12-15-walkthroughs-in-game-idea.md) | in progress, guide drafted, overlay built |
| 2026-12-31 | [What could be faster, smaller or tidier: a list from reading everything through](2026-12-31-what-could-be-better-idea.md) | idea; the game waits under the open guide, and there is a list for the device tests, the rest is not done |

## Wildfire

| Date | Decision | Status |
|---|---|---|
| 2026-12-14 | [Wildfire through the Stracciatella mod, not the 2004 source](2026-12-14-wildfire-via-stracciatella-mod.md) | decided, on hold |
| 2026-12-14 | [Add Wildfire content in stages](2026-12-14-wildfire-content-in-stages.md) | planned, on hold |
| 2026-12-14 | [Take over Wildfire's weapons slot for slot](2026-12-14-wildfire-weapons-slot-for-slot.md) | planned, on hold |

## Other mods

| Date | Decision | Status |
|---|---|---|
| 2026-12-15 | [Further mods: the bundled mini-mods first, then the Night Ops maps](2026-12-15-further-mods.md) | planned, on hold |
| 2026-12-15 | [Do not port JA2 1.13](2026-12-15-no-port-of-ja2-113.md) | decided |
