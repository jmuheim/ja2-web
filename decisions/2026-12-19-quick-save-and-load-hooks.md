# Quick save and quick load hooks in the engine

- **Status:** implemented in engine build `0b096cf6d383` (patch `0005`); buttons on the page since 2026-12-20 ([buttons](2026-12-20-quick-save-buttons.md))
- **Date:** 2026-12-19

## Context

[Quick save and quick load buttons](2026-12-15-quick-save-and-load-idea.md) need a way to trigger them and to know when they are allowed. The engine has Alt+S and Alt+L, with different conditions on the tactical screen and the strategic map, and nothing tells the page whether a key press would work.

## Decision

- `Module._ja2_quick_save()` and `Module._ja2_quick_load()` check the same conditions as Alt+S and Alt+L (`Turn_Based_Input.cc`, `MapScreen.cc`) and return 1 when the action is possible now, else 0.
- The save or load then runs at the end of the frame, between game cycles, not in the middle of whatever JavaScript called it.
- The [game state](2026-12-19-game-state-to-javascript.md) has `canSave` and `canLoad`, so a button can be greyed out.
- A quick load without a `QuickSave.sav` does nothing, as in the engine; the page can look for the file in `/userdata/.ja2/SavedGames`.

## Test

The engine suite saves with `_ja2_quick_save()`, finds a fresh `QuickSave.sav`, loads it with `_ja2_quick_load()` and is back on the tactical screen in the same sector.

## Next

The buttons themselves, in the web layer.
