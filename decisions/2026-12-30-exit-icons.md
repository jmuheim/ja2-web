# The ways out of a sector, and vehicles, as icons to tap, on request

- **Status:** implemented (`play/page/exits.js`, engine patch 0045), checked in the headless Chrome, iPad and iPhone test pending
- **Date:** 2026-12-30

## Context

Leaving a sector or a mine is hard when one does not know where to click, for example on the ladder out of a mine (user, 2026-12-30). The user asked for icons at such places, on request, that can be tapped, and later the same day for vehicles too, like the ice cream truck; then for one that opens the map to drive off, and asked what happens when only some get in.

The original shows an exit only while the pointer is on it: on the very tiles of a ladder or a mine's mouth, or on the last 15 px of the screen with the view at the map's edge. A finger has no pointer that wanders over the map, so nothing ever shows. Getting into a vehicle needs a tap on the vehicle itself, and getting out one on a small picture of a seat belt under the portrait.

## Decision

A round button with a door, under the guide's book, switches the icons on and off. It is off at first, and the browser remembers it.

**What is shown**

- **The edges of the map**, each with an arrow and the sector behind it ("C13").
- **Ladders, mines and caves**, with where they lead ("Level 1", "Surface"), a ring on the tile and a line to it.
- **Vehicles** the player may use: "Get in" for a selected merc on foot; "Get out" and "Drive" while somebody sits in it.
- **Out of view:** the icon is darker and stands at the border, on the side where the exit lies.
- **Only what the player may know:** an edge that is closed has no icon. Underground, and in rooms, an exit appears once its place has been seen.

**What a tap does**

| Situation | Tap |
|---|---|
| Out of view | brings the view there |
| In view, the mercs are far away | the selected mercs walk there |
| Near enough | the game's own menu, which asks who leaves |
| Part of the group is still behind | sends for them; the next tap opens the menu anyway |
| Too far away in a battle, on a roof, or not allowed | the game says why, in its own words |
| "Get in" | the selected mercs walk to the vehicle and get in, as many as it has seats for |
| "Get out" | everybody in it gets out, and they are one squad |
| "Drive" | the map opens, with the vehicle and its people already chosen: a tap on a sector, and one more to confirm, and it leaves |

In a battle nobody walks by a tap on an icon: every step costs action points, so the player chooses the way. Somebody who is near enough can leave as usual.

**Where the icons stand:** never under the panel, the button bar, the tips or the zoom slider, and those of ladders and mines not over the player's mercs, who gather there. They are hidden while the guide, a menu or a conversation is open.

## Vehicles

- **Which ones:** the ice cream truck and the Hummer, once the player may use them, with a free seat. Tanks are enemies only in this game; nobody can get into one. The helicopter is boarded on the map screen.
- **No map edges from inside a vehicle.** The game lets vehicles travel by the map screen only ("Vehicle can only travel between sectors"). An icon at the edge did harm in two ways when tried with the truck: sent across the battlefield, it kept an order it can never carry out; over an edge next to it, it drove off alone, and the people in it stayed behind. The engine refuses such a tap, too.
- **Some in the vehicle, some on foot:** only the selected mercs get in. For a selected merc on foot the edges stay, and the game's menu lets that merc or the squad on foot leave, without the vehicle. "Get out" and "Drive" are there whoever is selected: the key for the next merc stays among those on foot, so without them the way back into the truck was hard to find.
- **"Drive" does what a click on the merc's destination on the map does,** so the game's own checks and messages apply (no fuel, enemies in the sector, no road). It is not there in a battle, when nobody can leave by the map.
- **One squad after getting out.** The engine puts everybody who gets out into a squad of their own; for several at once that would split the group.
- **Unconscious people stay in it:** nobody could put them back.
- **A double tap does not undo itself:** "Get out" and "Drive" take no tap for 0.7 s after "Get in" has gone, as they may stand where it was.

## How it works

- The engine lists the exits in the game state (`exits`) while the page asks for them (`ja2_mark_exits`), and does what a tap means (`ja2_exit`), both in `WebExits.cc`.
- "Drive" (`OpenMapToTravel` in `MapScreen.cc`) remembers one of the passengers, opens the map, and there calls the handler of the destination column for that line.
- Whether somebody may leave is decided by the game's own check (`OKForSectorExit`), as for a click. It changes how the mercs move and searches paths, so it runs only for a tap, never for the list.
- A cave's mouth lies under the rock, and the engine never marks such tiles as seen. A seen tile within two tiles therefore counts as well.

## Two original bugs, fixed with it

On the first underground level a map edge could only be left when the whole squad stood near it. The travel time was looked up for levels deeper than 1 only (`gWorldSector.z > 1` in `OKForSectorExit`).

When somebody left the sector by the map screen, the game dropped the selection, even when somebody else was selected who stayed (`RemoveSoldierFromTacticalSector`). Back on the battlefield nobody was selected then, so there were no icons either. Now only the one who leaves is dropped.

## Alternatives

- **Always on:** four icons or more on every battlefield, for something needed once per sector.
- **A key in the button bar:** the bar would break into two rows on an iPad.
- **Icons that only show the place,** and the player taps the tile: the tile is small, and an edge still needs the last 15 px of the screen.
- **Leave at once, without the game's menu:** it asks whether one merc or the whole squad goes, which only the player knows.

## Checked

Headless Chrome, 1194×834, 734×393 and 1024×768, day 1 in Drassen: from C13 over the south edge to D13, into the mine and back to the surface, by taps on the icons only. Also zoomed in, on a roof, and with the guide open. The sessions "tablet 1194x834, touch, exits" and "phone 734x393, touch, exits" of the regression tests repeat it, with the savegame `d13-at-the-mine.sav`.

With the ice cream truck (F12): one merc and a group of three in and out, a tap on an edge from inside it. With one in the truck and two outside: the two leave over the north edge while the truck stays, and the other way round, the truck leaves for G12 while the two stay. The same two sessions repeat getting in and out, the refused edge and the truck that leaves alone.

Not tried: a sector with several ladders, leaving in the middle of a battle, the Hummer, and a vehicle in a battle. Whether the original's own arrow at the edge also lets the truck leave without its people is open; it uses the same code.
