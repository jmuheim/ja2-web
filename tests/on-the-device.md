# To try on the iPad and the iPhone

What works in the headless Chrome but nobody has looked at on a real device yet. [The decisions](../decisions/README.md) call it "iPad test pending". Written on 2026-12-31, for version 14 and what comes after it.

Go through it in any order, a group at a time. Tick what works. For the rest the number is enough ("C4: nothing happens"), with a screenshot if there is something to see. When a check is done, its decision gets a new status and the line leaves this list.

Everything is meant for the iPad, unless it says iPhone.

## A. First, five minutes

- [ ] **A1** Start the game and say yes to the update. Your savegames are all still there. ([why](../decisions/2026-12-31-no-flush-before-the-savegames-are-read.md))
- [ ] **A2** Mark the items of a sector (guide, "Live game data", "Mark on screen"). No name ends in "…", apart from very long ones. ([why](../decisions/2026-12-29-tips-on-the-battlefield.md))
- [ ] **A3** In real time, zoom in all the way, and slide a finger about 15 pixels over open ground, a few millimetres. **Do the mercs walk there at once?** They should not. This is a [bug found by reading](../decisions/2026-12-31-known-bugs.md), and your answer decides whether it gets fixed next.
- [ ] **A4** With the Mac's server now, on the public site from the version after 14 on: let a merc walk a long way and open the guide. Read for a minute, then close it. He is where he was, and walks on. ([why](../decisions/2026-12-31-the-game-waits-while-the-guide-is-open.md))

## B. Starting, updating, savegames

