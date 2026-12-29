# Notes on obscure tricks, the speed run and oddities

Collected on 2026-12-29 for the original JA2 (Gold patch level) in the engine version this repository builds. The guide entries made from these notes are in [guide/](../guide/), see [the decision](../../decisions/2026-12-29-obscure-tips.md). Own words throughout.

How each fact was checked:

- **source: file, function** — read in the engine source (JA2 Stracciatella, paths below `src/game`; `data:` means `assets/externalized`). This says what the engine does. It does not prove that somebody has played it this way.
- **sources agree** or **one source only** — not visible in the source, taken from the web.
- What NPCs say and do (their dialogue scripts) and what lies where (the maps) is binary game data that was not available. Facts that depend on it say so.

New source tags used here:

- `[SDA]` Speed Demos Archive, Jagged Alliance 2, https://speeddemosarchive.com/JaggedAlliance2.html
- `[BP <number>]` Bear's Pit forum, `https://thepit.ja-galaxy-forum.com/index.php?t=msg&goto=<number>`: 150624 (prisoners of war), 192719 (Slay)
- `[STEAM]` Steam discussion on Wildfire, https://steamcommunity.com/app/215930/discussions/0/1651043958646556115/

The other tags are in [README.md](README.md).

## The speed run

**The fastest known runs do not use capture. They walk one very good merc straight to the palace.**

- The run on Speed Demos Archive: Expert, 6 minutes 44 seconds of play in three segments, by Janis Lukss, 2008. — [SDA] · one source only
- He hires Magic alone (stealthy, agile, a good shot) with a silenced Uzi. A second merc is hired only for his two canteens and dismissed. Who is available at A.I.M. is random. — [SDA] · one source only
- Route: A9, by way of B9 and C9 to Cambria from the north, F9, K6, M3, N3, O3, P3. — [SDA]. The map data agrees that this can be walked: M3, N3, O3 and P3 lie in one line, M3–N3 by road, N3–O3 and O3–P3 through the town (data: `strategic-map-movement-costs.json`).
- P3 has only one neighbour on the surface, O3. All other sides are blocked. — source: data `strategic-map-movement-costs.json`
- Base strength at the start: M3 20, N3 20, O3 20, P3 32 (all elite). — source: data `army-garrison-groups.json`, `army-compositions.json`. How the difficulty changes these numbers was not checked.
- Edge switch: a squad starts at the edge it comes from. Stepping into a neighbouring sector and back in from there gives another start edge; the runner uses this at B9. — [SDA] · one source only
- F9 has a crate with none to two LAWs, at random; the runner restarted often for them. Both LAWs are fired at the palace. Worn LAWs can fail, so he saves before P3. — [SDA] · one source only, map data
- The minefields in P3 are always in the same places. — [SDA] · one source only, map data
- The queen dies in the first turn, upstairs. — [SDA]; agrees with "The queen" below
- Realistic or sci-fi mode makes no difference for a run this short. — [SDA]; the source agrees: only a creature quest that is already running delays the ending
- Other records found only as search excerpts, the pages did not open: speedrun.com lists Novice Any% in 4:58 (StuffSeven) and 100% in about 12 hours; NamuWiki mentions a run with Magic and a LAW on the palace wall. Their routes are unknown.

**The variant with capture (one merc is captured, breaks out and kills the queen)** is possible in the engine only with a detour:

1. The first capture always leads to Alma (I13), at the other end of the country. If no enemies are left in I13, it leads to N7 at once. — source: `Strategic/Queen_Command.cc`, `EnemyCapturesPlayerSoldier`
2. A merc held in I13 is stuck until one of your mercs enters I13. Merely entering it ends the quest "Held in Alma". — source: `Strategic/StrategicMap.cc`, `UpdateMercsInSector`
3. The next surrender leads to N7, even one made inside I13, and it takes everybody of your team in that sector along, the prisoner too. — source: `Tactical/Civ_Quotes.cc`, `SurrenderMessageBoxCallBack`; `EnemyCapturesPlayerSoldier`
4. After the questioning, N7 stays loaded with your mercs in it, as a squad. The queen, Joe and Elliot are taken back to the palace. — source: `Strategic/Meanwhile.cc`, `EndMeanwhile`
5. N7 to P3 is six moves on foot (N6, N5, N4, N3, O3, P3), all of them held by the army. — source: data `strategic-map-movement-costs.json`

So two mercs can get to N7 without a fight. Nobody was found who runs the game this way, and the last stretch is no shorter than the walk from Cambria.

