# Take over Wildfire's weapons slot for slot

- **Status:** planned, on hold (see [Test the current version first](2026-12-14-test-current-version-first.md))
- **Date:** 2026-12-14

## Context

Our engine (Stracciatella v0.22.1) reads weapons and items from JSON files (`externalized/weapons.json`, `items.json`, `magazines.json` etc. in `ja2.data`). It **cannot add slots**, though. The readme inside the engine says: "You cannot at the moment: change ammo_types.json, add more weapons, add more magazines". Existing slots can be repurposed.

**Original:** 351 item slots, 71 of them for weapons. 5 weapon slots are free (66–70). The engine has 36 regular firearms:

| Type | Count | Weapons |
|---|---|---|
| Pistols | 8 | Glock 17/18, Beretta 92F/93R, .38 S&W, Barracuda, Desert Eagle, M1911 |
| SMGs | 8 | MP5K, MAC-10, Thompson, Commando, MP53, AKSU-74, P90, Type-85 |
| Rifles / sniper rifles | 4 | SKS, Mini-14, Dragunov, M24 |
| Assault rifles | 10 | AUG, G41, C7, FAMAS, AK-74, AKM, M14, FN FAL, G3A3, G11 |
| Shotguns | 3 | M870, SPAS-15, CAWS |
| LMGs | 3 | Minimi, RPK-74, HK21E |

On top of that come 4 launchers, a few special weapons (Automag III, dart gun, rocket rifles, flamethrower) and melee weapons.

**Wildfire:** officially "more than 20 new weapons". Named ones are USP, Uzi, UMP, MP5A3, MP7, Mini-30, HK33, G36, MSG90, AN-94, RPK, VAL, VSS and V-94, plus the F2000 according to a fan wiki. A complete list only comes with the Wildfire data.

## Observation: Wildfire repurposed slots itself

The map mod's replacement list (`tactical-map-item-replacements.json`) shows which slots hold something different on the Wildfire maps than in the original:

| Slot | Original | Wildfire |
|---|---|---|
| 66, 67, 68 | free | VSS, V-94, F2000 |
| 265 | golf clubs | silencer .45 |
| 269 | cigars | silencer P90 |
| 160 | creature gas | LAW rocket |

So Wildfire works with the same 351 slots and repurposes useless ones. It probably replaced original weapons too, or more than 20 new weapons would not have fit. This is inferred from the list, not confirmed yet.

## Decision

We take over Wildfire's item list **slot for slot**. The Wildfire maps then fit exactly, and the map mod's replacement list is no longer needed.

If that does not work out, or if we want to keep certain original weapons, we pick junk to replace ourselves. Candidates with the weakest stats: .38 S&W, Barracuda, Glock 17, Type-85, Thompson, MP53. Plus the free slots and useless items like golf clubs and cigars.

## Open points

- **Weapon stats:** They are probably inside the Wildfire executable. The table layout is known from the source code, so they can be read out in a targeted way. Names and descriptions are in a data file (`ITEMDESC.EDT`).
- **Graphics:** They are in the Wildfire data (item graphics in the interface and tilesets). The map mod's install script deletes them on purpose today.
- **New calibres:** VAL and VSS fire 9×39, the V-94 12.7 mm and the MP7 4.6 mm. The original has no such ammo. They need magazine slots (`magazines.json`, 60 slots, cannot add) and entries in `calibres.json`. The data will show how Wildfire solved this.
- **Dependent lists** need updating: Bobby Ray's, dealers, army weapon choice, mercs' starting gear.
- **Newer engine:** If a newer Stracciatella version can add slots, we would have to rebuild ja2-web ourselves with Emscripten. ja2-web is open source (GPL).

## Sources

- [mod-wildfire-maps: tactical-map-item-replacements.json](https://github.com/ja2-stracciatella/mod-wildfire-maps/blob/master/assets/wildfire-maps/Data/tactical-map-item-replacements.json)
- [Jagged Alliance 2 - Wildfire on Steam](https://store.steampowered.com/app/215930/)
- [GameSpot: Wildfire confirmed, exclusive details](https://www.gamespot.com/articles/jagged-alliance-2-wildfire-confirmed-exclusive-details-inside/1100-6079240/)
- [Jagged Alliance wiki: Weapons](https://jaggedalliance.fandom.com/wiki/Weapons)
- [Stracciatella wiki: Modding](https://github.com/ja2-stracciatella/ja2-stracciatella/wiki/Modding)
- [ja2-web (source and build)](https://github.com/Virtastic/ja2-web)
