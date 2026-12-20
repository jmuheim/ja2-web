# A "god mode" for the guide: live facts from the engine

- **Status:** implemented (items of visited sectors; facts except those that belong to a conversation), see [Live game data in the guide](2026-12-19-live-game-data-in-the-guide.md)
- **Date:** 2026-12-19

## Context

The user asked (2026-12-19) how the [walkthrough and guide](2026-12-15-walkthroughs-in-game-idea.md) could use information from the engine, for players who want to see all the content without searching for it themselves: for example where hidden characters are right now.

A written guide can only say what is fixed. Much of JA2 is not: at game start and every day the engine decides where some people are, which of five weapon caches is real, where the bloodcats sit. The guide then says "Devin is in one of G9, D13, C5, H2 or C6". The engine knows which one. Now that the engine reports its state to the page ([game state](2026-12-19-game-state-to-javascript.md)), it can report this too.

## What the engine knows (checked in the v0.22.1 source)

| What | Where in the engine | What the guide could show |
|---|---|---|
| **Where every person is now** | `gMercProfiles[p].sSector` for all profiles (NPCs, recruitable characters, mercs); alive or dead (`bMercStatus`), recruited (`PROFILE_MISC_FLAG_RECRUITED`), angry (`PROFILE_MISC_FLAG3_NPC_PISSED_OFF`), left the country | "Who is here" in each sector's entry; a People tab: Devin today in D13, Carmen in C5, Hamous with the ice cream truck in F12; who can be recruited where; who is dead |
| **Random placements at game start** | the candidate sectors are in the engine's own JSON (`externalized/strategic-map-npc-placements.json`, `strategic-map-cache-sectors.json`, `strategic-bloodcat-placements.json`); the choice is the sector flag `SF_USE_ALTERNATE_MAP` and the profiles' sectors | which cache sector is the real one; which of the possible places a randomly placed character got |
| **Quests** | `gubQuest[30]`: not started, in progress, done; names in `QuestDescText` (English, in the source) | a Quests tab with the state of every quest; tips sorted into open and done |
| **Facts** | `gubFact[500]`: the game's story switches (e.g. a payment made, a person met); described in `FactDescText` | the guide hides tips that no longer apply and opens the next step ("you have the letter: go to Miguel") |
| **Secret places** | `externalized/strategic-map-secrets.json` (Tixa, Orta, four SAM sites) and whether each has been found | the guide's [hidden places](2026-12-19-guide-overlay.md) by the game's own flag instead of "a map there was loaded" |
| **Enemies per sector** | `SectorInfo[]`: `ubNumTroops`, `ubNumElites`, `ubNumAdmins`, `ubNumCreatures`; moving groups in the strategic group list | an enemy overlay on the guide's map: real strength, not what the player has seen |
| **Items in the loaded sector** | `gWorldItems` with grid position and visibility | "hidden items here": where, and which; with the [mercs' positions](2026-12-19-game-state-to-javascript.md) the guide could point at them on screen |
| **Items in other sectors** | stored in the save's temp files per sector | later: what lies where across the map |
| **Mines and towns** | mine income and the mine that will run dry (`externalized/strategic-mines.json` plus state), town loyalty | when a mine runs out, which town is close to revolting |

## How

- **Not every frame.** The game state goes out on every change and must stay small. This report is large and only needed when the guide is open: `Module._ja2_world_report()` returns a JSON string on demand, built between game cycles like the quick save hooks.
- **Names from the player's data.** Profile names come from the game data at run time (the player's own copy); quest and fact descriptions are in the engine source. Nothing from the commercial data goes into the repository.
- **One switch in the guide: "Live game data (spoilers)".** Off by default. On, the guide gets the People and Quests tabs, the enemy overlay and "who is here" in each sector's entry. The spoiler levels stay for the written tips.
- **Read only.** The report never changes the game. A "teleport the merc there" or "give me the item" would be a cheat menu, a different decision.

## Steps, smallest first

1. People: where everyone is, alive, recruited. Small, and it answers the user's example directly.
2. Quests and the found secret places.
3. Enemies per sector on the guide's map.
4. Items in the loaded sector, then across the map.
5. Facts: needs a table of which facts matter for which tip, written alongside the guide's entries.

## Effort

Steps 1 and 2 are about one session: one engine patch (the report), one guide tab, tests in the engine suite (the test save has five mercs in B13 and known people around Drassen). Steps 3 to 5 grow with the guide's data more than with the engine.
