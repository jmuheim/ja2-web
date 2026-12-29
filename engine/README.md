# Engine build

The engine (`play/e/<hash>/ja2.{js,wasm,data}`, not in git) is built from the source in this repository: [Virtastic/ja2-web](https://github.com/Virtastic/ja2-web) at tag `v1.0.4`, with our changes on top. See [decisions/2026-12-19-build-engine-from-source.md](../decisions/2026-12-19-build-engine-from-source.md).

## Setting up (once)

```sh
engine/setup-toolchain.sh      # emsdk 6.0.1, Rust nightly-2026-07-02, cmake, ninja → engine/toolchain (2.5 GB)
engine/fetch-deps.sh           # the source archives CMake would download → engine/toolchain/downloads
```

The first build fetches the Rust crates and the emscripten SDL2 port; after that it needs no network.

## Building

```sh
engine/build.sh                # → play/e/<hash>/, prints the hash
                               # the hash is over all three files; files in ja2.data come from fsroot/ in the source,
                               # a second copy of source-ja2/assets/: change both
```

Then open the game or the tests with `?engine=<hash>`, e.g. http://localhost:8795/index.html?engine=0123456789ab. `play/server.py` starts the build named in `play/e/default`, which the first build writes; to switch, put the new hash there, then set `REF` in `tests/run.html` to it too, so the tests compare frames with it.

`ENGINE_BUILD` and `ENGINE_TOOLCHAIN` point elsewhere (Claude's sandbox may not write `.gitmodules` inside the repository, so it keeps the build tree in `/private/tmp/claude-501/`). The Docker build (`Dockerfile`, `wasm-build/version-engine.sh`) uses the same flags and names the build the same way. The build replaces this Mac's paths in the binary with `/src`, `/build`, `/rustup` and `/cargo`.

## Our changes

They are commits on `source-ja2/` and `fsroot/`, the first 40 right after `v1.0.4`:

```sh
git log --reverse --oneline v1.0.4.. -- source-ja2 fsroot
```

Each commit is one change with its reasons in the commit message; the decisions in `decisions/` say what the change is for.

## Builds

The builds up to the fork, when they were in git. Patch 0001 is the first commit after `v1.0.4`, and so on.

| Build | Source | Status |
|---|---|---|
| `657728f4e689` | prebuilt ja2-web v1.0.4 | removed on 2026-12-20, in the repository history ([decision](../decisions/2026-12-20-own-engine-as-default.md)) |
| `0b096cf6d383` | v1.0.4 + patches 0001–0005 | in git; all tests pass |
| `f99770b97b5d` | v1.0.4 + patches 0001–0007 (world report for the guide) | in git; all tests pass |
| `459a8a0c854c` | v1.0.4 + patches 0001–0009 (facts, item marks, items of visited sectors) | in git; all tests pass |
| `0e09913446df` | v1.0.4 + patches 0001–0011 (touch menu drawn on top, quotes stop waiting for stopped audio), at most 1 GB of memory | in git; all tests pass |
| `9fd7fc055a95` | v1.0.4 + patches 0001–0012 (long press on the battlefield), at most 1 GB of memory | in git; all tests pass (79 of 79, 2026-12-20) |
| `6518ba232765` | v1.0.4 + patches 0001–0013 (no touch menu at all: a second tap on the same tile is Do or Aim) | tried on the iPad, replaced the same day; tests not run |
| `177d31afbc2e` | v1.0.4 + patches 0001–0014 (the music volume starts at 0), at most 1 GB of memory | tests not run yet |
| `a2f5c94c0632` | v1.0.4 + patches 0001–0015 (the shot menu is back, still with X) | replaced the same day; tests not run |
| `aaf9554457b7` | v1.0.4 + patches 0001–0015 (the shot menu is back: Do, Aim, Mode, no X; moves and actions without a menu), at most 1 GB of memory | tried on the iPad: shot menu, zoom slider, doors and talking work |
| `bce0c05f4ff2` | v1.0.4 + patches 0001–0016 (game state `talking`), at most 1 GB of memory | in git; tests not run |
| `5d6a135c7274` | v1.0.4 + patches 0001–0017 (a bleeding medic bandages himself on a long press), at most 1 GB of memory | in git; tests not run |
| `79688134546e` | v1.0.4 + patches 0001–0018 (the double tap always runs), at most 1 GB of memory | in git; tests not run |
| `9df9ea48e1b3` | v1.0.4 + patches 0001–0020 (sneaking stops running; game state `talking` says "panel" or "quote", and `subtitles`), at most 1 GB of memory | in git; tests not run |
| `999e3709d08f` | v1.0.4 + patches 0001–0021 (the movement menu's action button keeps action mode: wire cutters, first aid kit), at most 1 GB of memory | replaced the same day, not kept; wire cutters through the menu tried in desktop Chrome |
| `ddc5e424b0e9` | v1.0.4 + patches 0001–0022 (a long press with a tool in hand uses it at once: wire cutters, tool kit, gas can, jar, tin can, first aid kit), at most 1 GB of memory | in git; long press with wire cutters tried in desktop Chrome with touch events; all tests pass |
| `84d40ce48ce0` | v1.0.4 + patches 0001–0026 (the clock cursor lets go, quick load from everywhere, the device in the load screen), at most 1 GB of memory | replaced the same day, not kept; 97 of 98 tests passed, the other one was a mistake in the test |
| `19ab4a98e8be` | v1.0.4 + patches 0001–0029 (doors, containers and vehicles by long press, the original touch controls as an option, the volume sliders, Escape), at most 1 GB of memory | the default until 2026-12-29; all 115 tests pass in the headless Chrome |
| `c8d8a7339d72` | v1.0.4 + patches 0001–0030 (messages above the page's panel, one merc's panel, selecting and portraits for the page), at most 1 GB of memory | replaced the same day; 142 or all of 143 tests pass, the truck test fails now and then (fixed by 0031) |
| `ddf72b274a39` | v1.0.4 + patches 0001–0031 (the selected merc no longer stays outside the vehicle), at most 1 GB of memory | the default until later on 2026-12-29; all 145 tests pass in the headless Chrome |
| `e3e49977ff1a` | v1.0.4 + patches 0001–0038 (incomplete savegames, silent mercs, names of marked items, showing a person or a place, marks with the roofs shown, a finger finds the figure, a shorter German label), at most 1 GB of memory | the default until later on 2026-12-29; all 168 tests pass in the headless Chrome |
| `7e8f2dd4684a` | v1.0.4 + patches 0001–0040 (two quick taps on two mercs, no menu left after loading), at most 1 GB of memory | the default (`__ENGINE_VER`); all 170 tests pass in the headless Chrome; iPad test pending |

## Reproducibility

The unchanged source (build `d00d96d1efa1`) gives the same `ja2.data` byte for byte and a `ja2.js` that differs only in addresses; the wasm differs in the embedded source paths. All tests pass with it and its frames match the prebuilt engine's (tests/README.md).