## Surrender and capture

- Enemies offer surrender once per battle if fewer than four of your mercs are in the sector, no militia fight there and there are at least three enemies per merc. The one who offers must be visible and have at least half his life. — source: `TacticalAI/DecideAction.cc`, end of the "black" state
- It works on any day; the check for the day is commented out. Patusco reports a surrender in Omerta on the first day. — source: same place; [P §3.10] · agree
- There are only two captures per game: the first to Alma, the second to N7. While somebody is held in Alma and nobody has been there, and after the second one, beaten mercs die. — source: `DecideAction.cc`, `Tactical/Overhead.cc`, `Queen_Command.cc`
- Mercs who are knocked out are captured only if exactly two or three are down when the battle is lost. One alone, or four and more, are killed. — source: `Tactical/Overhead.cc` (end of a lost battle). A lone merc must therefore accept the offer while he is on his feet.
- Autoresolve: capture only from day 4, with two or three mercs left (no escorted people, no robot, no militia), all of them at 60% life or less, and at least two enemies per merc. — source: `Strategic/Auto_Resolve.cc`, `AttemptPlayerCapture`
- What capture does: bleeding stops, life is set to about half (at least 35), energy to 50, all gear is dropped into the prison sector, escorted people are killed, the others lose some morale. — source: `Queen_Command.cc`, `EnemyCapturesPlayerSoldier`, `CaptureSoldier`
- The contract stands still while a merc is a prisoner. — source: `Strategic/Strategic_Merc_Handler.cc`, `MercDailyUpdate`
- If a merc surrendered in A9, the enemies there are gone when your next mercs land. — source: `Tactical/Merc_Hiring.cc`, `MercArrivesCallback`; [P §3.10, case 2] · agree
- Lying to the queen is a check of the merc's wisdom and leadership against hers. — source: `Tactical/SkillCheck.cc`. What depends on it is in the scripts.

## The queen and the ending

- Her death ends the game, wherever and however it happens. No town, mine or quest is needed. Exception: while the creature quest is running, the game goes on until the creature queen is dead too. — source: `Tactical/Overhead.cc`, `Tactical/End_Game.cc`
- She starts upstairs in P3. When the palace is alerted, she runs for the stairs and is in the bunker from then on. — source: `TacticalAI/PanicButtons.cc`, `HeadForTheStairCase`; `DecideAction.cc`
- She does not run if you have been in the bunker and fewer than five defenders are left there, or if the bunker is yours. — source: same; `Strategic/Player_Command.cc` (`gfUseAlternateQueenPosition`). This settles the `disputed:` line of `palace-chimney`: both sides are right, it depends on the alarm.
- The cabinet in the bunker holds her own gear (auto rocket rifle, Spectra armour treated with Compound 18). If she is in the bunker when you come, the cabinet is empty and she wears it. — source: `Tactical/World_Items.cc`, `DeleteWorldItemsBelongingToQueenIfThere`
- The passage in O3 opens with any explosion within one tile of the statue. The remote works only from one room area of the sector. — source: `Tactical/End_Game.cc`, `HandleStatueDamaged`; `Tactical/Handle_Items.cc`, `StartBombMessageBox`; [STEAM] reports it with a grenade · agree
- Joe adds up the money you give him and answers differently from $10,000 in total. — source: `TacticalAI/NPC.cc`. That he then leaves is in his script; [P §5.13], [ND §6 Deidranna] · sources agree
- When the creature queen dies, all creatures in her sector die with her. — source: `Tactical/End_Game.cc`, `BeginHandleQueenBitchDeath`
- **Mines in N7:** a mine laid beforehand on the queen's way through N7 can kill her during the questioning, which ends the game. — [BP 150624] and a search excerpt of the Fandom page on Deidranna; they disagree whether it goes off on her way in or out. The source makes it plausible: the saved items of N7 are loaded for the scene (`Tactical/Tactical_Save.cc`), only your own team and the militia are safe from your mines (`TileEngine/Explosion_Control.cc`, `SetOffBombsInGridNo`), and the enemy avoids only mines he knows (`Tactical/PathAI.cc`). Her route is map and script data.

## People

