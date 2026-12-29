# No touch menu for moves: a second tap on the same tile does it

- **Status:** implemented in engine patches 0013 and 0015 (build `aaf9554457b7`) and `controls.js`; tests rewritten, not run yet (the user saves credits); iPad test pending. The first version (patch 0013) had no menu for shots either; the iPad test the same day showed that aiming by tapping the same tile again is too hard with a finger, so patch 0015 brought the shot menu back.
- **Since 2026-12-29** the option "Touch: Original" brings the menu back for every tap ([decision](2026-12-29-right-click-and-original-controls.md))
- **Date:** 2026-12-20
- **Supersedes:** [Touch menu drawn after 300 ms](2026-12-20-touch-menu-delay.md) (never shipped as its own build); changes [Double tap makes mercs run](2026-12-13-double-tap-runs.md) for shots

## Decision

The grey menu beside the finger is gone for moves and actions (Do, Run, Item, X). A shot keeps its menu (Do, Aim, Mode). Asked by the user on 2026-12-20: with the double tap, the long press and the two-finger tap it was mostly redundant, and it flashed at every double tap.

| Gesture | Does |
|---|---|
| tap | as before: select a merc, or plot the path / show the cursor (hand over an item, crosshair over an enemy) and the action points. The engine keeps the touch UI as an invisible target: the tap's tile, the pinned cursor. |
| second tap on the same tile within 0.6 s | the page's mouse double click: Do and run (standing mercs run, crouched and prone ones keep the stance) |
| second tap on the same tile, later | the engine's own: Do (walk, open the door, pick up the item, use the item in hand, talk, hand) |
| tap on an enemy in the shot mode | the shot menu: Do, Aim, Mode (no X: the two-finger tap or a tap elsewhere closes it, user 2026-12-20). A double tap there is not a shot: the page sends it as a plain tap (`touchTarget` is `shoot`), so a shot is always fired with the menu's Do (user, 2026-12-20). |
| long press on the selected merc | the movement menu: walk (stand), run, crouch, prone, look, action, talk, hand |
| long press on another merc of ours | bandage (first aid kit in hand) or his assignment menu |
| two-finger tap | Escape: back to the move mode, drops the target, stops the selected merc |

## How

- `Touch_UI.cc`: `TacticalTouchUI` creates buttons only in the shot mode; for moves and actions it still stores the target, the tile (`gridNo`) and the pinned cursor. `HandleTouchSecondTapDown()` runs at a finger's down in `TacticalViewPortTouchCallback` (after the cursor is updated): if the touch UI stands on the tile under the finger (and is not a shot), the engine's own down handling is skipped (it would change the mode and hide the target), and `HandleTouchSecondTapUp()` at the up does Do. The tile is kept from the down.
- `WebState.cc`: the game state's `touchMenu` is `null` now (no buttons); the new `touchTarget` (`move`, `action`, `shoot` or `null`) says whether a tap's target stands.
- `controls.js`: the page's double click is the quick second tap, except while `touchTarget` is `shoot`: there it is a plain tap.

## Seen on the iPad

- Works well (user, 2026-12-20): opening a door, talking to someone and opening a crate, each with the double tap (the second tap on the same tile).
- After a two-finger tap stops the walking mercs, the next double tap makes them walk and only the one after it makes them run; they then keep running until the next stop. Not planned, but the user finds it sensible, so it stays (the Escape resets the run flag, the double click sets it again).

## Not covered yet

- **Item** (the action mode by hand): the movement menu of the long press has the action icon; not checked in the game.
- Shots: the shot menu's behaviour is the engine's own, as before; no new test.

## Open

- Whether the double tap's 0.6 s window and the engine's second tap (slower) feel like one gesture.
