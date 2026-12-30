# Left and right click, an Esc button, and the original controls as an option

- **Status:** implemented (`controls.js`, `index.html`, engine patch 0027, build `19ab4a98e8be`; patch 0031, build `ddf72b274a39`); all regression tests pass in the headless Chrome; iPad test pending
- **Date:** 2026-12-29
- **Supersedes:** [Two-finger tap closes the touch menu](2026-12-14-two-finger-tap-closes-touch-menu.md) (Escape is a button now)
- **Extends:** [Long press on the battlefield](2026-12-20-long-press-on-the-battlefield.md), [No touch menu for moves](2026-12-20-no-touch-menu.md)

## Context

After several days on the iPad the user found the gestures promising, but feared more dead ends: a door could not be closed, and getting into a vehicle was nearly impossible (one merc after several tries, the others never). The idea: a gesture that switches taps between the left and the right mouse button, which covers everything a mouse can do, an Esc button, back to the left button after each right click, and an option for Stracciatella's own controls.

## Decision

1. **A tap with two fingers switches the next tap to the right button** and says so at the fingers ("Right click", "Left click"). The button "Left"/"Right" at the bottom left does the same and always shows which one is on. The right button stays down as long as the finger rests, so "right button held" works too. After one right click, taps are left clicks again. It works on the battlefield, the merc panel, the strategic map and in the shop.
2. **An Esc button** below it. It took over from the two-finger tap.
3. **The gestures stay** as shortcuts, and the missing ones were added, because right click and menu take three or four steps where one press is enough:
   - Long press on a door, container, switch or items: the hand is used there. It opens and closes doors.
   - Long press, or two taps, on a vehicle: the selected merc gets in; with several selected, all of them.
4. **Options screen, "Touch": Gestures or Original.** "Original" brings back Stracciatella's menu (Do, Run, Item, Aim, Mode, X) for every tap and hides the right-click button; Esc stays. The choice is kept in `localStorage` (`ja2_touch`). What still differs from the engine of v1.0.4, and why it stays: [compared with the original](2026-12-30-compared-with-the-original-engine.md).

What the right click does is the engine's business, as with a mouse: on the ground move or action mode, in action mode with a target one more aim step, held the movement menu, held on a merc his assignment menu, on an item its description.

## Why doors and vehicles failed

- **Closing a door:** the engine opens the door menu for it, whose other icons are all disabled and 20 px small. With a finger it closes at once now (`CloseOpenableStruct`).
- **Getting in, one merc:** a tap on a vehicle was a move to its tile. `touchTarget` says `vehicle` now, and the second tap boards.
- **Getting in, several:** all walk to the same tile beside the vehicle. The first gets in, the ones who find the tile taken give up. `SendWaitingBoarders()` sends them again, every 400 ms and up to 10 times, in real time only, and not when the merc got another order. At first the selected merc was not on that list, so he stayed outside for good when another one reached the tile before him, mostly when the game stuttered; since patch 0031 he is sent again like the others.

## Details

- After a tap the engine pins the pointer to the target. A mouse event now releases it, so a right click acts where it points.
- The merc panel over the map is its own canvas and forwards touches with the mark `panel`. `controls.js` ignores the originals and never takes the forwarded ones for the battlefield. At first it told them by their identifier (from 1000000 on), which broke every gesture on the iPad: iOS starts counting at a random number, often above a billion ([reports](https://github.com/pixijs/pixijs/issues/2130)) or [below zero](https://github.com/labelle-toolkit/labelle-bgfx/issues/187), so drag and double tap went to the engine as raw touches, except when the number happened to be negative. Chrome counts from 0, so no test noticed. The tests use large numbers now.
- A tap on a vehicle in which somebody sits selects the vehicle. To add a merc, use the long press.

## Alternatives

- **A double tap to switch the button:** what the first note said; the user meant two fingers. A double tap is "run there" already.
- **Two fingers stay Escape, the right click only on a button:** a way to the button and back for every right click.
- **Only left and right click, no gestures:** complete, but slow for doors, bandaging and stances.

## Checked

In the headless Chrome: doors in real time and in combat (also without enough action points: nothing happens but the engine's message), a fridge, the truck with one and with three mercs, the fence with wire cutters by right click, the item description, both held menus, the map screen, the original controls and back.

Patch 0031, the truck with three mercs and five games at once, both builds side by side: with `c8d8a7339d72` the selected merc stayed outside in 4 of 8 runs, with `ddf72b274a39` in none of 12.

Bandaging by right click and the shop: checked later that day in the headless Chrome, both work ([savegames for it](2026-12-29-savegames-from-test-keys.md)). Not checked: the iPad and the iPhone.

## Known limits

- On the bottom left the buttons cover the engine's messages ("not enough action points"). The next step, the new layout of all buttons, takes care of it.
