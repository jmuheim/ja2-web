# No touch menu: a second tap on the same tile does it

- **Status:** implemented in engine patch 0013 (build `6518ba232765`) and `controls.js`; tests rewritten, not run yet (the user saves credits); iPad test pending
- **Date:** 2026-12-20
- **Supersedes:** [Touch menu drawn after 300 ms](2026-12-20-touch-menu-delay.md) (never shipped as its own build); changes [Double tap makes mercs run](2026-12-13-double-tap-runs.md) for shots

## Decision

The grey menu beside the finger (Do, Run, Item, X; Aim and Mode for a shot) is gone. Asked by the user on 2026-12-20: with the double tap, the long press and the two-finger tap it was mostly redundant, and it flashed at every double tap.

| Gesture | Does |
|---|---|
| tap | as before: select a merc, or plot the path / show the cursor (hand over an item, crosshair over an enemy) and the action points. The engine keeps the touch UI as an invisible target: the tap's tile, the pinned cursor. |
| second tap on the same tile within 0.6 s | the page's mouse double click: Do and run (standing mercs run, crouched and prone ones keep the stance) |
| second tap on the same tile, later | the engine's own: Do (walk, open the door, pick up the item, use the item in hand, talk, hand) |
| second tap on the same tile of a shot | Aim (one more aim level); the page sends it as a plain tap, not as a double click, which would fire |
| long press on the same tile of a shot | fires |
| long press on the selected merc | the movement menu: walk (stand), run, crouch, prone, look, action, talk, hand |
| long press on another merc of ours | bandage (first aid kit in hand) or his assignment menu |
| two-finger tap | Escape: back to the move mode, drops the target, stops the selected merc |

## How

- `Touch_UI.cc`: `kTouchMenuButtons` is false, so `TacticalTouchUI` creates no buttons but still stores the target, the tile (`gridNo`) and the pinned cursor. `HandleTouchSecondTapDown()` runs at a finger's down in `TacticalViewPortTouchCallback` (after the cursor is updated): if the touch UI stands on the tile under the finger, the engine's own down handling is skipped (it would change the mode and hide the target), and `HandleTouchSecondTapUp()` at the up does Do, or Aim (`HandleRightClickAdjustCursor`) in the shot mode. The tile and mode are kept from the down. `HandleTouchLongPressUp()` fires on a second-tap long press in the shot mode.
- `WebState.cc`: the game state's `touchMenu` is `null` now (no buttons); the new `touchTarget` (`move`, `action`, `shoot` or `null`) says whether a tap's target stands.
- `controls.js`: a second tap while `touchTarget` is `shoot` is a plain tap, not a double click.

## Not covered yet

- **Mode** (burst or single shot) had its button in the shot menu. The bottom panel's fire mode button, or the `B` key, has to do it; not checked in the game yet.
- **Item** (the action mode by hand): the movement menu of the long press has the action icon; not checked in the game.
- Shot tests (second tap aims, long press fires) need an enemy or the action mode: only the iPad test covers them.

## Open

- Whether the double tap's 0.6 s window and the engine's second tap (slower) feel like one gesture.
- Whether "Aim" on the second tap is found without a hint on screen.
