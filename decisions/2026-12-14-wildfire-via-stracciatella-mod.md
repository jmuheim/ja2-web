# Wildfire through the Stracciatella mod, not the 2004 source

- **Status:** decided, implementation on hold (see [Test the current version first](2026-12-14-test-current-version-first.md))
- **Date:** 2026-12-14

## Context

The engine in `e/657728f4e689/` is a prebuilt ja2-web build, i.e. **JA2 Stracciatella v0.22.1** compiled to WebAssembly (version string in `ja2.wasm`). We have not compiled anything ourselves. Our work is everything around it: touch controls, offline play, savegames, compressed game data.

Wildfire shipped in 2004 together with the JA2 source code. Stracciatella is built on exactly that code, so our engine already descends from it.

## Decision

We do **not** compile the 2004 source. We use the [mod-wildfire-maps](https://github.com/ja2-stracciatella/mod-wildfire-maps/) mod instead.

## Reasons

- The original code is a Windows program (DirectX, Visual C++ from around 1999). Making it run in a browser or on the iPad would repeat the porting work the Stracciatella project spent years on.
- Wildfire is mostly new data: denser maps, more enemies, more heavily fortified facilities.
- Stracciatella has supported Wildfire as a mod since version 0.17. Mod release **0.5.2** lists **Stracciatella v0.22.1** as compatible, which is exactly our engine.

## Implementation (when the time comes)

1. Buy Wildfire (GOG or Steam). If there is only a Windows installer, a GOG installer can be unpacked on the Mac with `innoextract`.
2. Run the mod's `install_wildfire_maps`. The script unpacks `Maps.slf`, `RadarMaps.slf` and `TileSets.slf` from the Wildfire Data folder, pulls a few single files and converts some graphics.
3. Bundle the mod with `file_packager.py` as a separate package at `/game/mods/wildfire-maps`. The bundled mods from `ja2.data` live there too.
4. Add `wildfire-maps` to the `ALL_MODS` list in `settings.html`. Enabled mods end up in `cfg.mods` in `/userdata/.ja2/ja2.json`. Plain JA2 stays playable next to it.

## Risks

- **Memory on the iPad Air 4:** The Wildfire maps and tilesets come on top of today's 508 MB of game data. Possible way out: leave out the original maps and tilesets that Wildfire replaces in the Wildfire package. Not tested yet.
- **Known issues of the mod** (the mod's KNOWN_ISSUES.md):
  - Civilians stay indifferent even when you rob them.
  - Some underground sectors are drawn wrongly on the strategic map and have wrong names.
  - Equipment of captured or departing mercs ends up on an open tile.
  - The fountain at Kingpin's mansion is not drawn properly.

## Sources

- [mod-wildfire-maps (README, KNOWN_ISSUES, releases)](https://github.com/ja2-stracciatella/mod-wildfire-maps/)
- [Stracciatella features: Wildfire support since 0.17.0](https://ja2-stracciatella.github.io/features)
- [Worthplaying: Wildfire to include source code (2004)](https://worthplaying.com/article/2004/2/24/news/15455-jagged-alliance-2-wildfire-to-include-source-code-screens)
