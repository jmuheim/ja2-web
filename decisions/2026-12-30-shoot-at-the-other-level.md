# Shoot and throw from a roof to the ground, and up, without changing the level first

- **Status:** implemented (engine patch 0044), checked in the headless Chrome, iPad test pending
- **Date:** 2026-12-30
- **Extends:** [A finger finds our mercs by their figure](2026-12-29-finger-finds-the-figure.md)

## Context

With a merc on a roof, the player had to press Level (Tab) before shooting at an enemy on the street (user, 2026-12-30). The engine looked for whoever is under the pointer only on the level shown, and a shot went to that level, not to the target's. A tap on the enemy set a move target, a click said "no path".

Only the Enemy button (E) changed the level by itself, and left it changed.

## Decision

**The level stays, only the target may be on the other one.**

- **Who is found:** nobody on the level shown is under the pointer, but the figure of a visible enemy on the other level is: he is the target (`FindSoldierAtPointer` in `Soldier_Find.cc`).
- **Where it goes:** the shot, the throw and the check for a free line of fire take the target's level.
- **Both ways,** from a roof down and from the ground up, with a finger and with the mouse.
- **Only with a gun or something to throw in hand.** Fists, knives and tools do not reach the other level.
- **A throw at an empty place goes to what the player sees at the pointer** (user, 2026-12-30: first down to the ground, then also up to a roof). The mark, the action points, the throw and the second tap that confirms it all take that tile. Only in action mode, with a grenade, a mortar or a launcher in hand.
  - **Looking at the roofs:** the ground there, or the roof where there is one.
  - **Looking at the ground:** a flat roof that is drawn there. Once one of ours has looked into a room, the engine leaves its roof away: the player sees the room, and the throw goes into it.
- **An option on the options screen** (user, 2026-12-30): "Aim at: Both levels" (at first) or "Level shown", which turns all of this off, as in the original. The page remembers it (`ja2_aim`) and tells the engine (`ja2_aim_any_level`), at once.
- **The same as a switch on the battlefield** (user, 2026-12-30: "like showing the exits"): a crosshair with an arrow up and down, under the switch for [the exits](2026-12-30-exit-icons.md) (`play/page/exits.js`). Gold means both levels. It is not there in mines and basements, where nothing changes.

A roof is drawn 50 px above its tile, and with the roofs shown the whole picture lies 50 px lower. So the pointer's own tile is not the one whose ground or roof is seen there. The engine keeps both: `guiCurrentCursorGridNo` as before, and `guiOtherLevelAtCursorGridNo`, which `GetTileAtPointer` takes for such a throw. Before, a throw from the roof view went to the pointer's own tile at the height of a roof, 50 px below the place tapped.

**What it costs:** a blind throw into a room nobody has looked into, such as through a window from afar, now goes onto its roof. With the mouse, Shift held still means the room. With a finger, "Level shown" does, or a look into the room first: through an open door, or from right beside a window.

**Level is still needed for:**

- **An enemy in a house, seen from a roof.** He shows through the roof, but a tap there means the roof, which a merc can walk on.
- **A throw at ground that a house hides,** looking at the roofs: its wall or its roof is at the pointer.
- **A throw onto the roof of a house that has been looked into:** the roof is not drawn there.
- **A shot at an empty tile of the other level.**
- **A burst dragged over several tiles** (mouse only): all its tiles are on the level shown.

Shift held means the tile under the pointer, as before. In mines and basements nothing changes. Nobody can stand on a gabled roof, so a throw there still goes to the ground below.

## Alternatives

- **Change the level with the tap:** the picture moves by 50 px, so the enemy is no longer under the finger. After the shot the level would be the ground's, while the merc still stands on the roof.
- **A tap on a house always means its roof,** also when the roof is not drawn: a throw into a room that is seen would then need Level, and that is the more common one.
- **Shots at empty ground too:** hardly anybody shoots there, and the roof view would no longer mean the roof for guns.
- **Everybody on the other level, not only enemies:** a tap on a roof would then mean the merc or civilian behind it more often than the roof.

