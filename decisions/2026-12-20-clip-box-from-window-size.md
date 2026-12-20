# The canvas's clip box takes the window's size, not 100vw

- **Status:** implemented, tested in desktop Chrome, iPad test pending
- **Date:** 2026-12-20

## Context

On the iPad, after switching to other apps and back, the game went on running but the right half of the screen was black: on the title screen and on the battlefield alike, from about 585 CSS px on, whatever the canvas's size.

Measured on the iPad with the Web Inspector in that state: window 1180×707; canvas 1180×706 with its CSS box exactly over the window; WebGL drawing buffer 1180×706, viewport 0,0,1180,706, context not lost. The engine drew the whole frame. But `document.elementFromPoint` at the right half found `BODY`, not the canvas: something cut the canvas off.

The canvas sits in `#wrap`, a clip box with `width:100vw; height:100vh; overflow:hidden`. iPadOS shrinks a page while it shows the app switcher, and Safari did not work `100vw` out again afterwards: the box stayed at about half the window and cut the canvas off there. `innerWidth` was right.

## Decision

- `#wrap` is `position:fixed; inset:0` instead of `100vw` × `100vh`.
- `layoutCanvas()`, which runs on every resize and every 500 ms, also sets `#wrap`'s width and height in px from `innerWidth`/`innerHeight`. A size the browser got wrong is mended within half a second.

## Test

- Desktop Chrome, phone-sized frame 1180×707: `#wrap` set to 590 px gives the iPad's picture (`elementFromPoint` finds `BODY`); within 0.7 s it is 1180 px again and the canvas is hit. Resizing the frame to 820 px and back follows. Screenshots: `screenshots/half-black-simulated.jpg` (the fault, forced with a CSS rule the page cannot override), `screenshots/half-black-fixed.jpg`.
- Regression tests pass, frames unchanged.

## Next

- On the iPad: switch apps a few times during play; the picture stays whole.
- `?diag` (sizes and events in a box, two repair buttons) stays for faults like this one. Since the user found it covering the game's controls, touches go through the box to the game except on its buttons, and "Hide" folds it to a row of buttons (`screenshots/diag-overlay-hidden.jpg`).
