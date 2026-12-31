# The guide opens at the sector selected on the strategic map, and a tapped sector stays

- **Status:** implemented; tests pass, checked in the headless Chrome, iPad and iPhone test pending
- **Date:** 2026-12-31
- **Extends:** [The in-game guide](2026-12-19-guide-overlay.md)

## Context

"Can one no longer tap a sector on the strategic map and see its hints? Now I only see those of the sector I am in" (user, 2026-12-31). There were two causes:

- **A bug:** a sector tapped on the guide's map jumped back to the one the team is in. The engine reports its state whenever something in it changes, also with every step of a merc and every minute of the game clock, and an open guide took each report for a newly loaded sector. With a merc walking the tapped sector was gone at once, with everybody standing still after a few seconds. Only while the game was paused did it stay.
- **Never built:** the guide took no notice of the sector selected on the game's own strategic map. It opened at the sector loaded last, and the numbers on the book were those of that sector.

## Decision

- **An open guide moves on its own only when another sector is loaded.** Otherwise the sector the player tapped stays.
- **On the strategic map the book is about the sector selected there:** the guide opens at it, and the numbers on the book are its numbers. "You are here" stays with the team.
- **Everywhere else nothing changes:** on the battlefield it is the loaded sector.

## How

`guide.js`: `loaded()` ignores a sector that is loaded already; `sectorHere()` gives the sector for the book, from `mapSel` in the game state, which the engine has reported since the first version of that state. No engine change.

## Limits

`mapSel` has no level. The sector the team is in keeps its level (the team in A10, level 1: the guide opens there). Any other sector opens at the surface, also while the map shows a level below ground; the guide's own buttons lead down. For later, see [known bugs](2026-12-31-known-bugs.md).

## Alternatives

- **Report the level as well:** needs an engine build, for one tap less in the few sectors with something below ground. Put off, not dropped (user, 2026-12-31).
- **Take over the selection the other way round,** so that a tap in the guide selects the sector on the game's map: nobody asked for it, and the selection there also decides whose inventory and which movement the map shows.

## Checked

`suite-guide.js` has a test for each of the two. In the running game, on the battlefield with a merc walking (55 reports in 4 seconds): before, the tapped sector was gone at once, now it stays. On the iPad's and the iPhone's size: A9, E8 and G9 selected on the map, with the numbers and the guide following, and back to the battlefield.
