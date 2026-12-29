# The clock cursor that stays: cause, fix, and a restart button

- **Status:** implemented (engine patches 0023-0025, build `84d40ce48ce0`), checked in the headless Chrome, also with the later build `19ab4a98e8be`; regression tests pass; iPad test pending
- **Date:** 2026-12-29
- **Builds on:** [Flight recorder for the 15 s hangs](2026-12-20-flight-recorder.md), [Quick save and quick load buttons](2026-12-20-quick-save-buttons.md)

## Context

The user's worst problem after several days on the iPad: in turn-based combat the clock shows instead of the cursor "for many seconds, sometimes endlessly", often after a double tap to move in the own turn. Quick load works then, but the freeze stays, only a restart helps. Sometimes a quick load itself hangs on "loading savegame".

The flight recorder could not see it: the engine reports `uiMode` 2 (move) while a lock is on. Patch 0023 reports the lock itself (`lock` in the game state) and everything the interface can be waiting for (`ja2_diag()`).

## Causes

There are two locks behind the clock: "turn" (a merc of ours moves or acts, `gfUserTurnRegionActive`) and "ui" (enemy turn, explosions, talks, `gfDisableRegionActive`).

1. **About 25 s, after a double tap.** The first tap enters confirm-move mode without any check; the double tap then confirms with mouse clicks, and those only check in move mode. With no path to the tile the interface was locked for a move that never began, until a 25 s safety release. A mouse rarely gets there, so this is much more likely with our double tap than in the original.
2. **Endless, after a quick load.** With a finger there are no mouse moves, so the event that begins the "ui" lock stayed the current one and took the lock again every frame. Loading during the enemy's turn kept it for ever, in our own turn.
3. **A quick load that hangs.** The load waits behind a fade-out that needs the clock running and the tactical screen's normal frame. Our button also works while the game is paused or a menu is open, where the keys do not.

## Decision

In the engine:

- One function, `CanConfirmMove()`, holds the checks before a move; the touch confirm and the mouse use it. When a path turns out to be missing, the lock is taken away and the game says so.
- The event after the one that begins the lock is the one for the time while it is on. Loading a savegame clears both locks.
- A safety net takes away a lock in our own turn that has had nothing to wait for during 2.5 s, and counts it (`released` in `ja2_diag`).
- A quick load first closes menus, the exit menu, the overview map and a pause. It also works on the main menu.

On the page:

- **Restart**: Load asks "Load?" as before, and then "Restart" stands below it (in the button bar over it, [since later the same day](2026-12-29-buttons-without-gaps.md)). It loads the page again and, from the main menu, the quick save, without Play or any other tap. The game data stays in the browser. In the headless Chrome this takes 1.6 s. While the engine refuses a quick load, Load is dim but still offers the restart. The page keeps the note about the quick save until the game runs, so it also loads after "Try again" on the [loading screen](2026-12-29-page-files-as-one-set.md), which loads the page once more (fixed 2026-12-29; before, the game then stayed on the main menu).
- **A bar "The game seems to be stuck"** offers the same when a lock or the fade-out has not changed for 12 s in anything `ja2_diag` knows. "Wait" hides it until the next time.
- **The flight recorder** notes `lock`, and after 5 s without a change the whole output of `ja2_diag` as `stuck` (and `unstuck` when it goes on).

## Checked

With `tests/drive.mjs` in the headless Chrome:

- Before the fix: 25.8 s of clock in the targeted case (a double tap on a tile without a path) and in all three battles played; the quick load in the enemy's turn stayed locked for as long as watched (25 s); the quick load from a pause never came.
- After it: none of these. With the final engine four battles with 120 double taps, with the builds just before it nine with 270: no lock of our own turn above 4 s, `released` 0. In two of the battles the bar and the recorder were watched too: no false alarm.
- The bar and its button with the unfixed engine, which really hangs; the restart from the button, with quick load refused by the engine, and with the own quick save on two devices.

Not tried: a quick load with an open item or door menu (guarded from reading the code), and everything on the iPad.

## Alternatives

- **Only the restart button**, as a quick fix: the causes were found, so it is now the fallback for the ones still unknown.
- **A shorter safety release instead of 25 s:** it would also cut off long moves that are fine.
- **Restart at once with one tap:** it throws the game in progress away, like Load, so it is behind the same question.
