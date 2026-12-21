# Double tap makes mercs run

- **Status:** implemented; since 2026-12-20 the engine is told to run first (patch 0018, below); since 2026-12-20 not on a shot's target, where the second tap is Aim ([No touch menu](2026-12-20-no-touch-menu.md))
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

In turn-based combat it behaves like a mouse double click: the merc moves without "Do", and **on an enemy it fires**. `controls.js` cannot tell combat from real time.

## 2026-12-20: always run, also in turn-based combat

On the iPad a double tap in turn-based combat walked, and a second one walked too; the mercs had to be told to run explicitly. In real time the first double tap after a stop walked and the next ones ran. Cause, from the engine source: only the real-time mouse code sets `fUIMovementFast` at a double click (`Real_Time_Input.cc`), `Turn_Based_Input.cc` has no such case; and in real time the flag is cleared again once the move is ordered (`Handle_UI.cc`, "RESET MOVE FAST FLAG"), while the path is planned with the merc's `usUIMovementMode`, so whether the click runs depends on what was planned before it.

Fix (engine patch 0018, build `79688134546e`, and `controls.js`): before the mouse double click the page calls `ja2_run_next()`; `RunNextMove()` sets `usUIMovementMode = RUNNING` and `fUIMovementFast = 1` for the selected merc, or for every merc of a multi-selection, as the R key does, but not for crouched or prone ones (R would stand them up; they keep their stance, as before). The mode stays RUNNING, so the engine's own second tap (Do) runs as well, until a stop (two-finger tap) or a stance change. The user accepted that mercs always run ("sie dürfen gerne immer rennen").

- Not run: tests; check on the iPad in turn-based combat: stand up, double tap somewhere, they run; and a crouched merc keeps crouching (swats).
- Running costs action points differently from walking in turn-based combat; the shot menu and the walk menu are unchanged.