## Checked

Headless Chrome, 1194×834 and 1180×706, a battle in C13, Cliff on a flat roof and an enemy on the street:

- **Down, finger and mouse:** the crosshair, the shot menu, Do. With the test key "the next hit kills", 4 of 4 first shots killed him, as many as with the old engine and Level.
- **Down, a burst** (Mode or B): it hits him, as with the old engine and Level.
- **Down, a grenade:** it lands beside him and wounds him.
- **Down, a grenade at the empty street, finger and mouse:** it goes to the tile that the ground view names at the same place, on the ground, and explodes there. In a battle too, beside the enemy, who falls. Behind the house and at its foot as well; on the roof it stays the roof, on the house's wall as before.
- **Up, a grenade at a roof that is drawn, finger and mouse,** from the ground beside the house: it goes to the tile that the roof view names at the same place, on the roof, and explodes where a throw with Level does. Into the room beside it, whose roof is not drawn: its floor. With "Level shown" and with Shift held: the ground, as in the original.
- **Up, a shot, finger and mouse:** the enemy on the roof, Cliff on the street. He is hit. The enemy was put there by a test build, as the game has no key for it.
- **No target:** with a first aid kit in hand, with Shift held, and an enemy in the house under Cliff.

New regression tests "on the roof: a tap on an enemy on the street ...", "on the roof: a grenade goes to the ground seen ..." and "on the ground: a grenade goes onto a roof that is seen ..." with the new savegames `c13-enemy-below.sav`, `c13-grenade-on-the-roof.sav` and `c13-grenade-beside-the-house.sav`; each fails without its change, and each also checks "Level shown". For the grenades `ja2_diag` tells where a merc's last shot or throw went (`target`, `targetLevel`). All 178 regression tests pass, and the choice of the option is still there after a restart. Not checked: throwing knives, mortar, rocket launcher, and a real roof battle.

## Found on the way: two older bugs, one fixed

**Fixed (engine patch 0046; user, 2026-12-30): after a quick load, a click could count as the second half of a double click.** A right click was lost then: a two-finger tap and a tap did not change to action mode. A single left click with the mouse made the merc run.

- **Cause:** the engine told double clicks by the game's clock (`GetJA2Clock`). A savegame holds that clock, so a load puts it back, but the time of the last click stayed. A click within 300 ms of game time after the last one from before the load was a double click. That happens to whoever loads the same save again and does the same again, as the tests do.
- **Fix:** the three mouse buttons take the real clock (`GetClock`), as the taps and the rest of the mouse already did (`Real_Time_Input.cc`).
- **Checked:** the same save loaded again and again, a right click by finger 1.5 s after each load: 5 of 9 lost before, none of 9 now. A left click at the time of the last one: the merc ran in 3 of 3, now he walks. Without a load none of 88 right clicks was lost; one of 22 was in an earlier count, its cause is not known.
- **Regression test** "a right click after a quick load counts ...": it puts the click at the time of the last one, and fails with the engine before. The grenade tests no longer repeat a lost click.

**Open: when the game draws slowly, a tap on an enemy can set a move target instead of aiming**, if a move target was shown before. This is older than this change: the engine before does it too, with an enemy on the level shown.

- **Cause, as far as tested:** from a move target the engine needs about three frames to get to aiming. `controls.js` lets the finger go after 50 ms and at least two frames, too early below about 60 frames a second.
- **How often:** with seven browsers at once on a Mac, about half of the taps. Without a move target before, none in these tests.
- **More frames per tap are not the answer alone:** with three, 14 of 72 taps still missed. With four, 3 of 144 did, but quick taps on two mercs close together no longer selected the second one.
- **The regression test** closes the move target with Esc first. With four to six browsers at once it still failed in 2 of 15 runs, with the engine before patch 0046 as well; in the full run it passes.
