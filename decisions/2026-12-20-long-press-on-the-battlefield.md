# Long press on the battlefield

- **Status:** implemented in engine patches 0012 and 0013 and `controls.js`; since 2026-12-22 a tool in hand is used at once (patch 0022, below), since 2026-12-29 also doors, containers and vehicles (patch 0027, below), and mercs are hit [by their whole figure](2026-12-29-finger-finds-the-figure.md) (patch 0036); the tests of 0013 not run yet (the user saves credits), iPad test pending
- **Date:** 2026-12-20
- **Changes:** the open question of [No arrow pad, no long press to center the map](2026-12-20-no-arrow-pad-no-long-press.md)

## Decision

Chosen by the user on 2026-12-20, the "combination": a finger that rests for 0.2 s on the battlefield is a long press. A ring shows that it is taken and the engine does what a long press means on that spot at once, with the finger still down. (First version: 0.5 s, acting at the lift. The first iPad test on 2026-12-20 found 0.5 s too long and the menu too late; the user suggested 100 ms. 200 ms was chosen because a plain tap lasts about 60-150 ms, so 100 ms would turn many taps into long presses. `LONG_MS` in `controls.js`.)

| On | Does |
|---|---|
| the selected merc, bleeding, with medical skill and a first aid kit in hand | bandages himself at once (engine patch 0017; the checks are those of a click in action mode) |
| the selected merc, otherwise | the movement menu: stand/walk, crouch, run, prone, look, action (by the item in hand), talk, hand. The one menu the desktop opens with the right button held on a spot without a merc of ours. |
| another merc of ours, first aid kit in hand | bandages him at once (the checks of a click in action mode: medical skill, a wound, action points) |
| another merc of ours, anything else in hand | his assignment menu (squad, doctor, patient, vehicle, repair, train), as the right button held on him opens it |
| anywhere else | a plain tap (the tap's target comes up). A shot keeps its menu ([No touch menu](2026-12-20-no-touch-menu.md)). (First version: tap and Do in one go, with the shoot-mode exception. The user did not need it; patch 0013.) |

Alternatives put to the user: always "Do in the current mode" (no assignment menu; bandaging takes two steps), or always "the item in hand" (a gun in the hand then makes nearly every long press a shot menu, and walking and doors would need a tap). The mix gives bandaging in one step and keeps a gun out of the way.

## How

- **Engine** (patch `0012`, `Touch_UI.cc`): `ja2_long_press()` arms it. `controls.js` calls it when `LONG_MS` is up, between the replayed down and a synthetic up of the tap (the real lift later only ends the gesture). `TacticalViewPortTouchCallback` asks `HandleTouchLongPressUp()` at the finger's up, before the tap's own handling; if the long press takes the up, the tap is dropped. Anywhere else the up stays a tap.
- **Movement menu:** the engine's own event `U_MOVEMENT_MENU`, set as `guiPendingOverrideEvent`. Its buttons and the area around it already react to fingers (`MSYS_CALLBACK_REASON_POINTER_UP`); a tap beside it closes it.
- **Assignment menu:** `PopupAssignmentMenuInTactical()` takes the merc under the pointer. The menu ignores the first click on its mask (the release of the right button on a desktop); the finger is up already, so the flag is cleared and one tap beside the menu closes it. The game state has a new field, `assignMenu`.
- **controls.js:** a 0.2 s timer on the held touch shows the ring and replays down, hook, up at once. (Since 2026-12-29 one frame later, and a lift counts from when it happened: [decision](2026-12-29-touches-wait-for-engine-frames.md).) The gesture then waits for the lift, so a finger that moves after it draws no rubber band (a finger that moves before 0.2 s does). A long press is no first tap of a double tap. An engine without the hook (build before `9fd7fc055a95`) treats it as a tap.

## Tests

- `suite-controls.js`: ring after 0.2 s and not before, down - hook - up while the finger rests and nothing at the lift, a press under 0.2 s stays a tap, no hook means a tap, move before 0.2 s draws the band and after it nothing.
- `suite-engine.js` (phone): the movement menu on the selected merc (`uiMode` 4) and a tap beside it closes it; the assignment menu on another merc; on open ground and with a gun in the action mode a long press is a plain tap (the touch menu comes up, no shot, the merc stays); there is no touch menu any more (patch 0013). The tests are rewritten but have not run yet.
- Bandaging with a first aid kit: tested since 2026-12-29 with a savegame made for it. It only worked with the finger at the merc's feet; since engine patch 0036 [the whole figure counts](2026-12-29-finger-finds-the-figure.md). Not tested on the iPad.

## 2026-12-22: a tool in hand is used at once

Asked for by the user ("whenever something usable is in the hand, a long press does it at once"), after the wire cutters needed the movement menu and two taps. Engine patch 0022 (`Touch_UI.cc`, `UseToolInHand`): a long press on a spot that fits the tool in the selected merc's hand does what a click in action mode and its confirmation do (`CA_MERC_SHOOT`): the merc walks there and uses it.

| In hand | On |
|---|---|
| wire cutters | a fence that can be cut |
| tool kit | a vehicle (or what else can be repaired) |
| gas can | a vehicle |
| jar | a corpse |
| tin can | a door |
| first aid kit | someone who is not one of ours (ours: as before) |

Weapons and explosives are left out on purpose: a long press must not fire, stab or throw without the shot's menu; a grenade in hand would otherwise be thrown by any long press on open ground. On a spot that does not fit the tool, the up stays a plain tap. Without enough action points nothing happens.

Tried in desktop Chrome with synthetic touch events on the user's quick save: a long press on the fence beside Mud66, she cut it ([screenshot](../screenshots/long-press-wire-cutters-cut-the-fence.png), not in git); a long press on open ground with the wire cutters stayed a tap (move target). The other tools are not tried. Tests: written for the wire cutters (`suite-engine.js`, session "tablet 1180x706, touch, wire cutters", on a frozen copy of the player's quick save in `tests/saves/`), not run yet: the user wants to save credits (2026-12-22).

## 2026-12-29: doors, containers and vehicles

Engine patch 0027: a long press on a door, container, switch or items uses the hand there, so it opens and closes doors; on a vehicle all selected mercs get in. The order is tool in hand, vehicle, hand, plain tap. See [Left and right click, an Esc button, and the original controls](2026-12-29-right-click-and-original-controls.md).

## Open

- Whether 0.2 s feels right on the iPad (100 ms if no tap turns into a long press). Since 2026-12-29 the flight recorder notes how long each tap rested, to decide it on the user's own taps: [The flight recorder notes how long each tap rested](2026-12-29-tap-durations-in-flight-recorder.md).
