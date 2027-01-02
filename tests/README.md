# Tests

Regression tests for the web layer and its seams with the engine. They answer one question: does everything that worked still work, after a change to the web layer or a new engine build? See [decisions/2026-12-19-regression-tests-before-engine-changes.md](../decisions/2026-12-19-regression-tests-before-engine-changes.md).

What only a real device can show is a list to go through by hand: [on-the-device.md](on-the-device.md).

## Running

```sh
node tests/run.mjs                  # everything, in the headless Chrome (Node 22.12 or newer)
node tests/run.mjs --only '^phone'  # sessions and tests whose "session: name" matches
node tests/run.mjs --engine <hash>  # another engine
python3 -m unittest tests/test_server.py
node --test tests/test_sw.mjs
node --test tests/test_zip.mjs       # headless Chrome, half a minute
node --test tests/test_update.mjs    # headless Chrome, a quarter of a minute
node --test tests/test_saves.mjs     # headless Chrome, half a minute
JA2_SITE=1 node --test tests/test_zip.mjs   # the same against the public site, behind the Apache of macOS
```

`run.mjs` starts the test server when none is running, runs several sessions at a time, each in a browser of its own, and prints the failures. A full run takes about two minutes. Set it up once as in [the decision](../decisions/2026-12-29-headless-chrome-for-the-tests.md).

In a normal tab, or on the iPad: start `tests/serve.sh` (test instance of `play/server.py` on port 8797), then open http://localhost:8797/tests/run.html?auto. The page shows the results, stores them in `tests/out/results/` (`latest.json` and one file per run), and sets its title to `PASS` or `FAIL`. `tests/results.py` prints the last run.

| Parameter | |
|---|---|
| `?engine=<hash>` | the engine under test, from `play/e/<hash>/` (default: the one in `play/e/default`) |
| `?ref=<hash>` | the engine whose frames are the reference (default `459a8a0c854c`, the default engine) |
| `?only=<regex>` | only tests whose `session: name` matches, e.g. `only=^phone` |
| `?auto` | start at once |
| `?keep` | leave the last session's game running, reachable as `window.__game` |

There a full run takes a few minutes, and the tab must stay visible: Chrome stops drawing in hidden tabs.

## Why a test page and a test server

- **A normal tab:** when the suites were written, Claude's sandbox kept a headless Chrome from starting, so they run in a tab, started through the Chrome extension, or by hand. The page also runs on the iPad. Since 2026-12-29 `run.mjs` opens the same page in [a headless Chrome](../decisions/2026-12-29-headless-chrome-for-the-tests.md); `drive.mjs` is for single scripts.
- **Port 8797 is another origin** than the game on 8795: its own IndexedDB, service worker and localStorage. The tests never see or change the saves of the game on this Mac.
- **Its savegame backup is `tests/out/saves`**, seeded by `serve.sh` from `play/ja2-saves-backup/` with the saves in `saves.txt`. Uploads to the backup are answered by the harness and never sent, so even that folder only changes when `serve.sh` seeds it.

## What is tested

