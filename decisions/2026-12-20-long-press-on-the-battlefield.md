# Long press on the battlefield

- **Status:** implemented in engine patch 0012 and `controls.js`, tested in desktop Chrome, iPad test pending
- **Date:** 2026-12-20
- **Changes:** the open question of [No arrow pad, no long press to center the map](2026-12-20-no-arrow-pad-no-long-press.md)

## Decision

Chosen by the user on 2026-12-20, the "combination": a finger that rests for 0.5 s on the battlefield is a long press. A ring shows that it is taken; at the lift the engine does what a long press means on that spot.

| On | Does |
|---|---|
| the selected merc | the movement menu: stand/walk, crouch, run, prone, look, action (by the item in hand), talk, hand. The one menu the desktop opens with the right button held on a spot without a merc of ours. |
| another merc of ours, first aid kit in hand | bandages him at once (the checks of a click in action mode: medical skill, a wound, action points) |
| another merc of ours, anything else in hand | his assignment menu (squad, doctor, patient, vehicle, repair, train), as the right button held on him opens it |
| anywhere else | tap and Do in one go: the touch menu is brought up as a tap does and, after 200 ms, "Do" is pressed in whatever mode it is in (walk there, open the door, pick up the item, use the item in hand, talk, hand) |
| an enemy in the sights (touch menu in the "shoot" mode) | the touch menu stays: a shot is always confirmed by hand |

Alternatives put to the user: always "Do in the current mode" (no assignment menu; bandaging takes two steps), or always "the item in hand" (a gun in the hand then makes nearly every long press a shot menu, and walking and doors would need a tap). The mix gives bandaging in one step and keeps a gun out of the way.

## How

- **Engine** (patch `0012`, `Touch_UI.cc`): `ja2_long_press()` arms it. `controls.js` calls it between the replayed down and up of the tap. `TacticalViewPortTouchCallback` asks `HandleTouchLongPressUp()` at the finger's up, before the tap's own handling; if the long press takes the up, the tap is dropped. Anywhere else the up stays a tap, and `HandleTouchLongPressDo()`, called at the end of every frame from `ReportWebGameState`, presses "Do" (`TacticalTouchUIConfirmCallback`) once the menu has stood 200 ms for the tap's spot; it gives up after 1 s, and never presses it in the shoot mode.
- **Movement menu:** the engine's own event `U_MOVEMENT_MENU`, set as `guiPendingOverrideEvent`. Its buttons and the area around it already react to fingers (`MSYS_CALLBACK_REASON_POINTER_UP`); a tap beside it closes it.
- **Assignment menu:** `PopupAssignmentMenuInTactical()` takes the merc under the pointer. The menu ignores the first click on its mask (the release of the right button on a desktop); the finger is up already, so the flag is cleared and one tap beside the menu closes it. The game state has a new field, `assignMenu`.
- **controls.js:** a 0.5 s timer on the held touch sets `long` and shows the ring; a finger that then moves still draws the rubber band. A long press is no first tap of a double tap. An engine without the hook (build before `9fd7fc055a95`) treats it as a tap.

## Tests

- `suite-controls.js`: ring after 0.5 s and not before, down - hook - up at the lift, a press under 0.5 s stays a tap, no hook means a tap, rest then move draws the band.
- `suite-engine.js` (phone): the movement menu on the selected merc (`uiMode` 4) and a tap beside it closes it; the assignment menu on another merc; on open ground the merc walks at once and no touch menu is left; in the action mode with a gun the shoot menu stays and no shot is fired.
- Not tested yet: bandaging with a first aid kit (the test save has none in a hand), on the iPad.

## Open

- Whether 0.5 s feels right on the iPad.
- The 200 ms before "Do": the touch menu's mode works out the path and the action points in the frames after it shows; shorter might do.
