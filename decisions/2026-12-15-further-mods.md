# Further mods: the bundled mini-mods first, then the Night Ops maps

- **Status:** planned, on hold (see [Test the current version first](2026-12-14-test-current-version-first.md))
- **Date:** 2026-12-15

## Context

Besides Wildfire (see [Wildfire through the Stracciatella mod](2026-12-14-wildfire-via-stracciatella-mod.md)) there are free Stracciatella mods. JA2 1.13 is not one of them (see [Do not port JA2 1.13](2026-12-15-no-port-of-ja2-113.md)).

**How mods work in our build:**

- The engine loads mods from `/game/mods/<name>`. Enabled mods are listed in `cfg.mods` in `/userdata/.ja2/ja2.json`. Mods listed later have higher priority.
- `ja2.data` already contains four mods: `from-russia-with-love`, `generous-rebels`, `imp-quiz-honest-answers` and `test-json-dialogs`. `settings.html` also lists `o-fortuna` and `simplified-chinese-localization` in `ALL_MODS`, but they are not in the package.
- `settings.html` has a Mods tab for choosing them. **The home-screen app cannot reach it:** it has its own storage, so the page in Safari sees a different `ja2.json`. The game opens `settings.html` in a frame only for the log (see [Engine log on the options screen](2026-12-14-engine-log-on-options-screen.md)) and writes its own `ja2.json` over changes made there.

## Candidates

| Mod | Content | Source | Effort |
|---|---|---|---|
| **From Russia With Love**, **Generous Rebels** | Extra items in Omerta | in `ja2.data` | tiny |
| **Honest IMP quiz questions** | The joke answers in the IMP quiz show which trait each one gives | in `ja2.data` | tiny |
| **Night Ops maps** (0.1.0) | More than 60 town and strategically important sectors from the Night Ops mod, adapted to the original balance. Brings its own `Maps`, `Radarmaps`, `Tilesets`, `ja2set.dat` and `strategic-map-sam-sites.json`. Needs only vanilla JA2. | [mod-nightops-maps](https://github.com/ja2-stracciatella/mod-nightops-maps) | small |
| **Kaerar's Gun Pack** (0.0.1) | **Graphics only:** new pictures for all guns (`Bigitems/GUN00–49.STI`, `Interface/MDGUNS.STI`). No new weapons, no new stats, no sounds. | [mod-kaerar-gun-pack](https://github.com/ja2-stracciatella/mod-kaerar-gun-pack) | small |
| Return to San Amaro, Sweet Revenge, Azazel's custom map pack | Fan campaigns and maps | The Pit forum, see the [Stracciatella mods page](https://ja2-stracciatella.github.io/mods) | not checked |

Night Ops and the Gun Pack are also bundled in the official [modpack](https://github.com/ja2-stracciatella/ja2-stracciatella-modpacks) (release 0.1.1, "JA2 Stracciatella 0.16.1 and newer"). Our engine is v0.22.1. Neither mod states a version itself.

## Decision

In this order:

1. **A way to choose mods in the home-screen app.** For example a setting on the options screen, like the scale (see [Set the scale on the options screen](2026-12-14-scale-setting-on-options-screen.md)), which writes `cfg.mods` before the engine starts. A change takes effect after a restart.
2. **Test the bundled mini-mods** with it. No build needed.
3. **Night Ops maps:** most new content for free. Bundle it like the Wildfire plan with `file_packager.py` as a separate package at `/game/mods/nightops-maps` and add it to `ALL_MODS`.
4. **Gun Pack:** optional, purely cosmetic.

## Risks and open points

- **Known Night Ops crashes** (open issues on 2026-12-15): #12 "Crash when opening door of Chitzena SAM site", #7 "Crash at O3 basement". Also #8 (placement problem in B2 Chitzena) and #6 (O3 statue trigger). Read them before starting.
- **Night Ops and Wildfire maps exclude each other.** Both replace maps, tilesets and `ja2set.dat`. Only one of them can be enabled.
- **Gun Pack and the Wildfire weapon plan:** if we repurpose weapon slots (see [Take over Wildfire's weapons slot for slot](2026-12-14-wildfire-weapons-slot-for-slot.md)), the Gun Pack's pictures no longer match those slots.
- **Memory on the iPad:** the Night Ops tilesets come on top of the game data (see [iPad memory limit](2026-12-13-ipad-memory-limit.md)). Measure the package size first.
- **Savegames:** check whether a game saved with a map mod loads without it, and the other way round.

## Sources

- [Stracciatella mods](https://ja2-stracciatella.github.io/mods)
- [ja2-stracciatella-modpacks (release 0.1.1, `MODS.csv`)](https://github.com/ja2-stracciatella/ja2-stracciatella-modpacks)
- [mod-nightops-maps (README, manifest, issues)](https://github.com/ja2-stracciatella/mod-nightops-maps)
- [mod-kaerar-gun-pack (README, manifest)](https://github.com/ja2-stracciatella/mod-kaerar-gun-pack)
