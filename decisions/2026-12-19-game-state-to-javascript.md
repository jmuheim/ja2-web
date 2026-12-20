# The engine reports the game state to the page

- **Status:** implemented in engine build `0b096cf6d383` (patch `0003`), the default engine since 2026-12-20; works on the iPad (touch menu, guide sector and laptop page; a basement not tested yet)
- **Date:** 2026-12-19

## Context

The page could see which screen the engine is on (`__ja2SetScreen`), nothing else. The guide guessed the sector from the map files the engine reads, controls.js assumed the touch menu sits in the bottom-right corner, and the [double tap](2026-12-13-double-tap-runs.md) cannot tell whether it is on an enemy. See the candidates in [No engine changes yet](2026-12-13-no-engine-changes-yet.md).

## Decision

A new file in the engine, `WebState.cc`, builds one small JSON object after each frame and passes it to `window.__ja2State` only when it changed. `index.html` keeps it in `window.__ja2GameState` and sends a `ja2state` event on `window`. With the prebuilt engine it stays `null`, and everything falls back to what it did before.

| Field | |
|---|---|
| `screen` | the current ScreenID, also the message box (14) and fades (13), which `__ja2SetScreen` passes but the page filters |
| `sector`, `level` | the loaded tactical sector (`"B13"`) and its level, or `null` |
| `battle`, `ourTurn`, `enemies` | turn-based combat, the player's team to move, enemies in the sector |
| `uiMode` | the tactical UI mode (`Handle_UI.h`) |
| `touchMenu` | the Do/Run/X menu: `mode` (`move`, `action`, `shoot`) and its rect in framebuffer px, or `null` |
| `laptop` | the laptop page (`Laptop.h` `LaptopMode`) on the laptop screen |
| `mapSel` | the sector selected on the strategic map |
| `minute` | the game clock |
| `canSave`, `canLoad` | a quick save or load is possible now, see [quick save hooks](2026-12-19-quick-save-and-load-hooks.md) |
| `mercs` | the player's mercs in the sector: `id` (profile), `name`, `sel`, `multi`, and on the tactical screen `pos`, the framebuffer point where each stands (`null` off screen) |

## Used so far

- controls.js lets touches on the touch menu through where the engine says it is ([touch menu at the finger](2026-12-13-touch-menu-at-finger-needs-engine-build.md)).
- The guide takes `sector`, `level` and `laptop` from it (since 2026-12-20, [own engine as default](2026-12-20-own-engine-as-default.md)); the file-read fallback is gone.
- The tests check the state and use the mercs' positions to tap them.

## Next

- The double tap can skip enemies in a battle; floating panel pieces and showing the selected merc can use `mercs`.
- More fields as features need them; every field costs a little work per frame and an update when it changes.
