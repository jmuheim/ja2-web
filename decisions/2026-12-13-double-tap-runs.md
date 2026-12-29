# Double tap makes mercs run

- **Status:** implemented; since 2026-12-20 the engine is told to run first (patch 0018, below); since 2026-12-20 not on a shot's target, where the second tap is a plain tap ([No touch menu](2026-12-20-no-touch-menu.md)); since 2026-12-21 the double click goes to the first tap's spot (below); since 2026-12-22 not on an action's target either (below); tests not run yet, iPad test pending
- **Date:** 2026-12-13

## Context

Mercs walk by default. Stracciatella's "Run" button resets after every move in real time, and there is no setting for running permanently. A touch double tap already meant "walk there".

## Decision

A second tap within 600 ms and 30 px of the first is turned into a **mouse double click** (move, down, up, down, up, 60 ms apart). The first tap goes to the game as usual. In JA2 a mouse double click means run:

- Standing mercs run; crouching or prone mercs keep their stance.
- A selected group runs together.
- The bottom panel and the Do/Run/X column are excluded.

So it stays two taps, not three.

## Alternatives

- **Send R after every tap, with a run on/off toggle:** I recommended it, the user chose the double tap. Sending R makes crouching or prone mercs stand up.
- **Engine option "always run when standing":** needs an engine build (see [No engine changes yet](2026-12-13-no-engine-changes-yet.md)).

## Caveat

In turn-based combat it behaves like a mouse double click: the merc moves without "Do", and **on an enemy it fires**. `controls.js` cannot tell combat from real time. (Since 2026-12-20 the page sends no double click while the first tap's target is a shot, `touchTarget` `shoot`; since 2026-12-21 the double click goes to the first tap's spot, see below.)

## 2026-12-22: not on an action's target either

On the iPad a merc with wire cutters in hand could not cut a fence: the movement menu's action button ("cut") put her into action mode, the first tap on the fence showed the wire cutter cursor there (`touchTarget` `action`), and a quick second tap on it was turned into a mouse double click instead of reaching the engine as a second tap, which is what does the action (`Touch_UI.cc` `HandleTouchSecondTapUp`, then `CA_MERC_SHOOT`, `HandleItem` with `WIRECUTTERS`). Running means nothing on an action's target, so now a second tap there stays a plain tap, as on a shot's target (`controls.js`). The same holds for a first aid kit, a tool kit, a gas can and a bomb in action mode.

That alone did not make the wire cutters work: the movement menu's action button fell back to move mode at once, see [The movement menu's action button keeps action mode](2026-12-22-movement-menu-action-keeps-action-mode.md) (engine patch 0021). A double tap on the fence in move mode still does nothing: as on a desktop, the wire cutters work only in action mode (the movement menu's action button, or a right click on a desktop). Test: `suite-controls.js`, "a quick second tap on a target … stays a plain tap" (`shoot` and `action`); written, not run yet. Check on the iPad: wire cutters in hand, long press on the merc, cut, tap the fence (wire cutter cursor), tap it again (she walks there and cuts).

## 2026-12-21: the double click goes where the first tap was

Found in a review of the changes: the guard against a shot looked at the first tap's target (`touchTarget`), but the double click went to where the second tap landed, which may be up to 30 px beside the first. A tile is about 30 px high on the iPad, and an enemy's sprite reaches over several tiles, so the second tap could land on an enemy and the double click fire. Now the double click goes to the first tap's spot, whose target the player saw and the guard checked (`controls.js`, `h.second` holds the first tap's place). Test: `suite-controls.js`, "double tap is a mouse double click"; not run yet.

## 2026-12-20: always run, also in turn-based combat

On the iPad a double tap in turn-based combat walked, and a second one walked too; the mercs had to be told to run explicitly. In real time the first double tap after a stop walked and the next ones ran. Cause, from the engine source: only the real-time mouse code sets `fUIMovementFast` at a double click (`Real_Time_Input.cc`), `Turn_Based_Input.cc` has no such case; and in real time the flag is cleared again once the move is ordered (`Handle_UI.cc`, "RESET MOVE FAST FLAG"), while the path is planned with the merc's `usUIMovementMode`, so whether the click runs depends on what was planned before it.

Fix (engine patch 0018, build `79688134546e`, and `controls.js`): before the mouse double click the page calls `ja2_run_next()`; `RunNextMove()` sets `usUIMovementMode = RUNNING` and `fUIMovementFast = 1` for the selected merc, or for every merc of a multi-selection, as the R key does, but not for crouched or prone ones (R would stand them up; they keep their stance, as before). The mode stays RUNNING, so the engine's own second tap (Do) runs as well, until a stop (two-finger tap) or a stance change. The user accepted that mercs always run ("sie dürfen gerne immer rennen").

- Not run: tests; check on the iPad in turn-based combat: stand up, double tap somewhere, they run; and a crouched merc keeps crouching (swats).
- Running costs action points differently from walking in turn-based combat; the shot menu and the walk menu are unchanged.

## 2026-12-21: sneaking stops running

Found in the same review: after a double tap a merc stays set to run (`RunNextMove`), so a merc put into stealth mode afterwards still ran on the next move, and running is loud in stealth mode too (`OppList.cc` `MovementNoise`: +3 volume, with or without stealth). Engine patch 0019 (build `9df9ea48e1b3`): turning stealth on, with the Z key (and so the page's Sneak button) or the single-merc panel's button, sets a running merc back to walking. A double tap afterwards still runs, as asked for. Not run: tests; check on the iPad: double tap (they run), Sneak, second tap on a tile (they walk, quietly).
