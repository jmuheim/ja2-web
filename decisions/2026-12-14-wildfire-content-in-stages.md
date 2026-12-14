# Add Wildfire content in stages

- **Status:** planned, on hold (see [Test the current version first](2026-12-14-test-current-version-first.md))
- **Date:** 2026-12-14

## Context

The mod from [Wildfire via the Stracciatella mod](2026-12-14-wildfire-via-stracciatella-mod.md) only brings the Wildfire maps. New mercs, weapons, the larger interface and new sounds are missing, which would be a pity.

The Stracciatella project has listed exactly these items as open work in [issue #1095](https://github.com/ja2-stracciatella/ja2-stracciatella/issues/1095) since 2020. Nobody has done them yet.

## Decision

We build our own Wildfire package and add the content in this order:

| Stage | Content | Effort | How |
|---|---|---|---|
| 1 | Maps | small | `wildfire-maps` mod, see [Wildfire via the Stracciatella mod](2026-12-14-wildfire-via-stracciatella-mod.md) |
| 2 | Sounds | small | Wildfire sounds replace the original files with the same names. A contributor renamed the weapon sounds to the JA2 names in 2021 and attached them to issue #1095. M24, SVD and Mini-14 need their own sounds in `weapons.json`. |
| 3 | Mercs | medium | Unclear whether Wildfire replaces mercs. A fan wiki names e.g. "Brain" Allik and Dr. Laura Colin; a GameSpot interview says there are no new ones. If there are, they sit in existing slots. The profile (`prof.dat`), faces and speech files are data a mod can swap, plus `mercs-profile-info.json`. |
| 4 | Weapons | large | see [Wildfire weapons slot for slot](2026-12-14-wildfire-weapons-slot-for-slot.md) |

**We do not take over the larger Wildfire interface.** The Stracciatella developers also consider it "likely not worth the bother". Stracciatella has its own higher resolutions, so you still see more of the map.

The complete Wildfire including its interface is only available with the original game on Windows, not on the iPad.

## Before starting

- Check in the real Wildfire data what Wildfire actually changed: mercs, sounds, items.

## Sources

- [Stracciatella issue #1095 "Wildfire mod follow-up items"](https://github.com/ja2-stracciatella/ja2-stracciatella/issues/1095)
- [Stracciatella wiki: Modding](https://github.com/ja2-stracciatella/ja2-stracciatella/wiki/Modding)
- [GameSpot: Wildfire Q&A](https://www.gamespot.com/articles/jagged-alliance-2-wildfire-qanda/1100-6085504/)
- [Jagged Alliance wiki: Wildfire](https://jaggedalliance.fandom.com/wiki/Jagged_Alliance_2:_Wildfire?oldid=4875)
