# Jagged Alliance 2 for iPad and iPhone

Play it in the browser: optimised for touch, works offline, and provides a built-in walkthrough with hints. You need your own copy of the game.

**Play it at https://ja2.josh.ch**

![A finger taps on an iPad with a street fight in Drassen: a grenade throws a soldier back while the squad holds the bar.](play/shots/battle-ipad.jpg)

**Thank you ♥** Kudos to [Virtastic](https://virtastic.app/) (who brought Jagged Alliance 2 to the browser with [ja2-web](https://github.com/Virtastic/ja2-web)), and to the team of [JA2 Stracciatella](https://ja2-stracciatella.github.io/) (whose engine runs it). They did the groundwork, I only built on it.

This is a fork of ja2-web. The original is made for Chrome on a computer, this version for touch.

## Touch controls

| Gesture | What it does |
|---|---|
| Tap | Selects a merc, or shows where a move or an action would go |
| Tap again on the same spot | Does it: walk there, open the door, talk |
| Double tap | Runs there |
| Tap on an enemy | Opens the shot menu: Do, Aim, Mode |
| Long press | Uses what fits: opens a door, cuts a fence, bandages a merc, gets into a vehicle |
| Move one finger | Selects multiple mercs |
| Move two fingers | Moves the map |
| Tap with two fingers | Makes the next tap a right click |

There are buttons for stance, burst, end of turn, quick save and more, and a slider to zoom. On an iPhone the merc's panel moves to the side, so the battlefield keeps its height:

![The game on an iPhone: the battlefield on the left, the merc's panel on the right.](play/shots/iphone.jpg)

## A walkthrough built in

The guide opens over the game, on your own map and at the place you are in. It has hints for the towns, quests and secret places. Each hint gives away only a little at first, and more when you tap again, so you decide how much you learn. It is optional: you choose the kinds of hints, or switch them off.

Don't have the manual at hand? You will find explanations for many game features there, too.

![The guide: the map of Arulco with a dot for every place with hints, and the hints for Drassen airport.](play/shots/guide.jpg)

If you want to see everything, switch on live game data to see who is where, who can be recruited, and how many enemies wait in each sector. You also see which items lie around, marked on the battlefield.

| Enemies, people and items on the map | Items marked on the battlefield |
|---|---|
| ![The map with the number of enemies in each sector.](play/shots/live-map.jpg) | ![Drassen with the items marked and listed.](play/shots/items.jpg) |

## Offline, with your own copy

Make a ZIP of your Jagged Alliance 2 folder and choose it once. It is unpacked on your device and never uploaded. From then on the game starts without the ZIP and without a network.

![The page that asks for the ZIP and explains how to make one.](play/shots/zip.jpg)

Only the original game runs, in any language. Wildfire, Unfinished Business and big mods are not yet supported.

## And also

- **Savegames** can be exported and imported. On a server of your own they are backed up after every save, and you can play on from another device.
- **Less memory:** the big archives are read from storage when they are needed, so the game fits on an iPad.
- **The engine** has 40 changes of our own, many of them bug fixes.

[CHANGES.md](CHANGES.md) lists everything.

## When the original is the better choice

On a computer with a mouse (and if you are not interested in the walkthrough), [the original](https://ja2.virtastic.app) may already fit all your needs.

## Playing it

Open https://ja2.josh.ch in Safari on your iPad or iPhone, add it to the home screen, and start the game from there before you choose the ZIP: the app on the home screen keeps its own files.

Android devices should work, too, but have been less thoroughly tested.

## Running it yourself

1. Build the engine with `engine/build.sh`, after a one-time setup ([engine/README.md](engine/README.md)).
2. Start the server with `python3 play/server.py` and open http://localhost:8795.
3. Choose the ZIP of your game. For several devices of your own you can put the game on the server instead, as a [data package](decisions/2026-12-13-game-data-as-hosted-package.md).

An iPad or iPhone needs the page over HTTPS: [through Tailscale](decisions/2026-12-13-host-from-mac-via-tailscale.md) or [in your own Wi-Fi](decisions/2026-12-15-iphone-over-lan-https.md).

## For developers

[CLAUDE.md](CLAUDE.md) explains how the code is organised, [decisions/](decisions/README.md) why things are the way they are, and [tests/README.md](tests/README.md) how to test. Please report problems with this version [here](https://github.com/jmuheim/ja2-web/issues), not to Virtastic: this fork is not affiliated with them.

## Licence

GPL-3.0-or-later, like ja2-web and JA2 Stracciatella. The game itself is not included, and Jagged Alliance is a trademark of its owners. The screenshots show the German edition.

---

[The original's README](ORIGINAL-README.md)
