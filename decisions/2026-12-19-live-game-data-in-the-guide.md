# Live game data in the guide: people, quests, secret places, enemies, items

- **Status:** implemented in engine build `459a8a0c854c` (patches `0006`–`0009`) and `guide.js`; iPad test pending
- **Date:** 2026-12-19; enemies and items, done tips, quest links, item marks, derived facts and the items of visited sectors added 2026-12-20

## Context

The [god mode idea](2026-12-19-god-mode-guide-from-engine-data-idea.md), asked for by the user on 2026-12-19 and 2026-12-20: a switch "Live game data (spoilers)" in the guide, for players who want to see everything without searching. The written guide says "Devin is in one of five sectors"; the engine knows which one.

## Decision

**Engine (patches 0006–0009).** `Module._ja2_world_report()` builds one JSON object and puts it into `window.__ja2World`; it returns 1, or 0 off the game's screens. It is built on demand, never per frame (about 40 KB), and only reads.

| Field | |
|---|---|
| `minute` | the game clock |
| `people` | every profile but vehicles: `id`, `name` (nickname), `full`, `kind` (`aim`, `merc`, `imp`, `rpc`, `npc`), `sector` and `level` (the soldier's sector for the player's team, else the profile's), `team`, `dead`, `recruited`, `escort`, `angry`, `left` (left Arulco), `away` (not put into the sector when it loads) |
| `quests` | all 30 slots: `id`, `name` (the engine's short English name from `QuestText.cc`), `state` (0 not started, 1 in progress, 2 done) |
| `facts` | the numbers of the story facts that are true (`Facts.h`, names in `QuestText.cc`). Most are stored as they happen. The others `CheckFact` works out from other state when the game asks (Doreen alive, spoke to a head miner, where Skyrider waits), and the fact array keeps whatever it found last time; the report works those out afresh and puts the array back afterwards |
| `secrets` | the secret places (Tixa, Orta, four SAM sites): `sector`, `sam`, `found` |
| `enemies` | each sector with any, surface and underground: `sector`, `level`, `troops`, `elites`, `admins` (garrison plus the enemy groups standing there), `moving` (of those, on the road to the next sector), `creatures`, `cats` (bloodcats) |
| `items` | the loaded sector: `sector`, `level`, `list` of `name`, `n` (the amount for money), `money`, `vis` (1 seen, 0/-1 not seen yet, -2 in a container, -3 buried, -4 hidden), `trap` (an armed bomb or mine), `grid`, `roof`; or `null` |

`Module._ja2_sector_items(sector, level)` gives the same item list for any sector the player has been to, into `window.__ja2Items` (from memory for the loaded sector, from its temp file for the others), and returns 0 for a sector never entered. `Module._ja2_mark_items(on)` makes the game state carry `itemMarks`.

The names come from the player's own game data at run time; nothing from it is stored in the repository.

**Guide.** In the Categories panel, "Live game data (spoilers)", off by default, shown only when the engine has the report, with its limits written right under it (see Limits). On:

- a **People** tab: can be recruited, the people of Arulco, the player's team, not on the map now, dead or gone; each with the full name, the state and a button that opens the sector on the map;
- a **Quests** tab: in progress, done, not started, with the guide's names for the quests and, as buttons, the places with tips for each (`quest:` in the sources);
- on the **map**, a dot in each sector with people (purple where someone can be recruited) and the number of enemies (red for soldiers, orange for creatures or bloodcats only);
- in the sector's entry, per level: "Who is here now" (the player's own team left out), "Enemies here now" with their kinds, and the items, traps and hidden ones first: of the loaded sector, of any sector the player has been to, and for the others why there is nothing to show;
- **hidden places** show once the engine says they were found, not only once a map there was loaded (since 2026-12-31 [also without the switch](2026-12-31-hidden-places-by-the-savegame.md));
- **done tips fold away:** a tip's `done:` line in the guide's sources says when it no longer applies (a quest done, a person recruited or dead, a fact, a sector without enemies, a secret place found; see `walkthrough/README.md`). The entry counts them, "Show" brings them back marked "done", and the book's badges leave them out;
- **item marks:** "Mark on screen" in the items of the loaded sector closes the guide and rings, on the tactical screen, every item the player has not seen and every trap, in the colour of its kind. The rings follow scrolling and picking up (`itemMarks` in the game state, framebuffer px, one per tile); the button "✕ Item marks" next to the book turns them off.

The report is read when the player opens the guide or taps in it, and half a second after a screen change for the badges; never from inside a call of the engine (the map read hooks; since 2026-12-20 the `ja2state` event, which fires inside the engine's frame), where its data may be half loaded.

Left out on purpose: unhired AIM and M.E.R.C. mercs (they live in the laptop, not on the map) and unused placeholder profiles (`RPC65`).

## Limits

What the live game data cannot show, because of how the game works, not because the engine or the guide lack something. The guide says the same under its switch.

- **Items of sectors never entered.** The game takes a sector's items from its map file only when the sector is first loaded, and decides then which of them exist (some are left to chance) and drops the enemies' gear. Before that, nobody knows them, not even the game. Visited sectors are covered.
- **Facts that belong to a conversation.** Some facts only mean something while a person speaks: who is speaking, who stands within a few tiles, whether a woman is talking, whether the NPC is wounded or bleeding. Outside a conversation they have no value, so the report leaves them at whatever they were.
- **Tips without a known end.** A tip folds away only where the guide's sources say what ends it. Tips about how something works (deliveries, militia, the helicopter) have no end and stay. The Cambria mine tip stays too: its point is defending the mine, not talking to the head miner.

## Tests

- Engine suite: the report from the test save (the team of five in B13, Miguel in A10, Pablo at the airport, the two quests started, a stored fact and two worked-out ones, the six secret places, enemies in B13 where the battle is, bloodcats, the eight items in crates at the airport), the items of B13 and none for the palace (P3, never entered), the item marks on and off, and the guide with the switch on, including the folded letter tip in Omerta.
- Guide suite: a made-up report on the stub page: the switch only with the report, the limits under it, the tabs, who is here, the enemies and items, the items of a visited and of a never-entered sector, the numbers on the map, the groups, the quests with their places, the done tips, Tixa found, the marks drawn over the canvas.

## Next

- More `done:` lines as the guide grows.
