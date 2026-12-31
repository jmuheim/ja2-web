# Known bugs, for later

- **Status:** open list. Read it before fixing bugs. Add what is found but not fixed, and take out what is fixed (its own decision or `CHANGES.md` says so then)
- **Date:** 2026-12-31
- **Asked for by:** the user, about the first one

The bugs from "Old engines never leave the device" on were found on 2026-12-31 by reading the whole project through, not by playing. Each says how sure it is: none of those still here was reproduced. Four of that list are fixed since: [savegames deleted by a flush that came too early](2026-12-31-no-flush-before-the-savegames-are-read.md), [the public site that loaded all its files again at every start](2026-12-29-page-files-as-one-set.md), [the Mac's server that handed out its key](2026-12-31-the-macs-server-keeps-its-secrets.md), and [item names cut off on the iPad and the iPhone](2026-12-29-tips-on-the-battlefield.md).

## The team panel stays instead of the inventory when somebody speaks on entering a sector

- **What happens:** the selected merc's inventory normally comes up by itself. After the mercs are placed before a battle ("Done"), the team panel sometimes stays, until another merc is selected.
- **When:** somebody starts to speak in the same moment in which the first merc is selected. Ira does so in D15. Seen on 2026-12-31 in one of two runs with the mercs placed by hand, in none of two with "Spread".
- **Why:** `panelCtl` in `play/controls.js` does not ask for the inventory while somebody talks (`st.talking`), which is [on purpose](2026-12-29-dock-right-messages-lifted.md). But it still notes the merc as seen (`lastSel = sel`), so it does not ask after the speech either. It depends on whether the engine reports the selection a frame before the speech, or both at once.
- **Way to fix it:** leave `lastSel` as it is while somebody talks, so that the inventory comes up when the speech ends. A player who opens the team panel by hand during the speech must keep it.
- **To see it:** the way to D15 is in `suite-engine.js`, sessions "placing the mercs". After "Done", watch `panel`, `talking` and the selected merc in `window.__ja2GameState`.

## An exit's button on the zoom slider for a moment

- **What happens:** the test "some in the vehicle, some on foot: each goes their own way" (`suite-engine.js`, tablet 1194x834, exits) fails now and then: "ja2-zoom × F13". Once in a full run with build `01e2938ebae0`, once in two runs with `e8d51cb6995e`, once in four with `e3580ead7893`.
- **Why, most likely:** `play/page/exits.js` hears `ja2state` and `ja2view` before `play/controls.js` does, because it adds its listeners when the page loads and `controls.js` is fetched later (the test harness even runs it once more). So on the same event the exits' buttons are placed clear of the slider's old place, and only then `controls.js` moves the slider and the bar: when the other panel comes up, by 20 rows. Nothing places the buttons again until the next event or the 1 s timer of `exits.js`; the test looks after 0.8 s. The order is read from the code, the failure was not reproduced with it. The hints on the battlefield (`placeField` in `play/guide.js`) read the same places too early in the same way.
- **Way to fix it:** let the three events only ask for an update, and do it once in the next `requestAnimationFrame`, after all listeners. Not longer waits in the test: they would hide it.

## A test that selects two mercs instead of three, now and then

- **What happens:** "no cursor flashes before a rubber band …" (`suite-engine.js`, tablet 1180x706, doors) sometimes ends with "three selected with it too: 2 ≠ 3": the band drawn with the mouse, right after the one drawn with a finger, gets two of the three. Several times on 2026-12-30 with three builds, once in a full run with `f88c7e8b9bf4`; then three of three runs passed with that build, and two of two with `e3580ead7893`.
- **Why:** not known. Whether a player with a mouse can lose somebody that way is open, too.
- **To look at first:** where the three stand when the second band is drawn, and whether the first one left somebody on the way.

## The overview map's edge under our buttons

- **What happens:** on an iPad with the map at 1.5×, the button bar and the hints cover a little of the overview map (a right click on the radar map, or Insert).
- **Why:** the engine draws it 640×320 in the middle of its frame and reports the battlefield. The panel belongs to it, so it cannot simply be shown like [the screen for placing the mercs](2026-12-31-placing-screen-without-our-controls.md).

## The guide opens at the surface while the strategic map shows a level below ground

- **What happens:** with a level below ground on the strategic map and a sector selected there, the guide [opens at that sector](2026-12-31-guide-follows-the-selected-sector.md), but at its surface, and the numbers on the book are the surface's. "B1" in the guide leads down. The other way round, the sector the team is in always opens at the team's level, also while the map shows another one.
- **Why:** the engine reports only the selected sector (`mapSel` in `source-ja2/src/game/WebState.cc`), not the level the map shows.
- **Way to fix it:** report the level as well (`sSelMap.z`, e.g. as `mapLevel`), and let `sectorHere` in `play/guide.js` make the key from both. Needs an engine build, so best together with another change to the engine.

## Two windows that both run write over each other's savegames

- **What happens, as read:** with the data package of the Mac's server the game can run in two windows of one browser. Every 15 s each makes the browser's storage equal to its own memory, so a save made in one is deleted or replaced by the other, and the window that writes last wins. The public site is not concerned: the player's own ZIP opens in one window only, and the second one [writes nothing](2026-12-31-no-flush-before-the-savegames-are-read.md).
- **How bad:** the backup on the Mac gets the saves of both windows and keeps the versions it replaces.
- **Way to fix it:** only one window writes (Web Locks), and the other says so.

## Old engines never leave the device

- **What happens:** every engine build a player has started stays in the browser's cache for good, 13.7 MB each (`ja2.wasm`, `ja2.data`, `ja2.js`, unpacked). Seven builds went online from 2026-12-29 to 2026-12-31. It counts against the storage the player's own game from a ZIP needs.
- **Why:** `cacheFirst` in `play/sw.js` stores `e/<hash>/` and nothing removes it; only `?nosw` empties the cache.
- **Way to fix it:** in `changeSets`, after the sets to keep are chosen, remove the engines no kept set names.

## A short drag is a click: the mercs walk at once, or shoot

- **What happens, as read:** a finger that slides a little and makes no rubber band ends as a left click where it landed. In real time the mercs walk there at once (a tap only shows the target); on an enemy it is a shot.
- **Why:** `startDrag` in `play/controls.js` calls it a drag after 10 CSS pixels and then always sends hover, press and release. The engine draws a band only in move mode, in real time, and once the pointer is more than 10 pixels of its frame from the press (`Real_Time_Input.cc`); anything else is a click. With the map at 1.25× the gap is 10 to 12.5 CSS pixels, zoomed in to 2.5× up to about 31.
- **How sure:** the page's side is read and certain, what the engine does with it is read but not tried. To try: real time, zoomed in all the way, slide about 15 pixels on open ground; then the same on an enemy.
- **Way to fix it:** press only when the game state's `uiMode` is a move mode after the hover, and only once the finger is more than 10 pixels of the frame away; a finger that lifts before sends nothing.

## Two fingers on the map while it is still scrolling do nothing, and the fingers left over reach the engine

- **What happens, as read:** after a brisk two-finger swipe the map goes on scrolling for a few hundred milliseconds. A second swipe that starts in that time is dropped as a whole. When the first of its fingers lifts, the other finger's moves and its lift reach SDL, which never saw it land.
- **Why:** on a `touchstart`, `play/controls.js` asks `scroller.active()` before it counts the fingers, and makes the gesture a `wait`, which refuses a second finger. And `if (!g) return;` lets every later event of a refused finger through once the gesture is over. What SDL does with a finger it does not know was not looked up (its source is not in the repository); it may take it as a tap.
- **Way to fix it:** count the fingers first, and let a `wait` that comes from scrolling become a pan when a second finger lands. Swallow the events of fingers nobody started a gesture with.

## The guide's map can show the loading screen

- **What happens, as read:** after going from the strategic map into a sector that has to be loaded, the guide's Map tab can show its grid over a piece of the loading picture, until the player is on the strategic map again, also after a reload.
- **Why:** `mapCopy` in `play/guide.js` copies the frame every half second while `__ja2Screen` is the map. The sector loads inside the map screen's frame, and the page learns of the new screen only at the end of that pump, so the black screen and the loading picture count as the map.
- **How sure:** read on both sides, not tried. To try: on the map, enter a sector that is not loaded, then open the guide's Map tab.
- **Way to fix it:** copy only from the timer, never inside the upload; and when the reported sector changes while the screen is the map, stop copying until another screen has been seen.

## The zoom comes back only half when two mercs speak one after the other

- **What happens, as read:** the view zooms out while somebody speaks and back afterwards. When the next quote starts while it is gliding back (0.2 s), the half-way view is taken as the one to return to.
- **Why:** `speech` in `play/controls.js` saves `zm.get()` whenever `talking` begins, also in the middle of its own glide.
- **Way to fix it:** keep the glide's target and use it as the saved view; perhaps wait a moment after a quote before zooming back.

## The start page with an older look

- **What happens, as read:** the start page and the privacy page come from the network, but `page/pixels.js` and `page/letters.js` for them come from the set of files the game last started with. After a release that changes them together (version 7 did), a player who has not updated yet, or said "Not now", sees the new page with the old scripts; an icon the old `pixels.js` does not know stops the ones after it.
- **Why:** `pageFile` in `play/sw.js` answers every file that is in the current set from the set, whoever asks.
- **Way to fix it:** load the two with `?live` in `launcher.html` and `privacy.html`.

## The start page's pictures are loaded whole at every visit

- **What happens:** for somebody who has started the game once, every visit of the start page downloads its pictures again, 1.5 MB, instead of five answers "not changed".
- **Why:** what is not in the set goes through `networkFirst` in `play/sw.js`, which asks past the browser's cache (`no-store`) and stores the answer. The favicon and the manifest take the same way at every start.
- **Way to fix it:** leave `/shots/` and `/icons/` to the browser.

## Whether the game goes on while the page is hidden is chance

- **What happens, as read:** the pump in `play/page/engine.js` looks at `document.hidden` only right after a frame. Hidden while a `requestAnimationFrame` is waiting (most of the time), the game stands still until the page is shown. Hidden in the few milliseconds of the frame itself, a timer takes over and the game runs on, in real time, unseen.
- **Way to fix it:** decide for one. Standing still is what happens nearly always, and what the flight recorder assumes.

## "Last session: CRASHED" after an ordinary end

- **What happens, as read:** the loading screen's line says so whenever `ja2_alive` is still set. It is removed on `pagehide` and on Quit only. A web app on the home screen that goes to the background gets no `pagehide`; when iOS drops it later, or the player swipes it away, the next start reports a crash.
- **Way to fix it:** remove the mark when the page is hidden and set it when it is shown again.

## The main menu reads every savegame at every frame

- **What happens, as read:** while the main menu is shown, the engine lists the savegame folder and opens every savegame in it, at every frame: `buildState` in `source-ja2/src/game/WebState.cc` asks `canQuickLoad()`, which on the main menu is `AreThereAnySavedGameFiles()`. With an incomplete savegame in the folder, each frame also writes a warning: to the console, to `ja2.log`, and to the flight recorder, whose 2500 events are then overwritten in under a minute.
- **Who needs it:** nobody. The page shows Save and Load only on the battlefield and the map.
- **Way to fix it:** no scan on the main menu in `buildState`; and `MainMenuScreen.cc`, which looks for the first savegame while "Continue" is off, at most every quarter of a second. Needs an engine build.

## An exit remembers across sectors that the squad was sent to it

- **What happens, as read:** the first tap on a map edge sends the mercs who are behind, the second one opens the menu. `gExitSent` in `source-ja2/src/game/WebExits.cc` is only cleared when the menu opens, and the edges have the same numbers in every sector. So after a load, or in the next sector, the first tap on that edge can open the menu at once.
- **Way to fix it:** clear it where the exits of a sector are thrown away, and on a load. With the next engine build.

## Tests that cannot fail, and what they leave behind

- **A run that breaks off leaves its browser's profile** in `/private/tmp/claude-501/chr`, with the data package in it: 58 of them were 30 GB on 2026-12-31 (deleted). `tests/browser.mjs` removes a profile only in `close()`. Way to fix it: remove old ones before a new one is made, and on `exit` and the signals.
- **A full run takes four minutes**, not "about two" as `tests/README.md` and `CLAUDE.md` say: 3:55 for the last one. A call with a limit of two minutes cuts it off, which is a likely source of those profiles.
- **An error of the page fails no test:** `seriousErrors` in `tests/suite-engine.js` only counts the engine's (pump, abort, out of memory). An uncaught error in `controls.js`, `guide.js` or `page/*.js` becomes a note that `run.mjs` does not print.
- **A frame without a reference passes** (`tests/harness.js`, "no reference frame"). The reference engine `0e09913446df` is no longer in `play/e/`; its frames are only in `tests/out/frames/`, which is not in git.
- **Tests that leave when the engine lacks a call** (`if (typeof M._ja2_world_report !== 'function') return t.note(…)`, five of them): they are from the time of the v1.0.4 engine. A build that loses the call passes.
- **"the engine runs on"** (`g.frameCount > f0 || !g.win.__pumpErrors`) is true for an engine that stands still.
- **A test that ran out of time goes on tapping** in the game while the next ones run (`run.html`, `Promise.race`), so one failure shows as many.
- **`play/test-issues.mjs`, `test-finddata.mjs` and `test-checklist.mjs`**, the original's, stop with a TypeError since the page is in files by topic: they cut functions out of `index.html`.