| Suite | Runs | Covers |
|---|---|---|
| `suite-engine.js` | the game in an iframe, 1024×768 desktop and 734×393 phone with touch | boot, the calls out of the engine (`__ja2SetScreen`, `__ja2Sync`, `onGameReady`), the pump, data package and the archives read on demand, version line, audio, service worker, the splash, savegame export and import with the question before it replaces one, "Continue" after the first import, the options screen with scale, the list of releases, log and full screen, loading a save with mouse and with taps, strategic map and tactical screen, the guide's sector from the map reads, the side panel (painted, a tap in the column reaches the engine), the panel over the map and its arrow, one merc's inventory, the avatars of several mercs, the engine's messages above whatever covers their corner, no overlaps between the page's controls, the panel and the map (`checkOverlaps`, on the iPad's and the iPhone's size, a long, low phone and an iPad on end), two fingers scrolling the battlefield, also twice in a row, and a finger left over from another gesture, the Play button (the tests start with `?autoplay`), Quit showing "Game ended" and Play again reloading, Restart loading the quick save, a new game whose hidden places stay hidden after a save on the save screen, and the quick load after it, incomplete savegames, muted mercs, tips on the battlefield and the person they name, the list of the marked items and the jump to one, the button bar, the portraits and the zoom slider without gaps, the body's right edge in the side panel, the team panel shown whole, taps and long presses on a merc's figure, bandaging, a roof, a shot from it at an enemy on the street, a grenade from it to the street and from the ground onto a roof or into a room, the option for that, a right click after a quick load, talking and the shop; doors, the vehicle, the right click, the details of an item in the sector inventory, the volume sliders and the original touch controls; the exit icons: the switch, where they stand, into the mine and out again by taps, into the ice cream truck and out of it, one driving off while the others stay; the sizes of the map and the controls: what a new player gets, another size at once, and the enlarged menus (movement, shot, message box, conversation, shop) with the engine's picture and taps that reach it; placing the mercs before a battle: it fills the window without our controls, and works with taps |
| `suite-controls.js` | `controls.js` on `controls-stub.html` | which events each gesture hands to SDL: tap, drag, double tap (not on a shot's or an action's target), long press, two-finger tap (right click) and pan, a second swipe while the map still scrolls, a finger left over from another one's gesture, the Left/Right and Esc buttons, the engine's keys as buttons, the button bar and the zoom slider clear of the panel, the original controls, touches forwarded by the panel, keyboard button, wheel, mouse leaving the window, `destroy()` |
| `suite-guide.js` | `guide.js` on `guide-stub.html` | where the button shows, where the overlay opens, map keys from file names, tip groups, spoiler levels, Open all and full contents, categories, hidden places, badges, shortcut key, keys kept from the game, item marks with names, tips on the battlefield, the list of items and the jump to them |
| `test_server.py` | a copy of `server.py` in a temporary folder | COOP/COEP/CORP and caching headers, Range requests, the savegame backup (newest wins, history), the test output, and what is never served: the TLS key, `.env`, the backup's folder, lists of folders |
| `test_sw.mjs` | `sw.js` in Node with a simulated server, cache and clock | the page's files as one set: broken, slow and incomplete updates, starts without network, a new engine that is not cached yet, no game data on the device, two tabs, a restarted worker, `?live`, the site root; a new release that waits for the player's yes, and the form of `releases.json`; old engines that leave the cache |
| `test_update.mjs` | the page in the headless Chrome with a `server.py` of its own on a free port, with the data package | a new release on the server: the question on the loading screen, "Not now", a late yes on the options screen, "Update", which also removes an old engine, and no question after Restart |
| `test_saves.mjs` | the page in the headless Chrome with a `server.py` of its own on a free port, with the data package and without the backup | the savegames in the browser's storage: the page left while they are being read, a storage that fails once or for good, the question then and both answers, the database made by `settings.html` |
| `test_zip.mjs` | the page in the headless Chrome with a `server.py` of its own on a free port, with and without the data package | the player's own game from a ZIP: wrong and damaged ZIPs, too little storage, Cancel, an import that breaks off, the language, the start with every file as in the package, starts without network, a savegame, a second window that leaves the savegames alone, a second import, the change between ZIP and package. With `JA2_SITE=1` (`apache.mjs`): the public site as `deploy/uberspace/deploy.sh` builds it, its headers, and that it asks for no savegames |

## Reference frames

The harness copies frames from the engine's own upload (`texSubImage2D` of the whole framebuffer), not from the screen. Each frame is stored as `tests/out/frames/<engine>/<name>.png` and compared with the reference engine's frame of the same name; differing pixels are marked in `<name>.diff.png`. Menus must match to 0.1 %, the battle screens to a few percent (blinking, animations).

The frames are game art: `tests/out/` is not in git. To make new references, run the suite with the `?ref` engine (by default the default engine). The prebuilt v1.0.4 engine `657728f4e689` was removed on 2026-12-20; to compare with it, copy `e/657728f4e689/` from the original's v1.0.4 release to `play/e/`.

Before a frame the mouse moves to (40, 40): the engine only draws when something changes, and closer than 15 px to an edge it scrolls the map.

## The test saves

They are listed in `saves.txt`; `serve.sh` seeds the test backup from `tests/saves/` (frozen copies) or else from `play/ja2-saves-backup/`. Neither is in git.

