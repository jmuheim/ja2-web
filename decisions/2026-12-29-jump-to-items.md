# A list of the marked items, and a jump to each

- **Status:** implemented (`guide.js`, engine patch 0037), tests pass, iPad and iPhone test pending
- **Date:** 2026-12-29
- **Extends:** [Tips on the battlefield, people shown in place, and item marks with names](2026-12-29-tips-on-the-battlefield.md)

## Context

The marks say what lies where, but only for the part of the sector on the screen. Asked for by the user on 2026-12-29: a jump there, as with the people in the tips.

## Decision

- **On the battlefield:** while the items are marked, a second button stands beside the tips, "11 items". It opens a list in place of the tips: what the marks are about, that is, the traps and everything not seen yet, in the marks' order and colours. A tap on a row brings the view there; a ring with the name marks the place for six seconds.
- **In the guide:** every row of "Items" for the sector the player is in has the "Show" button the people have, the items already seen too.
- **The same thing at several places** is one row, and each tap goes on to the next place ("2 of 3").
- **The list stays open**, so one can go from item to item. It folds away by itself where the map's edge stops the view and the item would lie under the list.
- **What is found or picked up leaves the list.** The engine reports how many are left (`itemsLeft`), and the page reads the list anew only when that changes.
- **It needs the live game data switched on**, like the marks: the list says where things lie that nobody has found yet.

A tip that names an item has no such button. The tips are in English and the items have the names of the player's game (German here), so a name in a tip finds nothing. It would need the item's number in the guide's data.

## Found on the way

On a phone, with live data on, the map's legend was wider than the map and left the guide's text a strip of 80 px. It is now as wide as the map and can be moved sideways.

## Alternatives

- **A tap on a mark's label:** only reaches what is on the screen already, and takes taps from the battlefield.
- **Arrows for the previous and the next item:** quick for a tour, but one cannot pick; the list does both.
