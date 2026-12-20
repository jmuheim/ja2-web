# Stance and stealth buttons

- **Status:** implemented in `controls.js`; the test is written, not run yet (the user saves credits); iPad test pending
- **Date:** 2026-12-20

## Decision

Asked for by the user on 2026-12-20: the long press's movement menu changes the stance of one merc only, but a desktop player presses a key and every merc of the selection crouches; stealth too.

Four buttons in the window's bottom left corner on the tactical screen (touch only): **Stand**, **Crouch**, **Prone**, **Sneak**. Each presses the engine's own key on the canvas: S, C, P, Z. The engine applies it to every merc of a rubber band selection, else to the one selected (`HandleStanceChangeFromUIKeys`, `HandleStealthChangeFromUIKeys` in `Turn_Based_Input.cc`), so the buttons do what the keys do and follow any change to them. Only the engine's keys; no engine patch.

## Also settled the same day (nothing to build)

- A long press on an enemy to start the shot: not needed. Pointing at an enemy in the move mode already shows the crosshair and the shot menu (user).
- A double tap on an enemy: nothing dangerous happens, only the crosshair and the shot menu (user). The page still sends a double tap on a shot's target as a plain tap.

## Open

- On the iPad the buttons lie over the left end of the panel strip.
- 58 x 36 px: whether that is easy to hit, and whether text labels are clear enough.
- Not in the buttons: run (R) and burst mode (B), which the shot menu has.