`2026-12-22t12-52-08z-wire-cutters.sav` (in `tests/saves/`, the player's quick save of 2026-12-22, 13:52): day 1, Drassen airport (B13) in real time, Mud66 selected with wire cutters in hand at the airport fence. It loads on the tactical screen. The session "tablet 1180x706, touch, wire cutters" uses it: a long press on the fence cuts it, the movement menu's action button keeps action mode and two quick taps on the fence cut it. It finds the fence by trying the tiles around Mud66, and copies the save to `QuickSave.sav` so a quick load brings the fence back.

`c13-bar-door.sav` (`tests/saves/`): Drassen (C13) in real time, Hitman beside the bar, whose door is unlocked. The door's tile is found from Cliff's place on the screen; open and closed are told apart by its pixels.

`f12-ice-cream-truck.sav` (`tests/saves/`): F12 in real time, Mud66, Cliff and Hamous on foot beside the ice cream truck. One gets in with two taps, all three with a long press. The four sessions "several mercs and messages" use it too: a rubber band around the three.

`c13-wounded.sav`, `c13-on-the-roof.sav`, `c13-at-the-counter.sav` (`tests/saves/`): built from `c13-bar-door.sav` with the game's own test keys by `make-saves.mjs` ([decision](../decisions/2026-12-29-savegames-from-test-keys.md)). Cliff is selected in all three: beside the bleeding Hitman with the first aid kit in his hand, on a flat roof, and in front of Herve in the bar. The session "tablet 1180x706, touch, wounded, roof, talk and shop" uses them. To make them again, or a new one: start `serve.sh`, run `node tests/make-saves.mjs [name]`, copy the file to `tests/out/saves/` and add new ones to `saves.txt`.

`c13-enemy-below.sav` (`tests/saves/`): from the same script, for the same session. A battle, our turn: Cliff at the edge of the flat roof, an enemy on the street below. The test knows the enemy's place from Cliff's (`ENEMY_BELOW`), and nothing moves until the player acts.

`c13-grenade-on-the-roof.sav` (`tests/saves/`): from the same script, for the same session. Hitman, selected, on that roof in real time, with his hand grenade in the hand.

`c13-grenade-beside-the-house.sav` (`tests/saves/`): from the same script, for the same session. Hitman with that grenade on the ground beside a house, the roofs not shown. The house's large room has been looked into, so its roof is not drawn; the small one at the right still has its roof. The test knows both places from his (`HOUSE`).

`d13-at-the-mine.sav` (`tests/saves/`): from the same script. Drassen mine (D13) in real time, the squad beside the mine's mouth, no enemies left: one of them used to find the squad after a while, and the battle locked the interface. The two sessions "..., touch, exits" use it. The two sessions "..., touch, placing the mercs" go from there to the missiles in D15, where there are always enemies, with the test keys on the strategic map (Ctrl and "iguana", then Ctrl+T on the sector).

`2026-12-13t21-31-37z-start.sav`: day 1, Drassen airport (B13), five mercs, the player's turn in a battle. Nothing moves until the player acts, which keeps the frames comparable. It was saved on the strategic map and loads there; Escape goes to the tactical screen. The tests remove every other save from the test origin first, so it is the only slot on the load screen.

## Pitfalls found while writing them

- A quick load of a save in the same sector leaves the old game state in place for a moment: wait for something that differs (nobody in the truck).
- What a saved setting shows (the music slider) differs between a fresh browser and a used one: `frameDiff`'s `ignore` leaves such places out of a frame.
- On the options screen Escape leaves on key-down, and the main menu then quits on key-up: one Escape quits the game. The tests use the Done button.
- The load screen fades in after it reports itself; clicks during the fade are lost. `waitScreen` waits until the raw screen calls (fades 13, message boxes 14) have settled.
- `page/hosts.js` runs `controls.js` while the page is still loading its scripts, possibly before the harness makes the frame a touch device; the harness runs it again after boot.
- `offsetParent` is `null` for `position:fixed` elements; `shown()` looks at the client rects instead.
- The German edition shows a SirTech/TopWare splash over the whole frame while the engine already reports the main menu. The main menu frame test waits until the left edge (outside the 640x480 menu) is black.
- Most sessions run with the map and the controls at 1×, because they are written in the game's own pixels: `harness.js` adds that to the address. `sizes: 'default'` in a session's options leaves both as a new player gets them; the sessions about the layout and the exits do that, with the pixel density of an iPad or an iPhone (`dpr`).
- The runner page shares its origin with the game frame. A session that breaks off can leave settings behind (`ja2_dock`, `ja2_scale`, `ja2_controls`); `run.html` removes them before each session boots.
- A reference frame only makes sense from an engine that has the feature: the reference engine `0e09913446df` is older than the panel over the map and the inventory that comes up by itself, so that session compares no frames.
- A change of the framebuffer's size (such as `PANEL_ROWS`) makes a stored reference frame useless ("640x618 vs 640x598"): run that session once with `--engine 0e09913446df` to store it anew.
- A test that fails only now and then can point at a real fault: "a long press on the truck with three selected" did, more often the busier the computer, until engine patch 0031. Repeat such a test with several games at once before calling it a flaky one, and let the old build run beside the new one (`--engine`).
- The Mac's Chrome runs smoothly, so a gesture that fails only in slow frames passes here. In the stub, `stalled = true` stops the engine's frames and `frame()` runs one ([decision](../decisions/2026-12-29-touches-wait-for-engine-frames.md)).
- `run.mjs --only` leaves out the tests before the one named; some need them (they load the save).
- **An incomplete savegame in `tests/out/saves` reaches every session**, since each fresh browser pulls the whole folder; engines before patch 0032 then stop at every start.
- In a conversation the first tap on a button may only cut the speech short; tap until the state changes. The speech bubbles also cover parts of the shop.
- A merc's place in the game state is 10 px below the middle of the tile. A tap exactly there falls on the border to the next tile; the tests aim higher.
- A scripted `click()` carries no user activation, so Chrome keeps the audio context suspended; the Play test checks that the tap asks for `resume()`.
