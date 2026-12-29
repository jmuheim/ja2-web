# Our own engine build is the default; the prebuilt engine is removed

- **Status:** implemented, works on the iPad (2026-12-20: touch menu, guide, savegames, multi-selection; a basement not tested yet)
- **Date:** 2026-12-20

## Decision

- `index.html` starts our newest engine build by default: `459a8a0c854c` (v1.0.4 with patches 0001–0009, see [engine/README.md](../engine/README.md)). The switch was first made with `0b096cf6d383` (patches 0001–0005) and moved to `459a8a0c854c` when this work was rebased onto the [live game data in the guide](2026-12-19-live-game-data-in-the-guide.md).
- The prebuilt ja2-web v1.0.4 engine `e/657728f4e689/` is removed from the repository.
- What only existed for the prebuilt engine, which reports no game state, is gone:
  - **The guide** takes the sector and the laptop page from the game state (`sector`, `level`, `laptop`; see [The engine reports the game state](2026-12-19-game-state-to-javascript.md)). It no longer hooks `FS.open`, reads the table of contents of `Maps.slf`, or guesses the laptop page from the graphics read out of `Laptop.slf`. The engine's `LaptopMode` maps to the guide's laptop pages in `LAPTOP_MODES` in `guide.js`. The `ja2state` event fires from inside the engine's frame, so a sector change redraws an open guide without reading the live report (`render.fresh = false`), as the file hook did before.
  - **controls.js** takes the touch menu's place from the game state only. It no longer assumes the prebuilt engine's buttons in the bottom-right corner.
  - **The tests** compare frames with the default engine (`?ref` defaults to `459a8a0c854c`) and fail when the game state is missing. The tests that used to note "this engine reports no game state" (game state, quick save and load, touch menu beside the finger, a tap on another merc) now run.

## Reasons

- The user decided it on 2026-12-20: the own build is where the work goes on, and keeping two engines meant keeping workarounds that broke easily. The guide's map-read hook broke when the archives moved out of memory ([Read all big archives on demand](2026-12-20-read-all-big-archives-on-demand.md)).
- All tests pass with the new engine, and its frames matched the prebuilt engine's when it was built ([Build the engine from source](2026-12-19-build-engine-from-source.md)).

## Later builds

- 2026-12-20: `0e09913446df` (patches 0001–0011, at most 1 GB of memory) was the default until the long press, then `9fd7fc055a95` (patches 0001–0012, [long press](2026-12-20-long-press-on-the-battlefield.md)), then `6518ba232765` (patch 0013, no touch menu), then `177d31afbc2e` (patch 0014, [music volume starts at 0](2026-12-20-music-volume-starts-at-zero.md)), then `aaf9554457b7` (patch 0015, shot menu back, no X), then `bce0c05f4ff2` (patch 0016, game state `talking`), then `5d6a135c7274` (patch 0017, self bandage), then `79688134546e` (patch 0018, the double tap always runs); 2026-12-21: `9df9ea48e1b3` (patches 0019, sneaking stops running, and 0020, `talking` says who speaks); 2026-12-22: `999e3709d08f` (patch 0021, the movement menu's action button keeps action mode), then `ddc5e424b0e9` (patch 0022, a long press with a tool in hand uses it); see [engine/README.md](../engine/README.md).

## Going back

The prebuilt engine stays in the repository history:

```sh
git checkout <commit before this one> -- e/657728f4e689
```

Then `?engine=657728f4e689` starts it, or `__ENGINE_VER` in `index.html` makes it the default again. The guide would then not know the sector, and controls.js would not know where the touch menu is: those fallbacks are gone with it.

## Result in desktop Chrome

Regression tests: 54 of 54 pass with the archives read on demand. Engine start about 2.5 s, as with the prebuilt engine.

## Next

- On the iPad: the touch menu beside the finger, the guide's sector, a savegame load. The engine patches' own iPad tests are pending too ([small engine fixes](2026-12-19-small-engine-fixes.md), [touch menu](2026-12-13-touch-menu-at-finger-needs-engine-build.md)).
- Devices that ran the game before keep the prebuilt engine's files (14 MB) in the service worker's cache. Harmless; removing engines no longer named could come later.
