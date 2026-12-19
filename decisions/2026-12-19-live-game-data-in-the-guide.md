# Live game data in the guide: people, quests, secret places, enemies, items

- **Status:** implemented in engine build `f99770b97b5d` (patches `0006`, `0007`) and `guide.js`; iPad test pending
- **Date:** 2026-12-19, enemies and items added 2026-12-20

## Context

Steps 1 to 4 of the [god mode idea](2026-12-19-god-mode-guide-from-engine-data-idea.md), asked for by the user on 2026-12-19 and 2026-12-20: a switch "Live game data (spoilers)" in the guide, for players who want to see everything without searching. The written guide says "Devin is in one of five sectors"; the engine knows which one.

## Decision

**Engine (patches 0006, 0007).** `Module._ja2_world_report()` builds one JSON object and puts it into `window.__ja2World`; it returns 1, or 0 off the game's screens. It is built on demand, never per frame (about 40 KB), and only reads.

| Field | |
|---|---|
| `minute` | the game clock |
| `people` | every profile but vehicles: `id`, `name` (nickname), `full`, `kind` (`aim`, `merc`, `imp`, `rpc`, `npc`), `sector` and `level` (the soldier's sector for the player's team, else the profile's), `team`, `dead`, `recruited`, `escort`, `angry`, `left` (left Arulco), `away` (not put into the sector when it loads) |
| `quests` | all 30 slots: `id`, `name` (the engine's short English name from `QuestText.cc`), `state` (0 not started, 1 in progress, 2 done) |
| `secrets` | the secret places (Tixa, Orta, four SAM sites): `sector`, `sam`, `found` |
| `enemies` | each sector with any, surface and underground: `sector`, `level`, `troops`, `elites`, `admins` (garrison plus the enemy groups standing there), `moving` (of those, on the road to the next sector), `creatures`, `cats` (bloodcats) |
| `items` | the loaded sector: `sector`, `level`, `list` of `name`, `n` (the amount for money), `money`, `vis` (1 seen, 0/-1 not seen yet, -2 in a container, -3 buried, -4 hidden), `trap` (an armed bomb or mine), `grid`, `roof`; or `null` |

The names come from the player's own game data at run time; nothing from it is stored in the repository.

**Guide.** In the Categories panel, "Live game data (spoilers)", off by default, shown only when the engine has the report. On:

- a **People** tab: can be recruited, the people of Arulco, the player's team, not on the map now, dead or gone; each with the full name, the state and a button that opens the sector on the map;
- a **Quests** tab: in progress, done, not started;
- on the **map**, a dot in each sector with people (purple where someone can be recruited) and the number of enemies (red for soldiers, orange for creatures or bloodcats only);
- in the sector's entry, per level: "Who is here now" (the player's own team left out), "Enemies here now" with their kinds, and in the loaded sector "Items here", traps and hidden items first;
- **hidden places** show once the engine says they were found, not only once a map there was loaded.

The report is read each time the guide draws, so it is current whenever the player looks.

Left out: unhired AIM and M.E.R.C. mercs (they live in the laptop, not on the map) and unused placeholder profiles (`RPC65`).

Items in other sectors are not in the report: the engine keeps them in the save's temporary files and loads them only with the sector. Item names come from the item data at run time.

## Tests

- Engine suite: the report from the test save (the team of five in B13, Miguel in A10, Pablo at the airport, the two quests started, the six secret places, enemies in B13 where the battle is, bloodcats, the eight items in crates at the airport) and the guide with the switch on.
- Guide suite: a made-up report on the stub page: the switch only with the report, the tabs, who is here, the enemies and items, the numbers on the map, the groups, the quests, Tixa found.

## Next

- Step 5 of the idea: facts, to hide tips that no longer apply.
- Point at hidden items on the tactical screen (the report has their grid numbers).
- Links from the quests to the guide's tips.
