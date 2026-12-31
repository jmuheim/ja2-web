# The game waits while the guide is open

- **Status:** implemented (patch 0050), tests pass, iPad and iPhone test pending
- **Date:** 2026-12-31
- **Asked for by:** the user, after the question in [the list of 2026-12-31](2026-12-31-what-could-be-better-idea.md)

## Context

The guide covers the whole window, but the game went on behind it: mercs walked, the clock ran, enemies came, and the device worked at full rate for a picture nobody saw. Who reads a hint wants to think, not to be shot at.

## Decision

- **While the guide is open the page runs no frames** (`__ja2Hold` in `play/page/engine.js`, called by `play/guide.js`). Nothing moves in real time, in the enemy's turn, on the strategic map or in the automatic battle, and the device rests. Closing the guide goes on at the same place.
- **The engine does not make up for the time** (patch 0050). It measured the time between two frames, however long. After a minute in the guide the automatic battle would have been fought to its end in one frame, and a text on the screen would have been gone. Now a gap between two frames counts for a quarter of a second at most (`UpdateJA2Clock` in `Timer_Control.cc`). The world's own clock already had such a limit, of one second.
- **Sounds that play play on**, the music as well: they come from a thread of their own. The next piece of music starts when the guide is closed.
- **The flight recorder notes both moments** and does not take the missing frames for a fault, nor does the watch that offers a restart.

The limit also holds when the page was hidden, after a change to another app: a battle in the automatic mode no longer jumps ahead there.

Not concerned: the hints on the battlefield, which the player reads beside the game, and our other screens (options, log), which open where the game stands still anyway.

## Alternatives

- **The game's own pause** (as with the Pause key): it only stops the world's clock and what hangs on it, the engine goes on drawing, and it can already be on, or locked, for reasons of its own.
- **Only stop the frames, without a new engine:** the automatic battle would have jumped, see above.

## Tests

`tests/suite-engine.js`, "the game waits while the guide is open, and goes on where it was": a merc on his way, four seconds in the guide with no frame, no step and no time, then he walks on and arrives. With the engine of before the test fails: it counted 4047 ms. The automatic battle itself was not played; what it does with the time is read from `ProcessBattleFrame` in `Auto_Resolve.cc`.
