# An iPad and a hand around the first picture

- **Status:** implemented, looked at in headless Chrome (desktop, iPad and iPhone size); not yet on the iPad
- **Date:** 2026-12-31
- **Extends:** [A start page and a README of our own](2026-12-29-start-page-and-readme-of-our-own.md)

## Request

The user (2026-12-31): the first picture should be smaller and wider, with an iPad around it, so that everybody sees at once that the game runs on an iPad, and a hand that taps on it from the lower left. The controls at the lower right stay in view. The hand lies as a second layer over the picture, so that the picture can be exchanged in the HTML.

## Decision

- **Two layers on the start page** (`.ipad` in `play/launcher.html`): below, `shots/battle.jpg`, a plain picture of the game; over it `shots/ipad.webp`, the table, the iPad, the hand and its shadow, see-through where the screen is. To show something else, change the `src` of the first one. Any picture of an iPad in landscape fits: one that is less wide loses a little at its upper edge, never the controls.
- **The camera looks straight down**, so the screen is an exact rectangle and the picture needs no distortion in CSS. A tilted iPad would look livelier, but every picture would have to be bent to fit.
- **The iPad is a mini** (1133×744), the widest there is. The game runs with the scale 1.2, so the controls and the panel stay readable in the smaller picture.
- **The README has both layers in one file**, `shots/battle-ipad.jpg`, because GitHub cannot lay pictures over each other. After a change of `battle.jpg` or `ipad.webp` it has to be made again.
- **WebP for the layer**: 57 KB instead of 612 KB as PNG. `deploy.sh` uploads `*.webp` too, and checks this one.
- **`og.jpg`** stays as it was, a part of the former `battle.jpg`.

## How it was made

- The street fight as [before](2026-12-29-start-page-and-readme-of-our-own.md#how-the-pictures-were-made), with `?scale=1.2`, zoom 1.2 and the view a little further up.
- The layer is a small scene in three.js (0.188.0), rendered in the tests' headless Chrome. The hand is the `generic-hand` of `@webxr-input-profiles/assets` 1.0.20 (MIT), made smoother, bent into a pointing hand, with skin, creases and nails computed. Many passes with one hard light each make the soft shadows; the same view with a black and with a white screen gives the transparency.
- The scripts are in `screenshots/ipad-with-hand-source/` on the user's Mac, not in git.
