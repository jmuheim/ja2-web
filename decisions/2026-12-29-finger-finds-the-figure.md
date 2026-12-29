# A finger finds our mercs by their figure, not by their tile

- **Status:** implemented (engine patch 0036), tests pass, iPad test pending
- **Date:** 2026-12-29
- **Extends:** [Long press on the battlefield](2026-12-20-long-press-on-the-battlefield.md)

## Context

The first try at bandaging with a long press (never tested before, no save had a wounded merc) did nothing when the finger was on the merc's chest. With the finger at his feet it worked.

The engine's rule (`FindSoldier`): enemies and civilians are under the pointer anywhere on their figure, our own mercs only on the tile they stand on, unless the option "Smart cursor" is on. It is off by default. With a mouse that is useful, because a merc does not hide the tiles behind him. A finger goes for the figure, and hit the tile behind it: a tap set a move target there instead of selecting the merc, a long press opened no menu and bandaged nobody.

## Decision

With touch, our mercs are found by their figure like everybody else, with two exceptions:

- **The selected merc's figure does not count for a plain tap.** He is selected already, and a step to the tile right behind him is common in combat. A long press does mean him anywhere on his figure.
- **In a long press, what stands on the tile under the finger goes before the menus:** a door, a container, a switch, items, a fence with the wire cutters in hand. A merc in front of a door would otherwise hide it. Bandaging goes before that.

The mouse, and with it our right click, keeps the engine's rule.

**The price:** the tile right behind another merc of ours cannot be chosen by a tap on his figure, only beside it. The same holds for enemies and civilians since ever.

## Alternatives

- **Turn "Smart cursor" on by default:** it is a setting of the player's, it would change the mouse too, and it has no exception for the selected merc.
- **Only for the long press:** bandaging would work, but a tap on the chest would still not select anybody.

## Checked

Headless Chrome, 1180×706 and 1194×834: taps at 12, 25 and 38 px above the tile select each of two mercs; a tap on the selected one still sets a target behind him; a long press on the chest bandages the wounded merc, opens the movement menu of the selected one, and still opens the door behind a merc. Bandaging by right click works too (action mode, then two taps on the wounded merc).