- Head miners: Matt is always in Alma. Fred is in the first mine you enter (if that is Alma, he is drawn like the others). Oswald, Calvin and Carl are drawn for the rest. This explains why the sources contradict each other in `cambria-mine`, `grumm-mine` and `chitzena-mine`. — source: `Strategic/StrategicMap.cc`, `HandleQuestCodeOnSectorEntry`
- Terrorists: Elgin in H2 is always there, two to four of the other five are drawn (Novice mostly three or four, Expert mostly two or three), never two in one sector. Possible sectors: Slay F9, G1, G2, G8, I14; Annie B2, C6, G8, I14, L11; Chris F9, G1, G2, G8, L11; Tiffany B2, C6, G2, H14, I14; T-Rex B2, F9, G1, H2, H14. — source: `Tactical/Soldier_Profile.cc`, `DecideActiveTerrorists`, `g_terrorist_infos`
- Each terrorist killed gives the remaining ones better throwing weapons, up to mustard gas and a LAW; Kingpin's assassins get tougher the same way. — source: `Soldier_Profile.cc`, `MakeRemainingTerroristsTougher`, `MakeRemainingAssassinsTougher`
- Slay can be recruited: about a week, the contract can be extended, alone in a sector he disappears with 15% per hour, and Carmen attacks him on sight. He sits in a wheelchair but can walk. — source: `Tactical/Soldier_Profile.cc`, `RecruitRPC`; `Strategic/Hourly_Update.cc`; `StrategicMap.cc`, `HandleSlayDailyEvent`; `Tactical/OppList.cc`; `Tactical/Interface_Dialogue.cc`. How to win him over is in his script: threaten, beat, bandage, then recruit, or threaten and give him Carmen's disk; one player failed with version 1.07. — [BP 192719] · one source only
- Kingpin's assassins: when you enter a town sector, about 30% without militia, less with militia; they leave after three to five hours. San Mona is not among their towns. — source: `Soldier_Profile.cc`, `g_assassin_info`, `DecideOnAssassin`; `StrategicMap.cc`
- Mike joins the army at 50% progress, Iggy appears in C5 at 70%. If Iggy leaves you because you did not pay him, he joins the army as well. Either takes the place of one elite soldier in a battle you fight yourself. — source: `Tactical/Campaign.cc`; data `game.json`; `Strategic/Merc_Contract.cc`; `Tactical/Soldier_Create.cc`, `OkayToUpgradeEliteToSpecialProfiledEnemy`
- Larry: in a squad without an assignment he falls back into his habit if he has alcohol, boosters or a medical kit in his pockets, or if the sector has a bar (C5, C6, C13, D5, D13, H2), where he drinks on your account. The change builds up over hours and wears off in up to two days. — source: `Strategic/Hourly_Update.cc`, `HourlyLarryUpdate`
- M.E.R.C. mails after one or two days and starts with six mercs (Biff, Haywire, Gasket, Razor, Flo, Gumpy). Later, by day and money paid to Speck: Bubba 8 and $5,000, Larry 15 and $10,000, Numb 20 and $15,000, Cougar 25 and $20,000. Both must be reached; the check runs at random intervals. — source: data `mercs-MERC-listings.json`, `game.json`; `Laptop/Mercs.cc`
- Unhired A.I.M. mercs die in the background: at most one, two or three by difficulty, and only those you had a chance to hire. — source: data `game.json`
- The wedding on the Hicks farm: if Flo is the bride, Speck comments on it and Biff is not available for some days. Some mercs on your team lose morale over it, unless they hate her. The bride can be met on the farm later. — source: `Tactical/Interface_Dialogue.cc`, `Laptop/Mercs.cc`, `Tactical/Morale.cc`
- The Madame takes money from men only, and only exact amounts: $100 Carla, $300 Bambi, $400 Maria (while the rescue quest runs), $500 Cindy, double for two. — source: `TacticalAI/NPC.cc`
- Elliot: every scene with the queen counts up his beatings, even a skipped one, and his portrait changes in steps (from 4, 7, 10, 13 scenes); a last picture shows him shot. — source: `Strategic/Meanwhile.cc`; `Tactical/Faces.cc`, `InitFace`
- Madlab can build a second robot if the first is destroyed. — source: `Strategic/Strategic_Event_Handler.cc` (`FACT_ROBOT_READY_SECOND_TIME`). What he asks for is in his script.

## Mechanics

