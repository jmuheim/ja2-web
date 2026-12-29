# Test savegames built with the game's own test keys

- **Status:** implemented (`tests/make-saves.mjs`), tests pass
- **Date:** 2026-12-29
- **Extends:** [A headless Chrome instead of the Claude extension](2026-12-29-headless-chrome-for-the-tests.md), "Next"

## Context

The user asked for a collection of savegames with predictable situations for the regression tests. So far they were the player's own saves. Missing were a wounded merc beside a medic, a merc on a roof, a conversation and a shop. Waiting until these come up while playing takes long, and savegames are not in git.

## Decision

`node tests/make-saves.mjs` builds them from `c13-bar-door.sav` with the keys the developers left in the game (Ctrl held, "iguana" typed in the German game): Alt+T puts the selected merc under the pointer, also on a roof, and Ctrl+H wounds the merc there. How a savegame came about is thus in git, though the savegame is not, and a new situation takes a few lines.

| Savegame | Situation |
|---|---|
| `c13-wounded.sav` | Hitman bleeding on the street beside Cliff, whose first aid kit is in his hand |
| `c13-on-the-roof.sav` | Cliff on a flat roof |
| `c13-at-the-counter.sav` | Cliff in front of Herve in the bar, for the conversation and the shop |

The game cannot be saved during a conversation or in a shop, so the third one stops right before.

## What the first run found

- A long press on a wounded merc's chest did nothing ([decision](2026-12-29-finger-finds-the-figure.md)).
- Item marks and rings stood 50 px too high with the roofs shown ([decision](2026-12-29-tips-on-the-battlefield.md)).
- Talking, buying in the shop, walking on a roof and bandaging by right click work.
