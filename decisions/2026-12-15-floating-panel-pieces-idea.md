# Floating panel pieces: portraits, radar and buttons over the battlefield

- **Status:** idea, deferred; the first step (the whole panel over the map, with a ×) is [implemented](2026-12-20-panel-over-the-map.md)
- **Date:** 2026-12-15

## Idea

The pieces of the bottom panel (the merc portraits, the radar, the buttons) float over the battlefield as separate windows. Each one can be shown or hidden as needed and moved to where it is in the way least.

## Context

- The [side panel](2026-12-15-side-panel-on-wide-screens.md) already does most of the groundwork. The engine still draws its bottom panel, the page copies three pieces of it out of every frame it uploads (`texSubImage2D`), and touches on a piece are replayed on the canvas at the same spot of the panel. It knows whether the team panel or the single-merc panel is up.
- Its pieces are fixed: three per panel, stacked in a column on the right, and only on wide screens.
- On the iPhone everything is too small today (user, 2026-12-15).

## Settled with the user (2026-12-15)

- **Everywhere:** iPhone, iPad and desktop.
- **Team panel:** the portraits, the radar and the other groups are separate pieces.
- **Portraits together:** the portraits form one piece. Empty slots (a squad of fewer than six) are left out. The player can choose its layout, e.g. 1×4, 2×2, 2×3: each slot is cut out on its own and put into the chosen grid.
- **Single-merc panel:** as soon as a single merc is shown instead of the team, it appears as one piece of its own.
- **Long press on a portrait stays the engine's:** it switches between the single-merc panel and the team panel, as it does today.
- **Long press anywhere else on a piece moves it** (user's suggestion, to be checked, see below).
- **Variant: a switch of its own** for single merc / team, if the portrait's long press can be taken over. Then a long press moves a piece wherever it lands, portraits included. This looks possible without an engine change: the page replays every touch on a piece itself, so it can keep a long press from reaching the engine, and the switch can replay a long press on the selected merc's portrait to make the engine change the panel.
- **Opaque,** not partly transparent.
- **Helper buttons that are always visible,** whether the pieces are shown or hidden, for what must always be reachable, e.g. End Turn. They can send the engine's keyboard shortcuts (D ends the turn).
- **Bigger is welcome:** the battlefield filling the screen (below) is wanted on the iPhone, where everything would get about a fifth bigger.

## Possible shape

- **Show and hide:** a small bar or button that lists the pieces. Positions and visibility remembered per device and orientation (`localStorage`).
- **Two sets** of positions: one for the team panel's pieces and one for the single-merc piece, since the engine swaps the whole panel.
- **The battlefield gets the whole screen.** Without the column or the bottom panel taking room, the resolution at boot can make the battlefield fill the screen, and the panel strip below it lies off screen. Worked out with the arithmetic `sideRes()` uses, not tried:

  | Screen (CSS px) | Today | With floating pieces |
  |---|---|---|
  | iPhone in landscape, inside the safe area (734×393), scale 1× | side panel: battlefield 640×479 framebuffer px, zoom 0.82 | battlefield 734×393, zoom 1.0: about the same amount of map, everything a fifth bigger |
  | iPad 11" in landscape (1194×834), scale 1.5× | battlefield 796×416 above the panel | battlefield 796×556, about a third more map |

  The floating pieces then cover part of it. That is what hiding them is for.

## Variant: the selected merc appears on selection and goes away on a tap on the map

Suggested by the user, 2026-12-16. Selecting a merc shows his portrait and inventory (the single-merc piece). A tap on the map to walk or shoot hides them again, so they only take room while they are needed. The question was whether this is possible; the check is not finished.

**Found in the engine source** (Stracciatella v0.22.1, `Interface_Panels.cc`, `Overhead.cc`, `Interface.cc`, read from GitHub; nothing of it is in the repository):
- A right click on a portrait of the team panel (`MercFacePanelCallbackSecondary`) calls `SetNewPanel(s)`: that is the switch to the single-merc panel, and what a long press on a portrait does today.
- A callback of the single-merc panel (`Interface_Panels.cc`, around line 1979) calls `SetNewPanel(0)`: back to the team panel.
- `SelectSoldier` (`Overhead.cc`, around line 2109) ends with `SetCurrentTacticalPanelCurrentMerc(s)`, defined at `Interface.cc:297`.

**Not checked yet:** what `SetCurrentTacticalPanelCurrentMerc` does, i.e. whether tapping a merc on the map makes the engine change the panel by itself. That decides the rest:
- If it does, the page only has to show the piece once the panel detection sees the single-merc panel, and hide it again.
- If it doesn't, the page makes the engine switch by replaying a long press on the portrait of the selected merc, the same way as the switch in the variant above. Going back needs the `SetNewPanel(0)` path, probably the same replayed press.

**Likely feasible, not tried:**
- Hiding: `controls.js` sees every tap on the battlefield (the `gestures` function), so the page knows when to hide the piece.
- Showing: the page already detects which panel is up (`sidePanel`, the pixel probe).

**The hard part:** the page cannot tell by itself whether a tap on the map selected another merc (the piece should then stay, showing him) or walked or shot (the piece should go). Ways to tell, to be tried: compare the portrait and name area of the single-merc panel before and after the tap; or look at what is under the finger when it lands. Without this, every tap on the map would hide the piece, even when it only picks another merc.

Open: should the piece also go away by itself after some seconds, and should a pinned piece (one the player moved and fixed) stay?

## Work to investigate

- **The single-merc piece on the iPhone:** the single-merc panel is 640 framebuffer px wide, at zoom 1.0 almost the whole width of the screen (734). While it is open, it acts much like a bottom panel again.
- **Menus and popups tied to the panel:** the Do/Run/X touch menu sits on the team panel's top edge, which would lie at the bottom edge of the screen. Also the item description box and the stack popups over the panel, and the placement panel at sector entry.
- **Long press to move:** which other spots of the panel the engine gives a long press of its own (e.g. pockets or buttons), and whether the move can start where it doesn't. On the single-merc piece, the portrait keeps the engine's long press.
- **Empty portrait slots:** how to tell them, e.g. by a pixel probe as for the panel detection, or by the number of mercs in the squad. The grid must reflow when a merc joins or leaves.
- **Keyboard shortcuts** for the panel's buttons: which exist (D for End Turn is known), and which buttons have none.
- **Touches on a piece over the battlefield** go to the panel, not to the battlefield underneath. Pieces must be easy to move aside.
- **Panel detection** works by exact colors of the current game data (same limit as the side panel).
- **The side panel:** the floating pieces could replace it, or the column could become one "docked" arrangement of them.

## Open questions

- Which grid layouts to offer, and where to choose them (e.g. in the bar that shows and hides the pieces)?
- Which pieces are visible by default, and which helper buttons are always there?