- Insurance: a death within an hour of signing pays nothing. Killed by your own team, or with no enemy in the sector, means an investigation of two to four days, longer each time. After two investigations every claim is investigated. — source: `Strategic_Merc_Handler.cc`; `Laptop/Insurance_Contract.cc`
- When the army takes a sector you have visited, each item left there is stolen with a chance of 5% per enemy, at most 90%. — source: `Strategic/Player_Command.cc`, `SetThisSectorAsEnemyControlled`
- After an autoresolved battle, three quarters of what the dead would have dropped is lost. — source: `Tactical/Tactical_Save.cc`, `AddDeadSoldierToUnLoadedSector`
- Idling costs loyalty: after 4 to 5 quiet days (by difficulty, up to two more later in the game) Enrico complains, and loyalty falls in all towns, more each further day. Fighting the army, taking a sector for the first time or visiting four new sectors in one day counts as activity. — source: `Strategic/Strategic_Status.cc`, `HandleEnricoEmail`, `LackOfProgressTolerance`; `Tactical/Tactical_Save.cc`
- Compound 18 works on flak jackets, Kevlar, the Kevlar leather jacket and Spectra. The jelly of the creature queen does the same. Putting one on armour treated with the other destroys the armour. — source: `Tactical/Items.cc`, table `Merge`
- Regeneration boosters: each further one on the same day does less. The effect of earlier ones wears off by one step every six hours. — source: `Tactical/Drugs_And_Alcohol.cc`
- Hospital supplies in Cambria: if four fifths or more are gone, only putting everything back clears the matter. — source: `Strategic/Strategic_Event_Handler.cc`, `CheckForMissingHospitalSupplies`. What the doctors do until then is in their scripts.
- Skipped scenes still have their consequences. — source: `Strategic/Meanwhile.cc`
- Cheat mode: with Ctrl held, type `gabbi` (German version: `iguana`) in the tactical view. The engine notes it in the history. — source: `Cheats.h`; `Tactical/Turn_Based_Input.cc`. Whether the browser passes the keys on was not tried.

## Refuted

- **"Wearing a Deidranna or Arulco T-shirt makes the enemy offer surrender"** ([ND §4 Weird items], NamuWiki excerpt). No code asks for the shirt in this decision; the T-shirts only appear where enemy equipment is chosen.
- **"Tixa and Alma must be taken before the questioning"** ([ND §4], [BP 150624]). Only the Alma quest must be over: enter I13, or have no enemies there. Tixa plays no part.
- **"Captured mercs are taken to Tixa"** (guide tip `capture-prisons`). The engine knows only I13 and N7; a comment says Tixa was planned once.
- **"Only a captured I.M.P. merc is questioned"** (guide tip `n7-captured`). There is no such check.
- **"Prisoners die of their wounds if you wait"** ([P §3.10], guide tips `capture-prisons`, `alma-prison-captured`). Bleeding is stopped at capture. Patusco saw it in an older version.
- **"The queen can be killed in N7 after the questioning or on a later visit"** ([P §3.10], [ND §4]). The scene sends her back to P3. Only the mines above remain.
- **"The tunnel O3_B1 has no enemies"** (guide tip `tunnel`, from [DE walkthrough/o3] and [GS tip 40]). The data puts 8 to 12 soldiers and 5 to 7 elites there, by difficulty, plus up to two more soldiers and one more elite. — source: `src/externalized/strategic/UndergroundSectorModel.cc`; data `strategic-map-underground-sectors.json`
- **"The wanted people cannot be hired"** (guide tip `terrorists-spotting`, from [ND §6 Bounties]). Slay can.
- **"Iggy appears after you have met Mike"** (guide tip `sanmona-iggy`, from [ND §6]). He appears at 70% progress; Mike appears at 50%, so it often looks that way.
- **"Three A.I.M. mercs always die"** (guide tip `hiring-deaths`, from [ND §1]). One, two or three at most, by difficulty.
- **"Compound 18 works only on Spectra"** (guide tip `items-armour`, from [ND §3]). See above.
- **"An overdose of energy boosters causes a heart attack."** The code for it exists but cannot be reached.

## Not verifiable here

- Whether a LAW breaks the wall of the palace. [SDA] and the NamuWiki excerpt say it does, [DE walkthrough/p3] says it does not. The strength of walls is map data.
- The LAWs in F9 and the mines in P3 (maps).
- Where the queen walks in N7, how many mines it takes and when they go off (map and script).
- How Slay is recruited, what Joe does with the money, what the doctors do after a theft (scripts).
- How the difficulty scales the army's start strengths; not looked up.
- A free Hummer by Ctrl-click without paying Dave (search excerpt only): the engine refuses to use it until a fact is set (`Tactical/Vehicles.cc`, `OKUseVehicle`), and that comes from a timer his script starts.
- Item duplication: only search excerpts, no details.
- Pages that did not open: Fandom (402), community.jaggedalliance.com, speedrun.com and NamuWiki (403), forum.jaggedalliance.de (timeout).
