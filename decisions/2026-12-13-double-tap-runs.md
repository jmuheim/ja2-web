# Double tap makes mercs run

- **Status:** implemented; since 2026-12-20 not on a shot's target, where the second tap is Aim ([No touch menu](2026-12-20-no-touch-menu.md))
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