- [ ] **B1** The start page (https://ja2.josh.ch): the first picture is on an iPad with a hand, all pictures are there, nothing is cut off. Also on the iPhone. ([start page](../decisions/2026-12-29-start-page-and-readme-of-our-own.md), [picture](../decisions/2026-12-31-ipad-and-hand-around-the-picture.md))
- [ ] **B2** At the next update choose "Not now": the old version starts. On the options screen "Update" waits for you. ([why](../decisions/2026-12-30-whats-new-and-ask-before-an-update.md))
- [ ] **B3** In flight mode the game starts and plays. ([why](../decisions/2026-12-29-page-files-as-one-set.md))
- [ ] **B4** After loading, one tap on Play starts the game, and its sound comes from the first moment. ([why](../decisions/2026-12-20-play-button-and-no-restart-on-quit.md))
- [ ] **B5** Quit on the main menu: "Game ended" stays, nothing starts again by itself. "Play again" does.
- [ ] **B6** Load the page again three times, also after other apps have run. It starts every time. ([why](../decisions/2026-12-20-engine-memory-maximum.md))
- [ ] **B7** Play, go to other apps for a few minutes, come back and save. No red bar, and the savegame is there after a new start. ([why](../decisions/2026-12-20-reopen-savegame-database.md))
- [ ] **B8** Save and Load at the panel: "Load" asks first, then loads the quick save. From the version after 14 on also right after a save on the game's own save screen (Options, Save). ([why](../decisions/2026-12-20-quick-save-buttons.md))
- [ ] **B9** With the Mac's server: quick save on the iPad, start the game on the iPhone. Its load screen has "QuickSave (iPad)". ([why](../decisions/2026-12-29-savegames-on-several-devices.md))
- [ ] **B10** iPhone: lock the screen while the game data loads, wait half a minute, unlock. The download goes on by itself. ([why](../decisions/2026-12-15-resume-download-and-watch-start.md))
- [ ] **B11** The icon on the home screen and in the browser's tab is the game's. ([why](../decisions/2026-12-14-ja2-icon.md))

## C. On the battlefield, in real time

- [ ] **C1** A tap on a merc's chest or head selects him, not only one at his feet. Tap several one after the other: each one answers. ([figure](../decisions/2026-12-29-finger-finds-the-figure.md), [answers](../decisions/2026-12-29-silent-mercs.md))
- [ ] **C2** One tap on the ground shows the target, a second one on the same spot sends him there. A quick double tap makes him run. Does it feel like one gesture? ([second tap](../decisions/2026-12-20-no-touch-menu.md), [running](../decisions/2026-12-13-double-tap-runs.md))
- [ ] **C3** Sneaking makes a running merc walk.
- [ ] **C4** Draw a rubber band round several mercs, also with the finger ending on the panel or beyond the map's edge. It closes every time. Their portraits are above the buttons, and a tap on one gives him the lead. ([band](../decisions/2026-12-13-drag-draws-rubber-band.md), [portraits](../decisions/2026-12-29-dock-right-messages-lifted.md))
- [ ] **C5** Hold a finger: on the selected merc for the movement menu, on another one for his assignments, on a door to open it, with wire cutters in hand on a fence to cut it. Is 0.2 seconds right, or does a normal tap turn into it? ([why](../decisions/2026-12-20-long-press-on-the-battlefield.md))
- [ ] **C6** Hold a finger on a bleeding merc, with a first aid kit in the hand of the selected one. He is bandaged.
- [ ] **C7** Movement menu, action button, then two taps on a fence with wire cutters in hand. She cuts it. ([why](../decisions/2026-12-22-movement-menu-action-keeps-action-mode.md))
- [ ] **C8** Tap with two fingers, then once with one: that one is a right click. The button "Esc" closes menus. ([why](../decisions/2026-12-29-right-click-and-original-controls.md))
- [ ] **C9** The zoom slider: fine steps are possible with the thumb, and it covers nothing you need. When somebody talks to you, the view zooms out and back again. ([why](../decisions/2026-12-20-zoom-buttons.md))
- [ ] **C10** The door button under the book shows the ways out of the sector. A tap shows one, the next one sends the mercs, and there the menu to leave opens. With a vehicle: get in, drive, get out. ([why](../decisions/2026-12-30-exit-icons.md))
- [ ] **C11** From version 16 on: swipe with two fingers a few times, quickly one after the other. The map moves with every swipe, and no merc gets a target or walks off. ([why](../decisions/2026-12-31-second-swipe-while-the-map-scrolls.md))

## D. In a battle

- [ ] **D1** Before a battle, placing the mercs fills the screen, and "Done" can be tapped. ([why](../decisions/2026-12-31-placing-screen-without-our-controls.md))
- [ ] **D2** From a roof, tap an enemy on the street, then "Do". He shoots, without "Level". The same up from the street, and with a grenade. ([why](../decisions/2026-12-30-shoot-at-the-other-level.md))
- [ ] **D3** The clock cursor goes away by itself after the enemy's turn. If the game ever stands still, a bar offers "Restart and load the quick save". Did you see it, and was it right? ([why](../decisions/2026-12-29-clock-cursor-freeze.md))
- [ ] **D4** Messages such as "hears a noise from the northwest" are readable, also zoomed in. ([why](../decisions/2026-12-29-dock-right-messages-lifted.md))
- [ ] **D5** In a big battle that stutters, taps still do what you meant. ([why](../decisions/2026-12-29-touches-wait-for-engine-frames.md))

## E. Map, options, shop

- [ ] **E1** In a sector's inventory on the map, rest a finger on an item. Its details open, and the inventory stays. ([why](../decisions/2026-12-31-details-in-the-sector-inventory.md))
- [ ] **E2** On the options screen, change "Controls". Panel, buttons and menus change at once, the map does not. The buttons are big enough for your finger, above all on the iPhone. ([size](../decisions/2026-12-31-controls-size-apart-from-the-map.md), [look](../decisions/2026-12-30-pixel-look.md))
- [ ] **E3** The letters on our buttons and headings are the game's, or look like them. They come from a font the page makes itself, tried in Chrome only.
- [ ] **E4** Drag a volume slider: it stays where you let go. ([why](../decisions/2026-12-29-sliders-and-escape-fixes.md))
- [ ] **E5** "Full screen" on the options screen. Is the switch there in the home screen app? Does the bar with the clock go? Does a swipe down leave it, and what does the system's close button cover? ([why](../decisions/2026-12-29-full-screen-on-the-ipad.md))
- [ ] **E6** "Log" on the options screen opens, and "Copy" works. ([why](../decisions/2026-12-14-engine-log-on-options-screen.md))
- [ ] **E7** Talk to a shopkeeper, buy and sell something. The enlarged shop takes your taps where they land.

## F. The guide

- [ ] **F1** On the strategic map, select another sector and open the guide. It opens there, and the numbers on the book are that sector's. ([why](../decisions/2026-12-31-guide-follows-the-selected-sector.md))
- [ ] **F2** The map in the guide is your own strategic map, not a piece of a loading screen. To provoke that, go from the map into a sector you have not loaded yet, then open the guide's map. ([possible bug](../decisions/2026-12-31-known-bugs.md))
- [ ] **F3** The hints at the top left of the battlefield fold open and away. Where one names somebody who is there, a button shows him. ([why](../decisions/2026-12-29-tips-on-the-battlefield.md))
- [ ] **F4** With the items marked, tap one in the list. The view goes there. ([why](../decisions/2026-12-29-jump-to-items.md))
- [ ] **F5** With "Live game data" on, People, Quests, enemies and items are right for the game you are in. ([why](../decisions/2026-12-19-live-game-data-in-the-guide.md))
- [ ] **F6** In the laptop, open M.E.R.C. and Bobby Ray's, then the guide. It opens at that page. ([why](../decisions/2026-12-19-guide-overlay.md))
- [ ] **F7** Follow one of the how-to topics step by step, best the one about traps or repairs. The steps are right. ([why](../decisions/2026-12-29-how-to-topics-in-the-guide.md))
- [ ] **F8** From the version after 14 on: start a new game, save it on the game's own save screen and load it. Tixa (J9) and Orta (K4) are neither on the map nor in the guide. ([why](../decisions/2026-12-31-hidden-places-by-the-savegame.md))

## G. Sound, and other apps

- [ ] **G1** Music of another app plays along with the game, and you hear both. ([why](../decisions/2026-12-30-music-from-other-apps.md))
- [ ] **G2** Go to another app for one or two seconds and come back. Does the game still have sound? The same after some minutes. ([why](../decisions/2026-12-20-resume-audio-after-app-switch.md))
- [ ] **G3** After several changes to other apps the picture is whole, not half black. ([why](../decisions/2026-12-20-clip-box-from-window-size.md))
- [ ] **G4** German edition: texts and voices are German. ([why](../decisions/2026-12-20-german-edition.md))

## Left out

Decisions that say "pending" but have nothing to look at: the page in files by topic, the package in one buffer, the arrow pad that is gone, the flight recorder (only for the next hang), and the music volume, which starts at 0 in a new installation only.
