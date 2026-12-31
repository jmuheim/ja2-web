# The controls in a size of their own, apart from the map

- **Status:** implemented (patch 0048, build `e8d51cb6995e`, `play/page/menus.js`, `play/page/frame-copy.js`); tests pass in the headless Chrome, iPad and iPhone test pending
- **Date:** 2026-12-31
- **Changes:** [the scale](2026-12-13-scale-parameter.md) and [its setting](2026-12-14-scale-setting-on-options-screen.md) (only the map's now, and no longer 1× by default); [the dock](2026-12-29-dock-right-messages-lifted.md) (the panel no longer steps aside for the touch menu)

## Request

The scale enlarged the map and the controls together. The user wants to enlarge the controls on their own and keep the map in high resolution (2026-12-31). Later that day: by default the map at 1.25× and the controls at 1.5×.

## Decision

Two settings on the options screen, in place of "Scale":

| Setting | What | Default | Takes effect |
|---|---|---|---|
| Map (`ja2_scale`, `?scale`) | the battlefield, as before | 1.25× | after a restart |
| Controls (`ja2_controls`, `?controls`) | the panel, our buttons, the engine's menus and boxes on the battlefield, conversations, the shop | 1.5× | at once |

- Both are CSS px per pixel of the game, so 1.5× is the same size whatever the map has. The defaults hold for everybody who has not chosen: whoever has once tapped a scale keeps that one for the map.
- **The controls need no restart** because the page shows all of them itself. The panel was a copy already ([the panel over the map](2026-12-20-panel-over-the-map.md)), the buttons are ours. New are the engine's menus: the engine reports which are up and where they are in its frame (`menus` in the game state, `WebMenus.cc`), and the page puts an enlarged copy of each above everything else and hands touches and clicks on it back to the engine.
- **Where a copy stands:** around the middle of the menu's first box, moved inside the window. So the assignment menu keeps its place when a second one opens beside it. The shot's buttons (Do, Aim, Mode) keep the engine's distance to their target instead, or go to its other side, so that they never cover it.
- **A speech** has a portrait and a text of different heights. Where the engine's small one would show in the gap between them, a dark plate is behind the enlarged group. The buttons of [the exits](2026-12-30-exit-icons.md) make room for a speech, as they do for our other controls.
- **The copies are always there**, also at equal sizes: a menu under the panel or our buttons is above them now. So the panel no longer steps aside for the touch menu, except with an older engine that reports no menus.
- **The shop** fills the window with the battlefield now, also on the iPad: the trader's part at the top left, the customer's panel at the bottom right, each as big as the controls or as fits.
- **On the iPhone** the panel's column is already as large as the screen allows. The buttons and menus grow, up to 1.5×; beyond that the buttons would cover each other. The map has no choice there: the engine needs 640 pixels across, so it is below 1× anyway.
- Our buttons are drawn in whole pixels of the screen ([the pixel look](2026-12-30-pixel-look.md)), so they do not grow with every step: on an iPad 1.25× enlarges the panel and the menus, 1.5× the buttons too.

## What stays the map's size

- What the engine writes and draws into the battlefield: its messages at the bottom left, the mercs' names and bars, the bar with whose turn it is.
- The panel's column in a wide window on a computer, where it stands beside the battlefield. Its width is part of the resolution the engine starts with.
- The strategic map, the laptop and the other full screens fill the window as before.

## Alternatives

- **Enlarge the menus in the engine:** its fonts and pictures have one size, and every menu has its own code for places and touches.
- **A second, larger picture from the engine:** twice the drawing for each frame, for a few boxes.
- **The controls follow the map until the player chooses:** the first version of the same day, dropped with the new defaults.

## Found on the way

`controls.js` held back the lift of a finger in the first two frames after it loaded, as if a touch had just been passed on. Harmless in the game, but the test "off the tactical screen every touch passes through" failed about every third time, also with the version before this change.

Not changed, only seen: when a drag is over the selected merc in the first frame the engine sees it move, the engine opens the choice of his stance instead of drawing the rubber band (`Real_Time_Input.cc`). That takes a quick drag or a slow frame.
