# All changes of this fork

Everything this fork changed and added since [ja2-web](https://github.com/Virtastic/ja2-web) v1.0.4, by topic. The [README](README.md) shows what matters most; here is the whole list. The reasons, the alternatives and the details are in [decisions/](decisions/README.md), one file per decision. The original's own changes are in [CHANGELOG.md](CHANGELOG.md).

## Platform and hosting

- **Web app for the iPad**, added to the home screen, built on the release ([decision](decisions/2026-12-13-web-app-on-ipad.md)).
- **Served from the Mac**: to the iPad through Tailscale ([decision](decisions/2026-12-13-host-from-mac-via-tailscale.md)), to the iPhone over HTTPS on the local network, port 8796 ([decision](decisions/2026-12-15-iphone-over-lan-https.md)).
- **Our own engine**, built from the source in this repository with our changes ([decision](decisions/2026-12-19-build-engine-from-source.md), [engine/README.md](engine/README.md)).
- **A JA2 icon** for the browser tab and the home screen ([decision](decisions/2026-12-14-ja2-icon.md)).
- **The page in files by topic**: the scripts and styles of `index.html` are in [play/page/](play/page/) ([decision](decisions/2026-12-29-page-in-files-by-topic.md)).
- **A start page and a README of our own**: they say what this version is for (iPad and iPhone, touch, walkthrough, offline) and send people to the original for the rest. The start page thanks Virtastic and JA2 Stracciatella in big letters at the top. The folder picker and the Cloud Locker are no longer on the start page ([decision](decisions/2026-12-29-start-page-and-readme-of-our-own.md)). The first picture shows the game on an iPad with a hand on it, in two layers, so the game's picture can be exchanged ([decision](decisions/2026-12-31-ipad-and-hand-around-the-picture.md)). The start page and the privacy page have the same look as the game's controls ([decision](decisions/2026-12-30-pixel-look.md)).
- **The public website** https://ja2.josh.ch, on Uberspace: players bring their own game as a ZIP, the site has no game data and keeps no savegames ([decision](decisions/2026-12-29-public-website-on-uberspace.md)).
- **What's new, and a question before an update**: when there is a new release, the loading screen lists what is new and fixed and asks before it updates. "Not now" keeps the version that is there. "What's new" on the options screen lists all releases ([decision](decisions/2026-12-30-whats-new-and-ask-before-an-update.md)).
- **English UI strings** throughout; the video `ja2-mov.mp4` is the original's and not used here ([decision](decisions/2026-12-14-remove-unused-video.md)).

## Game data, offline play and memory

- **The game data as a prebuilt package**, so the player does not pick a folder ([decision](decisions/2026-12-13-game-data-as-hosted-package.md)).
- **Your own game from a ZIP**: choose a ZIP of your Jagged Alliance 2 folder, and it is unpacked into the browser's storage. Nothing is uploaded, and it plays offline from then on. The page asks for it when the server has no data package; with one, **Game data** on the options screen changes between the two ([decision](decisions/2026-12-16-import-own-game-zip-in-browser.md)).
- **German edition**: GOG data with the Compiware German patch; the package decides the language ([decision](decisions/2026-12-20-german-edition.md)).
- **Smaller audio**: speech and music as MP3; sounds and ambient stay WAV so loops play without gaps ([decision](decisions/2026-12-14-audio-as-mp3.md)).
- **No intro videos** ([decision](decisions/2026-12-13-drop-intro-videos.md)).
- **Offline play** through a service worker ([decision](decisions/2026-12-13-offline-via-service-worker.md)); since 2026-12-22 also when the Mac is awake but `server.py` is not running. An update starts only when all its files are there, and a missing file is named on the loading screen. A start loads only the files that have changed, also on the public website ([decision](decisions/2026-12-29-page-files-as-one-set.md)). An update removes engines that no version on the device needs any more, 14 MB each ([decision](decisions/2026-12-31-old-engines-leave-the-device.md)).
- **Download that survives**: the package loads in parts, a broken download resumes, the start is watched and retried ([decision](decisions/2026-12-15-resume-download-and-watch-start.md)); the package goes into one buffer instead of many copies ([decision](decisions/2026-12-15-load-data-package-into-one-buffer.md)).
- **Less memory on the iPad**: the big archives are read on demand from storage instead of kept in memory, 395 MB less ([speech](decisions/2026-12-15-read-archives-on-demand.md), [all big archives](decisions/2026-12-20-read-all-big-archives-on-demand.md)); the page makes the engine's memory, with a 1 GB maximum instead of 4 GB ([decision](decisions/2026-12-20-engine-memory-maximum.md)).
- **Version and status line** on the loading screen, with the dates of the page's files and of controls.js ([decision](decisions/2026-12-13-loading-screen-version-line.md)).

## Savegames

- **Backup to the Mac** after every save ([decision](decisions/2026-12-13-savegame-backup-to-mac.md)).
- **Export and import** on the main menu. An import asks before it replaces a savegame, and the game needs no restart after it ([decision](decisions/2026-12-13-savegame-export-import.md)).
- **Quick save and quick load buttons** in the button bar on the tactical screen, at the top right on the strategic map; Load asks once before it throws the game away ([decision](decisions/2026-12-20-quick-save-buttons.md)).
- **Restart** beside "Load?": loads the app again and then the quick save, in seconds and without another tap. A bar offers the same when the game seems to be stuck ([decision](decisions/2026-12-29-clock-cursor-freeze.md)).
- **Several devices**: each has its own quick save and autosaves on the Mac, and the others' quick saves are in the load screen, e.g. "QuickSave (iPad)". A save changed on two devices is kept twice ([decision](decisions/2026-12-29-savegames-on-several-devices.md)).
- **The savegame database is reopened** when a write fails, which iOS causes after an app switch ([decision](decisions/2026-12-20-reopen-savegame-database.md)).
- **Savegames stay in the browser when a start goes wrong**: nothing is written before the storage has been read. When it cannot be read, the loading screen asks: try again, or play without them. A second window with the game no longer writes over the savegames of the first ([decision](decisions/2026-12-31-no-flush-before-the-savegames-are-read.md)).
- **Incomplete savegames** are refused with a message instead of stopping the game, and an upload that breaks off no longer replaces a good backup ([decision](decisions/2026-12-29-incomplete-savegames.md)).

## Display and sound

- **Bigger map, bigger controls**, each in a size of its own, set on the options screen: the map (also `?scale`, 1.25× by default, after a restart), and the panel, the buttons and the engine's menus, conversations and the shop (also `?controls`, 1.5× by default, at once) ([decision](decisions/2026-12-31-controls-size-apart-from-the-map.md), [`?scale`](decisions/2026-12-13-scale-parameter.md), [the first setting](decisions/2026-12-14-scale-setting-on-options-screen.md)).
- **Full screen** as a switch on the options screen, to hide the iPad's bar with the clock ([decision](decisions/2026-12-29-full-screen-on-the-ipad.md)).
- **The bottom panel over the map**, so the battlefield fills the window ([decision](decisions/2026-12-20-panel-over-the-map.md)). It is in the bottom right corner with the buttons above it; an arrow moves both to the top right, flush with the edge, and back ([decision](decisions/2026-12-29-dock-right-messages-lifted.md)).
- **The selected merc's inventory** comes up by itself. With several mercs selected, their portraits are above the buttons, the leader's in gold; a tap on one gives that merc the lead and keeps the group ([decision](decisions/2026-12-29-dock-right-messages-lifted.md)).
- **The engine's messages** ("hears a noise from the northwest") stay readable: above the panel and the buttons, and also while zoomed in ([decision](decisions/2026-12-29-dock-right-messages-lifted.md)).
- **A margin beside the strategic map** for the page's buttons, so they no longer cover its frame ([decision](decisions/2026-12-29-dock-right-messages-lifted.md)).
- **Placing the mercs before a battle** fills the window, without our controls, which used to cover its buttons ([decision](decisions/2026-12-31-placing-screen-without-our-controls.md)).
- **Side panel on wide screens** (the iPhone): the merc panel beside the battlefield ([decision](decisions/2026-12-15-side-panel-on-wide-screens.md)). Each piece is cut between the panel's frames, and the team panel is recognised by the game state, so it is never cut like the inventory.
- **Zoom slider** at the battlefield's right edge, right above the buttons and portraits ([placement](decisions/2026-12-29-controls-beside-the-panel.md)), stepless and animated, instead of a pinch ([decision](decisions/2026-12-20-zoom-buttons.md)). During a conversation, and outside combat while someone speaks with subtitles on, the view zooms out so the speech is visible; not for the short calls in combat.
- **The canvas's clip box** takes the window's size, so the picture fits after an app switch ([decision](decisions/2026-12-20-clip-box-from-window-size.md)).
- **A Play button after loading** (iOS needs a touch before sound), and a closing screen instead of a restart when the game quits ([decision](decisions/2026-12-20-play-button-and-no-restart-on-quit.md)).
- **Sound comes back** after an app switch, also on a touch ([decision](decisions/2026-12-20-resume-audio-after-app-switch.md)).
- **Music from other apps** plays along with the game instead of stopping. In return, the game is silent when the device is set to silent ([decision](decisions/2026-12-30-music-from-other-apps.md)).
- **The music volume starts at 0** in a new installation (engine patch 0014, [decision](decisions/2026-12-20-music-volume-starts-at-zero.md)).
- **The volume sliders** stay where the finger lets them go (engine patch 0028, [decision](decisions/2026-12-29-sliders-and-escape-fixes.md)).

## Touch controls

All in [controls.js](play/controls.js), on top of Stracciatella's touch mode, through synthetic mouse and keyboard events ([decision](decisions/2026-12-13-touch-input-through-synthetic-mouse.md), [live reload](decisions/2026-12-13-controls-js-live-reload.md)).

| Gesture | Does |
|---|---|
| Tap | selects a merc, anywhere on the figure ([decision](decisions/2026-12-29-finger-finds-the-figure.md)), or shows the target of a move or an action |
| Second tap on the same tile | does it: walk there, open the door, get into the vehicle, talk, cut the fence with wire cutters in action mode, also right after the first tap ([decision](decisions/2026-12-20-no-touch-menu.md), [action targets](decisions/2026-12-13-double-tap-runs.md)) |
| Double tap | the mercs run there, in real time and in turn-based combat; crouched and prone mercs keep their stance ([decision](decisions/2026-12-13-double-tap-runs.md)) |
| Tap on an enemy | the crosshair with a small menu: Do (shoot), Aim, Mode; from a roof also on an enemy on the ground, and the other way round, without Level; a grenade also goes to the empty ground or roof that is seen there; "Aim at: Level shown" on the options screen, or the switch with the crosshair under the one for the exits, turns this off ([decision](decisions/2026-12-30-shoot-at-the-other-level.md)) |
| Long press (0.2 s) | on the selected merc: the movement menu, or he bandages himself when he bleeds and holds a first aid kit; on another merc of ours: bandage him with a first aid kit in hand, else his assignment menu; with a tool in hand on a spot that fits it: use it at once (wire cutters on a fence, tool kit or gas can on a vehicle; not weapons); on a door, container, switch or items: use the hand, so it opens and closes doors; on a vehicle: all selected mercs get in ([decision](decisions/2026-12-20-long-press-on-the-battlefield.md)) |
| Drag | draws the selection rubber band, from where the finger landed, without a flash of the move cursor before it ([decision](decisions/2026-12-13-drag-draws-rubber-band.md)) |
| Two fingers drag | scrolls the map, also while it is still moving from the swipe before ([decision](decisions/2026-12-31-second-swipe-while-the-map-scrolls.md)) |
| Long press on an item of the sector inventory (strategic map) | its details, as in a merc's inventory; before, it closed the view ([decision](decisions/2026-12-31-details-in-the-sector-inventory.md)) |
| Two-finger tap | the next tap is a right click, held as long as the finger rests; then taps are left clicks again ([decision](decisions/2026-12-29-right-click-and-original-controls.md)) |

- **When the game stutters**, taps, long presses, right clicks and rubber bands still do what was meant ([decision](decisions/2026-12-29-touches-wait-for-engine-frames.md)).
- **The look of the game's own panel** for our controls over the battlefield and beside the map: rusty metal, pixel icons, the letters of the game's own fonts, and buttons as big as the game's (27 pixels). While a finger rests on a button, its name stands above it. All our other screens have the same look: loading, ZIP, update, options, log, savegames and the guide, with headings in a pixel font of our own ([decision](decisions/2026-12-30-pixel-look.md)).
- **A button bar** at the panel, in groups that wrap instead of covering each other: Save and Load, the engine's keys (below), the stances, Left/Right and Esc ([decision](decisions/2026-12-29-dock-right-messages-lifted.md)). The buttons touch, and where they fit they are one row ([decision](decisions/2026-12-29-buttons-without-gaps.md)).
- **Buttons for the engine's keys**: Level (roof or ground), Next (merc), Burst, Enemy (look at the next one), Done (end the turn), and Solo, which keeps only the active merc selected ([decision](decisions/2026-12-29-dock-right-messages-lifted.md)).
- **Left/Right and Esc buttons**: which mouse button the next tap is, and Escape. On the options screen, "Touch: Original" switches to Stracciatella's own touch controls ([decision](decisions/2026-12-29-right-click-and-original-controls.md)).
- **Stance and stealth buttons** for the selected mercs: stand, crouch, prone and sneak, like the keys S, C, P and Z ([decision](decisions/2026-12-20-stance-buttons.md)). Sneaking makes a running merc walk (engine patch 0019).
- **The ways out of the sector as icons**, on request: a button with a door, under the guide's book, shows map edges, ladders, mines and caves with where they lead. A tap brings the view there, sends the selected mercs, and once they are there opens the menu to leave. Vehicles have them as well: "Get in", and with somebody in it "Get out" and "Drive", which opens the map to choose where it goes ([decision](decisions/2026-12-30-exit-icons.md)).
- **Muted mercs are named** above the button bar, with a button that lets them speak again ([decision](decisions/2026-12-29-silent-mercs.md)).
- **The engine's touch menu beside the finger**, with bigger buttons, drawn on top (engine patches 0004 and 0010, [decision](decisions/2026-12-13-touch-menu-at-finger-needs-engine-build.md)).
- **A keyboard button** on the screens with text fields (laptop, save names), since iOS shows no keyboard otherwise ([decision](decisions/2026-12-13-ios-keyboard-button.md)).
- **On the desktop**, the map stops scrolling when the mouse leaves the page.

## The in-game guide

- **An overlay** over the game, opened with the book at the top right, at the place the player is in: the player's own strategic map with hints per sector, and pages for the laptop, the shop and topics ([decision](decisions/2026-12-19-guide-overlay.md)). On the strategic map it opens at the sector selected there, and the numbers on the book are that sector's ([decision](decisions/2026-12-31-guide-follows-the-selected-sector.md)). The game waits while it is open (engine patch 0050, [decision](decisions/2026-12-31-the-game-waits-while-the-guide-is-open.md)). Tixa and Orta stay out of it until they are found in the game being played ([decision](decisions/2026-12-31-hidden-places-by-the-savegame.md)).
- **Hints with spoiler levels**, grouped by category, "Open all" and "Always show full contents"; the hints are written from rated sources ([walkthrough/](walkthrough/), [decision](decisions/2026-12-15-walkthroughs-in-game-idea.md)).
- **How-to topics**: paying money into the account, repairs, finding and disarming mines and traps, locks and fences, healing, step by step ([decision](decisions/2026-12-29-how-to-topics-in-the-guide.md)).
- **Hints on the battlefield**: the hints for the sector as a list that folds away, top left. Where a hint names somebody who is there, a button brings the view to them ([decision](decisions/2026-12-29-tips-on-the-battlefield.md)).
- **Jump to an item**: while the items are marked, a list of them, top left; a tap goes to where one lies. The guide's item list has the same button ([decision](decisions/2026-12-29-jump-to-items.md)).
- **Obscure hints**: the fast way to the end and oddities as topics, more at the places themselves ([decision](decisions/2026-12-29-obscure-tips.md)).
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
| 0041 | Fix: the SirTech/TopWare splash is as large as the main menu, no longer larger than the screen ([decision](decisions/2026-12-19-small-engine-fixes.md)) |
| 0042 | Fix: "Continue" on the main menu wakes up when the first savegame is imported ([decision](decisions/2026-12-13-savegame-export-import.md)) |
| 0043 | No cursor before the page's rubber band; a mouse and Stracciatella's own controls keep theirs ([decision](decisions/2026-12-13-drag-draws-rubber-band.md)) |
| 0044 | An enemy on the other level is a target too: from a roof to the ground and up, with the mouse as well; a throw goes to the ground or the roof seen at the pointer; a call for the page's option that turns this off ([decision](decisions/2026-12-30-shoot-at-the-other-level.md)) |
| 0045 | The ways out of a sector and the vehicles in the game state, and a call that goes there, leaves, gets in or out, or opens the map to drive off; fixes: on the first underground level a map edge can be left without the whole squad beside it, and whoever is selected stays selected when others leave by the map ([decision](decisions/2026-12-30-exit-icons.md)) |
| 0046 | Fix: a click right after a load no longer counts as the second half of a double click, which lost a right click and made the merc run after a left one ([decision](decisions/2026-12-30-shoot-at-the-other-level.md)) |
| 0047 | A finger resting on an item of the sector inventory shows its details, as a copy to look at, instead of closing the view ([decision](decisions/2026-12-31-details-in-the-sector-inventory.md)) |
| 0048 | The menus and boxes on the battlefield and in the shop in the game state, with their places in the frame, so the page can show them bigger ([decision](decisions/2026-12-31-controls-size-apart-from-the-map.md)) |
| 0049 | Placing the mercs before a battle is a screen of its own for the page, which used to cover its buttons ([decision](decisions/2026-12-31-placing-screen-without-our-controls.md)) |
| 0050 | Time without frames does not count: behind the open guide, or after a change to another app, the automatic battle no longer jumps ahead ([decision](decisions/2026-12-31-the-game-waits-while-the-guide-is-open.md)) |
| 0051 | Fix: a save on the save screen no longer marks Tixa, Orta and the SAM sites as found, which put them all on the map after loading ([decision](decisions/2026-12-31-hidden-places-by-the-savegame.md)) |
| 0052 | Fix: quick load works after a visit to the save screen; it did nothing until the load screen had been open ([decision](decisions/2026-12-20-quick-save-buttons.md)) |

## Debugging and tests

- **`?dev`** reloads `controls.js`, `guide.js` and `guide.json` live while the game runs ([decision](decisions/2026-12-13-controls-js-live-reload.md)); `?engine=<hash>` starts another engine build ([engine/README.md](engine/README.md)).
- **The engine log** on the options screen, with a Copy button ([decision](decisions/2026-12-14-engine-log-on-options-screen.md)).
- **A flight recorder** for the 15 s hangs in turn-based combat, shown after the engine log, also from the run before a reload ([decision](decisions/2026-12-20-flight-recorder.md)). It also notes how long each tap and long press on the battlefield rested, to check the long press's 0.2 s ([decision](decisions/2026-12-29-tap-durations-in-flight-recorder.md)).
- **The Mac's server** no longer hands out its key, its own source, or the savegame backup's folder ([decision](decisions/2026-12-31-the-macs-server-keeps-its-secrets.md)).
- **A list to tick off** for what only the iPad and the iPhone can show ([tests/on-the-device.md](tests/on-the-device.md)).
- **Regression tests** in the browser and for the server, run before engine changes ([tests/README.md](tests/README.md), [decision](decisions/2026-12-19-regression-tests-before-engine-changes.md)).
- **An Android emulator** for features that are done ([decision](decisions/2026-12-29-android-emulator-tests.md)).
- **A headless Chrome** that runs the regression tests (`node tests/run.mjs`) and drives the game for checks and screenshots ([decision](decisions/2026-12-29-headless-chrome-for-the-tests.md)).
- **Test savegames** for known situations (a wounded merc, a roof, the shop), built with the game's own test keys ([decision](decisions/2026-12-29-savegames-from-test-keys.md)).
