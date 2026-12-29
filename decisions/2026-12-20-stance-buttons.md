# Stance and stealth buttons

- **Status:** implemented in `controls.js`, tests pass; since 2026-12-29 a group in the button bar at the panel, no longer in the bottom left corner: [the dock on the right](2026-12-29-dock-right-messages-lifted.md), and with text labels instead of icons (below)
- **Date:** 2026-12-20

## Decision

Asked for by the user on 2026-12-20: the long press's movement menu changes the stance of one merc only, but a desktop player presses a key and every merc of the selection crouches; stealth too.

Four buttons in the window's bottom left corner on the tactical screen (touch only): **Stand**, **Crouch**, **Prone**, **Sneak**. Each presses the engine's own key on the canvas: S, C, P, Z. The engine applies it to every merc of a rubber band selection, else to the one selected (`HandleStanceChangeFromUIKeys`, `HandleStealthChangeFromUIKeys` in `Turn_Based_Input.cc`), so the buttons do what the keys do and follow any change to them. Only the engine's keys; no engine patch.

## Icons from the movement menu (removed on 2026-12-29)

The user asked for icons cut out of the long press's movement menu instead of text labels. The menu's nine icons were taken from the engine's frame (native resolution, `g.frame()` of the test harness, menu open at a merc), cut out by their dark pixels into black-on-transparent PNGs, and shown in cream with a CSS filter. Stand is the menu's walking man, Crouch the crouching man, Prone the crawling man: `icons/menu-stand.png`, `icons/menu-crouch.png`, `icons/menu-prone.png`, also embedded as data URIs in `controls.js` (so `?dev` reloads them and the service worker needs no new file). Drawn at 2x, pixelated. The menu has no stealth icon, so **Sneak** keeps its text. The other six (look, run, action, cancel, talk, hand) were not saved.

## Also settled the same day (nothing to build)

- A long press on an enemy to start the shot: not needed. Pointing at an enemy in the move mode already shows the crosshair and the shot menu (user).
- A double tap on an enemy: nothing dangerous happens, only the crosshair and the shot menu (user). The page still sends a double tap on a shot's target as a plain tap.

## Open

- On the iPad the buttons lie over the left end of the panel strip.
- 58 x 36 px: whether that is easy to hit, and whether text labels are clear enough.
- Not in the buttons: run (R) and burst mode (B), which the shot menu has.

## 2026-12-29: placed beside the panel

The open point "the buttons lie over the left end of the panel strip": they sit in the battlefield's bottom left corner and move above the strip where it reaches that far: [The zoom slider and the stance buttons keep clear of the panel](2026-12-29-controls-beside-the-panel.md).

## 2026-12-29: text labels instead of icons

The buttons say **Stand**, **Crouch**, **Prone** and **Sneak**, short texts like the other buttons in the bar (user, 2026-12-29). The cut-out icons are the game's own art and must not go into the [public fork](2026-12-14-public-fork-of-ja2-web.md), so the `icons/menu-*.png` files and the data URIs in `controls.js` are gone. The conversion takes them out of the fork's history too.
