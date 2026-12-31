# Tips on the battlefield, people shown in place, and item marks with names

- **Status:** implemented (`guide.js`, engine patches 0034 and 0035), tests pass, iPad and iPhone test pending
- **Date:** 2026-12-29
- **Extends:** [The in-game guide](2026-12-19-guide-overlay.md), [Live game data in the guide](2026-12-19-live-game-data-in-the-guide.md)

## Context

Asked for by the user on 2026-12-29: the tips are good, but better right in the running game with controls of their own, "e.g. Martha misses her son, and a click scrolls to Martha". And the marks on the items should say what lies there.

## Decision

**Tips.** Top left on the battlefield stands a button with the number of tips for this sector. Below it there is one row per tip.

- A tap opens a tip level by level, as in the guide; the first tap shows no more than the first hint. One tip is open at a time.
- Only the categories switched on in the guide are there. The rest is counted in a button, "8 more in the guide", which opens the guide.
- It folds up in combat, and on a phone until the player opens it. It is gone while somebody talks: the engine writes their words in the same corner.
- "Tips on the battlefield" in the guide's Categories switches it off.

**People.** Where an open level names somebody who stands in this sector, a button with the name brings the view to them. A ring with the name marks them for six seconds. The same button is in the guide's own tips and, with live data, in "Who is here now".

- **It needs no live data switched on.** The tip already gave the name away and only an open level shows the button; who is in the sector is read for nothing else.
- **"(out of sight)"** stands behind the name when no merc sees the person: the ring then marks a place that looks empty.

**Item marks.** Each ring says what lies there: the name in the game's language, how many, a sum of money, and "+2" for more items on the same tile. A label that would cover a ring or another label moves to another side, or stays away until the player zooms in. Later the same day: [a list of them, and a jump to each](2026-12-29-jump-to-items.md).

The names are drawn in the game's small letters, as big as the controls (`--px`), since [the pixel look](2026-12-30-pixel-look.md). Until 2026-12-31 they were still measured in the system's font at 11 px, so on an iPad and an iPhone every longer name ended in "…" ("Desert Eagle" got 82 of the 115 px it needs). Now they are measured in the letters and the size they are drawn in, again when the size changes or the letters arrive, and their bar is as high as the letters.

## How

`ja2_look_at(profile, up)` scrolls the view; `up` lifts the person above the page's buttons on a phone. The game state has `look` (who, where in framebuffer px, seen or not), and `itemMarks` have `name`, `n`, `money` and `more`.

**Patch 0035:** with the roofs shown (Level) the engine draws everything one storey, 50 px, lower. Rings and item marks missed that and stood too high. Found with the first savegame on a roof.

## Alternatives

- **A mark over everybody a tip is about, all the time:** gives away where people are before the player asks.
- **All tips of the sector, whatever the category:** spoils, and fills the screen in the towns.
