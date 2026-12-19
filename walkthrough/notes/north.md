# North: Omerta, Drassen, Chitzena, SAM sites D15 and D2

Region notes for the in-game guide. Own words throughout; no source text copied. Game version: original JA2, Gold level (1.12), JA2 Stracciatella. Difficulty names: engine easy/medium/hard = Novice/Experienced/Expert in the game's menu.

Source tags used: [P §x] Patusco v1.3 · [DE page] jaggedalliance.de walkthrough (a9, a10, a2, b2, b13, c13, d13, d15, d2, bugs, quests) · [JAS page] jas-guide v1.12-ref (sectors, RPCs/NPCs) and its translated-archive walkthrough pages (marked JAS-archive, they mirror DE) · [GS p.x] GameStar 8/1999 · [SRC file] Stracciatella repository (assets/externalized/*.json, src/game/Strategic/*.cc). Caveat on [SRC]: I read these through a summarising fetch, not a checkout; re-check numbers against the repo before they go into the guide.

Level: 1 = nudge without names/places, 2 = names who/where, 3 = full solution or consequence.

## A9 (Omerta, landing sector)
- The team is dropped here from the helicopter at the start of a new game; Omerta (A9 and A10) is a ruined town that the army ransacked looking for rebels. — category: mechanic · level: 1 · sources: [DE walkthrough/a9], [P §5.1] · agree: yes
- The air space over A9 and A10 is marked in the engine table as covered by any SAM site (value 0), not by one specific site; meaning for helicopter safety unverified. — category: mechanic · level: 3 · sources: [SRC strategic-map-sam-sites-air-control.json] · single source
- Omerta cannot train militia and has no mine. — category: mechanic · level: 1 · sources: [SRC strategic-map-towns.json], [P §3.2 (hidden areas)] · agree: yes
- A first small fight happens at once: about 4 to 5 enemies spread around the landing area (one from the northwest, a pistol man from the east, some from the south and one last one beyond the southern house). — category: warning · level: 2 · sources: [DE walkthrough/a9], [JAS v1.12-ref/sectors] (~5) · agree: yes
- Engine garrison "welcome wagon" starts at only 3 regular troops (scaled by difficulty 70/100/125 percent), so the 4-5 of the guides likely include roamers; counts differ. — category: mechanic · level: 3 · sources: [SRC army-garrison-groups.json, army-compositions.json, strategic-ai-policy.json] · conflict: JAS and DE say about 5, engine garrison says 3
- Landing advice: move crouched and quickly from the drop point to the first house, or the northwestern enemy picks the team off; wait there, kill the first arrival, then let the rest come to you. — category: recommended · level: 3 · sources: [DE walkthrough/a9], [JAS-archive walkthrough/omerta] · agree: yes
- Pistol-armed enemies have short range, so a rifle or SMG man can wait for them to walk into his range; southern enemies arrive close and fall to quick unaimed shots. — category: recommended · level: 3 · sources: [DE walkthrough/a9] · single source (JAS-archive mirrors it)
- Mop-up route: through the bombed-out house south, into the next house; the last enemy usually shows when you leave that house by its south door. — category: recommended · level: 3 · sources: [DE walkthrough/a9] · single source
- Loot in A9: MP5K, Glock 17, Colt .45, machete, crowbar, canteen, some money; on Experienced difficulty or higher also a Type-85 SMG with a 30-round magazine. — category: loot · level: 2 · sources: [JAS v1.12-ref/sectors], [P §Strategy hints 10] · agree: yes (P confirms the Type 85 from the last Omerta enemy on Experienced)
- Newly hired mercs arrive at Omerta by default; the engine has a fixed grid spot in the start sector where equipment left behind is put. — category: mechanic · level: 3 · sources: [P §3.11], [SRC Quests.h START_SECTOR_LEAVE_EQUIP_GRIDNO] · agree: partly (P only says new hires land in Omerta)
- Moving the arrival point of new hires from Omerta to Cambria is possible once the central SAM site (I8) is yours; it saves walking. — category: recommended · level: 3 · sources: [P §3.11] · single source (outside this region)
- Pacos is a young boy near the south of the landing area. He refuses to talk to strangers (his mother forbade it) and runs home, so follow him. — category: essential · level: 2 · sources: [P §5.1.1], [DE walkthrough/a9], [JAS v1.12-ref/sectors] · agree: yes
- Fatima, Pacos's mother, wants proof before she helps. Give her Enrico's letter (the item in your starting kit); she then walks you to A10. — category: essential · level: 2 · sources: [P §5.1.1], [DE walkthrough/a9], [GS p.149 tip 1], [JAS v1.12-ref/sectors] · agree: yes
- Talk to Fatima in a friendly tone. — category: recommended · level: 3 · sources: [P §5.1.1], [GS p.149 tip 1 (friendly)] · agree: yes
- Fatima must walk with you from A9 east to A10; the team has to follow her there with everyone together. — category: mechanic · level: 3 · sources: [DE walkthrough/a9], [P §5.1.1] · agree: yes
- If Fatima and Dimitri are killed, the stairs to the hideout stay shut and the rebels are lost for good. — category: warning · level: 3 · sources: [P §5.1.1] · single source · missable
- If the rebels are betrayed, Omerta's loyalty drops to at most 10 and every other town loses two thirds of its loyalty; Omerta also starts at 0 loyalty if Miguel has not read the letter. — category: warning · level: 3 · sources: [SRC Strategic_Town_Loyalty.cc] · single source
- Omerta is the strongest rebel town (rebel sentiment 90): loyalty gains there are multiplied by a large factor, losses are damped. — category: mechanic · level: 3 · sources: [SRC Strategic_Town_Loyalty.cc] · single source
- Enemy attacks on Omerta cannot begin before day 2 at about 07:45; the script action "send soldiers to Omerta" sends 6, 12 or 18 soldiers by difficulty (plus roughly one seventh elite). — category: warning · level: 3 · sources: [SRC Strategic_AI.cc] · single source; trigger of that action not seen (see Conflicts and doubts) · time-limited
- Once the queen is awake the A9 garrison is turned into patrols and leaves. — category: mechanic · level: 3 · sources: [SRC Strategic_AI.cc] · single source
- In sector terrain the area south of A9 (between Omerta and Cambria) has a barn whose shed usually holds a gas can; exact sector not named. — category: loot · level: 2 · sources: [P §4.5, §2.8.1] · single source
- Items are randomised per game; a listed pickup may be missing on a given run. — category: mechanic · level: 1 · sources: [P §2.7 (Sir-Tech quote)] · single source

## A10 (Omerta, rebel house and entrance)
- A10 is the east half of Omerta; the entrance to the rebel hideout is a house here guarded by Dimitri at the door. — category: essential · level: 2 · sources: [P §5.1.1], [JAS v1.12-ref/sectors], [DE walkthrough/a10] · agree: yes
- Dimitri grumbles at Fatima for bringing strangers, then lets her through; nothing to worry about. — category: mechanic · level: 3 · sources: [DE walkthrough/a10] · single source
- Dimitri as a recruit: see the Recruits entries below; he is not available immediately, and the sources disagree on when. — category: recruit · level: 2 · sources: [see Conflicts and doubts] · conflict: see Conflicts and doubts
- Loot A10 (Experienced and up): a 9mm pistol magazine and TNT with a detonator attached. — category: loot · level: 2 · sources: [JAS v1.12-ref/sectors] · single source
- A10 has no garrison entry of its own in the engine (only A9 has the start garrison). — category: mechanic · level: 3 · sources: [SRC army-garrison-groups.json] · single source
- Time-sensitive: a merc who needs Dimitri must travel to Omerta; hire a cheap merc to fetch him instead of sending a whole squad back. — category: recommended · level: 3 · sources: [P §3.11] · single source
- Fatima's house is in A9; P lists it as a place to visit. — category: mechanic · level: 2 · sources: [P §5.1] · single source

## A10_B1 (rebel hideout)
- The hideout is a cellar below the A10 house; the engine names the land type "rebel hideout". — category: mechanic · level: 1 · sources: [SRC strategic-map-sectors-descriptions.json], [JAS v1.12-ref/sectors] · agree: yes
- Miguel (leader), Carlos and Ira are here; you meet them after Fatima's introduction. — category: essential · level: 2 · sources: [DE walkthrough/a10], [P §5.1.1], [GS p.149 tip 2] · agree: yes
- Miguel explains that the rebels lack food and ammunition and sends you to Father Walker in Drassen. — category: essential · level: 3 · sources: [P §5.1.1], [DE walkthrough/a10], [DE quests] · agree: yes
- Recruit Ira before leaving; she costs nothing, is level 2 with high wisdom and teaching skill (good first militia trainer) and some medical skill. — category: recruit · level: 2 · sources: [P §1.9.1], [JAS v1.12-ref/RPCs/Ira], [DE quests], [GS p.149 tip 2] · agree: yes
- Ira stats: HEA 76, AGI 72, DEX 91, STR 55, LDR 14, WIS 83, MRK 55, MEC 8, EXP 2, MED 40; Teaching Expert; $0 per day; starts with steel helmet, .38 Special, med kit. — category: recruit · level: 2 · sources: [P §1.9.1], [JAS v1.12-ref/RPCs/Ira] · agree: yes
- Dimitri stats: HEA 75, AGI 73, DEX 51, STR 71, LDR 21, WIS 56, MRK 77, MEC 71, EXP 12, MED 17; Throwing Expert (knives); forgetful; $0; starts with Desert Eagle, 2 throwing knives, steel helmet, flak jacket. — category: recruit · level: 2 · sources: [P §1.9.1], [JAS v1.12-ref/RPCs/Dimitri] · agree: yes
- Carlos stats: HEA 79, AGI 91, DEX 61, STR 68, LDR 38, WIS 71, MRK 67, level 4; Stealth and Throwing; $0; starts with Mini-14. Mech/explosive/medical figures are swapped between sources (see Conflicts and doubts). — category: recruit · level: 2 · sources: [P §1.9.1], [JAS v1.12-ref/RPCs/Carlos] · conflict: MEC/EXP/MED order
- Miguel stats: HEA 88, AGI 73, DEX 76, STR 83, LDR 98, WIS 80, MRK 85, level 6; Night Ops and Knifing; $0; starts with AKM, night goggles, combat knife. Also a very good militia trainer because of leadership 98. — category: recruit · level: 2 · sources: [P §1.9.1, §3.2], [JAS v1.12-ref/RPCs/Miguel] · agree: yes (mech/explosive swapped)
- Miguel and Carlos cannot be recruited at first. Patusco says five towns/mines are needed; jas-guide says two towns (five on Experienced/Expert). — category: recruit · level: 2 · sources: [P §1.9.1], [JAS v1.12-ref/sectors], [SRC Quests.cc FACT_PLAYER_OWNS_*], [GS p.149 tip 2] · conflict: 5 vs 2(+5) towns; engine facts test "whole towns under control" counts of 3, 5 and 6+ with Omerta
- Carlos follows Miguel: he becomes available together with or right after Miguel. — category: recruit · level: 2 · sources: [P §1.9.1], [JAS v1.12-ref/sectors] · agree: yes
- A free-recruit group: Ira, Dimitri, Carlos, Miguel all cost nothing ever, and Miguel does not ask for a raise. — category: recruit · level: 2 · sources: [P §1.9], [JAS v1.12-ref/RPCs] · agree: yes
- Miguel's friends: he likes Ira, Carlos, Dimitri and they like him; Ira, Miguel, Carlos like Dimitri too; Dimitri dislikes Stephen, Miguel and Carlos dislike Iggy, Ira dislikes Malice. — category: mechanic · level: 3 · sources: [JAS v1.12-ref/RPCs], [P §1.5] · agree: yes
- Crates in the upper part of the house hold ammo for guns you do not own yet, sometimes TNT. — category: loot · level: 2 · sources: [DE walkthrough/a10], [JAS-archive walkthrough/omerta] · agree: yes
- The engine knows Ira as "unhired and alive" only while she is in the A10 cellar; if she is left there she is waiting. — category: recruit · level: 3 · sources: [SRC Quests.cc FACT_IRA_UNHIRED_AND_ALIVE] · single source
- After leaving, plot a route to Drassen airport; expect a fight on the way. — category: recommended · level: 2 · sources: [DE walkthrough/a10] · single source
- First free squad advice: custom merc plus Ira plus one or two others is enough to take Drassen; hire only two or three on day one. — category: recommended · level: 2 · sources: [P §3.12, Strategy hints 2] · single source

## B13 (Drassen airport)
- B13 is Drassen's airport sector, the only airfield outside Meduna. Taking it opens Bobby Ray's mail-order deliveries and the helicopter's home base. — category: essential · level: 1 · sources: [DE walkthrough/b13], [P §5.2.4, §4.1], [SRC Map_Screen_Helicopter.cc] · agree: yes
- Enemy start count about 8 (JAS); the engine garrison starts at 10, of which 85 percent are administrators (weak green-shirt types), desired 12. — category: warning · level: 3 · sources: [JAS v1.12-ref/sectors], [SRC army-compositions.json] · conflict: 8 vs 10, but both small
- Approach in the DE guide: split the team, send the larger group right, let the smaller group cut the chain-link fence (wire cutters), wait at the houses, lure enemies with a shot into the air while one group lies hidden behind trees, then pin the last enemy behind the small plane using a running decoy. — category: recommended · level: 3 · sources: [DE walkthrough/b13], [JAS-archive walkthrough/drassen], [GS p.149 tip 3] · agree: yes
- Aim for the torso; headshots with handguns are rarely worth it. — category: recommended · level: 3 · sources: [DE walkthrough/b13] · single source
- Pablo is the shipment supervisor in the left hangar. Deliveries ordered at Bobby Ray's arrive here, in the crates in the building marked shipments. — category: essential · level: 2 · sources: [P §5.2.4], [DE walkthrough/b13], [GS p.149 tip 3] · agree: yes
- Pablo sometimes steals from your orders. A bribe of $100 (hand over bank cash with the cursor, not the "give" talk option; a poster says even $10 works) makes him stop; the log then says "Greased Pablo's palms". — category: recommended · level: 3 · sources: [P §5.2.4], [JAS v1.12-ref/sectors] · agree: partly (the engine marks bribed Pablo as non-stealing, theft counter halved)
- After something goes missing, threaten Pablo, then punch him; he returns goods (random: gas mask, Desert Eagle, stun grenade or two .38 SW) plus an apology. — category: recommended · level: 3 · sources: [DE walkthrough/b13], [P §5.2.4], [SRC Strategic_Event_Handler.cc] · agree: yes
- Do not attack Pablo once your militia holds the airport: they treat him as an enemy and he dies. — category: warning · level: 3 · sources: [P §5.2.4] · single source
- Killing Pablo brings Sal as a replacement; Sal is worse (he loses shipments outright). Killing Sal as well wrecks Drassen loyalty. — category: warning · level: 3 · sources: [P §5.2.4 (incl. Sir-Tech quote)], [JAS v1.12-ref/sectors], [SRC Strategic_Event_Handler.cc AddSecondAirportAttendant] · agree: yes
- If Drassen's loyalty is below 20 or the airport is in enemy hands, an order is lost completely. — category: warning · level: 3 · sources: [SRC Strategic_Event_Handler.cc] · single source
- Waldo is the airport mechanic (upper middle hangar). He tells you of a pilot hiding in the swamps and (per DE) where the first SAM site is, east of the Drassen mine. — category: essential · level: 2 · sources: [DE walkthrough/b13], [JAS v1.12-ref/sectors], [DE quests] · agree: yes
- If Waldo says you killed the helicopter's pilot, that was an army pilot; the pilot you need is still out in the swamps. — category: mechanic · level: 3 · sources: [P §5.2.3] · single source
- A helicopter sits at the airport waiting for Skyrider. — category: mechanic · level: 2 · sources: [DE quests], [SRC] · agree: yes
- The helicopter refuels at Drassen airport (and later Estoni) and is unusable if you owe Skyrider money or Drassen loyalty is low. — category: mechanic · level: 3 · sources: [SRC Map_Screen_Helicopter.cc, Quests.cc FACT_LOYALTY_LOW] · single source
- The garrison of B13 is not attacked before day 3, 06:30 (Drassen block). — category: warning · level: 3 · sources: [SRC Strategic_AI.cc] · single source · time-limited
- Gas: do not take the fuel out of Drassen; it is needed later. — category: recommended · level: 3 · sources: [P §3.11] · single source
- Bobby Ray's access comes with the airport: you can order guns from the laptop once B13 is yours. — category: essential · level: 1 · sources: [DE walkthrough/b13], [JAS-archive walkthrough/drassen] · agree: yes
- Order carefully: heavy orders cost a lot in shipping. — category: recommended · level: 2 · sources: [P §3.12, §2.8.2] · single source

## C13 (Drassen, centre: factory and bar)
- C13 is the middle sector of Drassen with a big factory building and a bar. — category: essential · level: 1 · sources: [P §5.2, §5.2.1], [DE walkthrough/c13] · agree: yes
- Enemy count about 5 (JAS); engine garrison 8, mostly administrators. — category: warning · level: 3 · sources: [JAS v1.12-ref/sectors], [SRC army-compositions.json] · conflict: 5 vs 8
- Place one or two mercs at the spot marked I when deploying; enemies stand there and an interrupt happens immediately, so put them down quickly or stay low. — category: warning · level: 3 · sources: [DE walkthrough/c13] · single source
- Second team splits into a prone group going to the trees and a group in tree cover; enemies arrive one at a time. — category: recommended · level: 3 · sources: [DE walkthrough/c13] · single source
- After the fight, talk to civilians in houses; they give tips, including about the factory. — category: essential · level: 1 · sources: [DE walkthrough/c13], [P §Strategy hints 7] · agree: yes
- Doreen runs the factory in the lower right of town and keeps children at work. The kids say so if you talk to them; they wish she would go away. — category: essential · level: 2 · sources: [P §5.2.1], [DE walkthrough/c13], [GS p.150 tip 4] · agree: yes
- Three ways to solve the Doreen quest: talk her into leaving (needs a merc with high leadership), shoot her, or talk her out first and shoot her afterwards. — category: subquest · level: 3 · sources: [P §5.2.1], [DE walkthrough/c13], [DE quests] · agree: yes
- Talk-down tone: P says friendly and stay friendly even when she snaps back; GS says friendly or direct repeatedly; DE says keep threatening. — category: recommended · level: 3 · sources: [P §5.2.1], [GS p.150 tip 4], [DE walkthrough/c13] · conflict: friendly vs threatening wording
- Let her leave the factory first, then kill her outside; shooting in front of the children hurts loyalty. Doing both (talk, then shoot) is worth an extra 2 percent Drassen loyalty compared with each alone. — category: recommended · level: 3 · sources: [P §5.2.1], [DE quests], [DE walkthrough/c13] · agree: yes
- Killing Doreen drops a key for the room at the back of the factory; the loot there includes E-boosters, R-boosters, 9mm magazines and an MP5K (items are partly random, the MP5K may be absent). — category: loot · level: 2 · sources: [DE quests], [P §5.2.1, §2.7] · agree: yes
- If you spared her, the key may be lying in a bathroom cabinet in a nearby house (not always); otherwise pick, kick or blow the lock. — category: loot · level: 3 · sources: [P §5.2.1], [DE walkthrough/c13] · agree: yes
- Trivia: if the merc Buzz kills her, another merc remarks on her old affair with Lynx. — category: secret · level: 3 · sources: [DE walkthrough/c13] · single source
- The bar in C13 belongs to Herve (one of the Santos brothers); he sells alcohol (stock: 12 beer, 6 wine, 9 spirits), which pays for the Father Walker bribe. — category: essential · level: 2 · sources: [JAS v1.12-ref/sectors], [SRC dealer-inventory-herve.json, dealers.json] · agree: yes
- Father Walker may be here: each morning the engine gives him a 50 percent chance to swap between the C13 bar and the D13 church, if neither sector is loaded. — category: mechanic · level: 3 · sources: [SRC Strategic_Event_Handler.cc], [P §5.2.2], [DE quests] · agree: partly (see Conflicts and doubts)
- Carmen the bounty hunter is sometimes in the C13 bar (lower left, Herve's bar). — category: subquest · level: 2 · sources: [JAS v1.12-ref/NPCs/Carmen], [P §6.3], [DE quests], [SRC strategic-map-npc-placements.json] · agree: yes
- Carmen goes to C13 on the day after you hand over a head and pays the next morning. — category: mechanic · level: 3 · sources: [SRC npc-placements, Strategic_Event_Handler.cc] · single source
- Devin the Irish explosives dealer may be in a Drassen bar; DE lists C13, P says south Drassen, the engine says D13. — category: recruit · level: 2 · sources: [P §1.9.1], [DE walkthrough/c13], [SRC strategic-map-npc-placements.json] · conflict: C13 vs D13
- A strategy tip: the soldiers roaming north of Drassen have longer-range guns; beating them gives decent weapons. — category: recommended · level: 2 · sources: [P §Strategy hints 4] · single source
- GS says the airport sector is of little use but C13 is worth visiting; most of what matters in town is here. — category: mechanic · level: 2 · sources: [GS p.149 tip 3-4] · single source
- Creature attacks (sci-fi only) can reach C13 with weight 25 of 100 each time the Drassen lair attacks. — category: warning · level: 3 · sources: [SRC strategic-map-creature-lairs.json] · single source
- Marbles can be picked up somewhere in Drassen (exact spot not given). — category: loot · level: 2 · sources: [P §2.8.1] · single source

## D13 (Drassen mine and church)
- D13 is the south sector of Drassen, containing a silver mine entrance, the mine office, a church and a bar. — category: essential · level: 1 · sources: [P §5.2], [SRC strategic-mines.json], [DE walkthrough/d13] · agree: yes
- Enemy count about 8 (JAS); engine garrison 9 with 75 percent administrators. — category: warning · level: 3 · sources: [JAS v1.12-ref/sectors], [SRC army-compositions.json] · conflict: 8 vs 9
- Assault idea: one SMG merc goes to the house and lies down on the roof, two lie in the tall grass in front, the right team uses the trash bin as cover; a shot in the air draws the guards into the grass. — category: recommended · level: 3 · sources: [DE walkthrough/d13], [JAS-archive walkthrough/drassen], [GS p.150 tip 6] · agree: yes
- When D13 is cleared the whole of Drassen is liberated; a liberation scene and loyalty bonus follow. — category: mechanic · level: 3 · sources: [DE walkthrough/d13], [SRC Strategic_Town_Loyalty.cc, Meanwhile.cc] · agree: yes
- Fred is the head miner, in the mine office at the bottom left. Talk to him: he gives some items and from then on the mine pays you daily. Nothing needs convincing; at most a couple of extra talk rounds. — category: essential · level: 2 · sources: [DE walkthrough/d13], [P §3.3], [JAS v1.12-ref/sectors] · agree: yes
- Until you talk to the head miner the mine pays nothing; securing it on day 1 brings early income. — category: recommended · level: 3 · sources: [SRC Strategic_Mines.cc], [P §3.12] · agree: yes
- Income is proportional to the town's loyalty and the share of sectors you hold; a low-loyalty mine pays little. — category: mechanic · level: 3 · sources: [SRC Strategic_Mines.cc], [P §3.3] · agree: yes
- JAS claims a loyalty above 30 percent (Expert) is needed before Fred pays; the engine has no such talk threshold in the code I saw (a "disloyal" flag below 50). — category: mechanic · level: 3 · sources: [JAS v1.12-ref/sectors], [SRC Strategic_Mines.cc] · conflict: threshold 30 vs 50
- The mine produces silver. Engine minimum production is 1000 and its ore lasts twice as long as a normal mine if it is the one chosen to run dry. — category: mechanic · level: 3 · sources: [SRC strategic-mines.json] · single source
- JAS gives a figure of $16,000 per day for D13 that does not fit the engine figure; do not use it. — category: warning · level: 3 · sources: [JAS v1.12-ref/sectors], [SRC strategic-mines.json] · conflict: see Conflicts and doubts
- One random producing mine will run dry; P reports it happened to Drassen, and it happened to Chitzena in another report. Nothing can be done about it. — category: warning · level: 2 · sources: [P §3.3], [SRC Strategic_Mines.cc] · agree: yes
- If the player attacks a head miner, the mine is shut for good and the town loses loyalty once. — category: warning · level: 3 · sources: [SRC Strategic_Mines.cc] · single source · missable
- Four times a day (09:00, 12:00, 15:00, 18:00) the mine produces and pays. — category: mechanic · level: 3 · sources: [SRC Strategic_Mines.cc] · single source
- Peter, the second Santos brother, keeps a bar in the upper right corner of D13 and sells alcohol too. — category: mechanic · level: 2 · sources: [JAS v1.12-ref/sectors], [SRC dealers.json] · agree: yes
- Father Walker is the church priest; he is in the church or in the C13 bar (see Quests). — category: essential · level: 2 · sources: [P §5.2.2], [DE walkthrough/d13], [GS p.150 tip 6], [DE quests] · agree: partly
- The sector also hosts the mine's surface-to-underground stair; the D13_B1 level is the first mine floor. — category: mechanic · level: 1 · sources: [SRC strategic-mines.json] · single source
- Devin, the explosives dealer, and Micky (buys bloodcat parts) can be placed here by the engine (Micky at game start, Devin on random days). — category: subquest · level: 2 · sources: [SRC strategic-map-npc-placements.json], [DE walkthrough/d13] · agree: yes
- Devin sells grenades, mines, C1/C4/TNT/HMX, detonators, wire cutters and a metal detector; stock is limited. — category: loot · level: 2 · sources: [SRC dealer-inventory-devin.json], [JAS v1.12-ref/RPCs/Devin] · agree: yes
- Devin can be hired ($800 per day, level 3, explosive 96, electronics and knifing), but then you can no longer buy from him. — category: recruit · level: 2 · sources: [P §1.9.1], [JAS v1.12-ref/RPCs/Devin] · agree: yes
- Killing Devin gives you a Commando and a pile of kit. — category: loot · level: 3 · sources: [P §2.8.2] · single source
- If you do not speak to Devin for more than three days he relocates to a random one of G9, D13, C5, H2, C6. — category: mechanic · level: 3 · sources: [SRC Strategic_Event_Handler.cc] · single source
- Treat all wounds with Ira, repair equipment, train militia first. — category: recommended · level: 2 · sources: [DE walkthrough/d13] · single source
- Train militia in each Drassen sector; later attacks hit airport, mine and town. — category: recommended · level: 2 · sources: [DE walkthrough/d13], [SRC Strategic_AI.cc] · agree: yes
- Drassen's sectors cannot be attacked before day 3, 06:30; the first counter-strike after the liberation scene sends 6, 9 or 12 troops (easy, medium, hard), to D13 half the time, else B13, else C13. — category: warning · level: 3 · sources: [SRC Strategic_AI.cc, Meanwhile.cc] · single source · time-limited
- The Drassen "town loyalty" is 30 rebel sentiment: gains count half as much as in Omerta. — category: mechanic · level: 3 · sources: [SRC Strategic_Town_Loyalty.cc] · single source

## D13_B1 (Drassen mine, first level)
- The first mine level can hold silver lumps, break lights, duct tape, tool boxes and sometimes TNT with detonator; contents are random. — category: loot · level: 2 · sources: [P §3.3], [DE walkthrough/b2 (silver in mines)] · agree: yes
- Silver lumps picked up can be added to the bank like cash. — category: loot · level: 2 · sources: [P §3.3], [DE walkthrough/b2] · agree: yes
- In sci-fi mode the Drassen mine may be the one infested (lair 1). D13_B1 is the mine exit (the warp to the surface leads to D13), about 7 creatures per JAS. — category: warning · level: 3 · sources: [SRC strategic-map-creature-lairs.json], [JAS v1.12-ref/sectors] · agree: yes
- No enemies in the mine levels in a normal game. — category: mechanic · level: 1 · sources: [JAS v1.12-ref/sectors], [SRC strategic-map-underground-sectors.json] · agree: yes

## E13_B1
- Second mine floor; in sci-fi this is the outer mine and the lair entrance sector (entrance of lair 1 is E13_B1). About 4 creatures per JAS. — category: warning · level: 3 · sources: [SRC strategic-map-creature-lairs.json], [JAS v1.12-ref/sectors] · agree: yes
- The mine sectors listed in the engine for Drassen are only D13 and E13 on level 1; deeper floors belong to the lair. — category: mechanic · level: 3 · sources: [SRC strategic-mines.json] · single source

## E13_B2
- Inner mine of the Drassen lair; stairs/ladder to F13_B2. About 4 creatures per JAS. — category: warning · level: 3 · sources: [SRC strategic-map-creature-lairs.json], [JAS v1.12-ref/sectors] · agree: yes
- Creature levels never appear unless sci-fi mode is on. — category: mechanic · level: 1 · sources: [SRC Creature_Spreading.cc], [DE bugs] · agree: yes

## F13_B2
- Inner mine; connects north (E13_B2) and south (G13_B2). About 4 creatures per JAS. — category: warning · level: 3 · sources: [SRC strategic-map-underground-sectors.json], [JAS v1.12-ref/sectors] · agree: yes

## G13_B2
- Lair entrance; about 7 creatures per JAS; a hole leads down to G13_B3. — category: warning · level: 3 · sources: [SRC strategic-map-creature-lairs.json], [JAS v1.12-ref/sectors], [DE bugs] · agree: yes

## G13_B3
- Lair sector; about 11 creatures; from here the passage in the upper centre leads north to the queen's level F13_B3. — category: warning · level: 3 · sources: [JAS v1.12-ref/sectors], [SRC strategic-map-underground-sectors.json] · agree: yes

## F13_B3
- Queen's chamber of the Drassen lair: the queen plus about 8 larvae, 7 teens and 9 adults. Killing her ends the infestation: all other creatures and the Tixa cave vanish. — category: warning · level: 3 · sources: [JAS v1.12-ref/sectors], [SRC Creature_Spreading.cc], [DE bugs] · agree: yes
- Easy kill advice: throw many explosives at her and detonate them; she drops several jelly portions usable on armour; the ichor can be harvested with jars. — category: secret · level: 3 · sources: [DE bugs] · single source (not Drassen-specific)
- Go in around midnight; a smell-masking elixir from Gabby protects the team; night vision, not UV goggles; bring listening bugs. — category: recommended · level: 3 · sources: [DE bugs] · single source
- Armour treated with the Comp-18 compound dissolves if jelly is put on top. — category: warning · level: 3 · sources: [DE bugs] · single source
- The sci-fi creature quest starts only when three or more lair mines are in your hands; one eligible mine is picked at random, so Drassen is not guaranteed. — category: mechanic · level: 3 · sources: [SRC Creature_Spreading.cc] · single source
- Spread: every 8.5, 7.5 or 6.5 hours (easy, medium, hard) with 6-12 new creatures; nightly attacks on town sectors: D13 weight 45, B13 30, C13 25. — category: warning · level: 3 · sources: [SRC Creature_Spreading.cc, creature-lairs.json] · single source
- A town sector eaten by creatures loses loyalty; militia is wiped when it is attacked unaided. — category: warning · level: 3 · sources: [SRC Strategic_Town_Loyalty.cc], [P §Mixed (Alma-case)], [DE bugs] · agree: yes
- Skip a lair visit and creatures breed back to useful numbers in 2-3 days (trainers' tip). — category: secret · level: 3 · sources: [DE bugs] · single source

## D15 (SAM site "Drassen")
- D15 is the SAM site east of the Drassen mine; none of the four SAM sites is known at game start. — category: mechanic · level: 1 · sources: [P §5.12], [DE walkthrough/b13], [SRC strategic-map-secrets.json] · agree: yes
- You learn about it from Waldo or Skyrider; Skyrider's first location hint is always this site. — category: mechanic · level: 2 · sources: [DE walkthrough/b13], [SRC Map_Screen_Helicopter.cc] · agree: yes
- D15 controls the airspace of the whole east of the map (roughly columns 11 to 16 and the north of columns 9 and 10), so Drassen airport and everything around it lies under it; the helicopter faces a shoot-down risk while the site is enemy-held. — category: mechanic · level: 3 · sources: [SRC strategic-map-sam-sites-air-control.json], [P §5.12] · agree: yes
- Garrison in the engine: 10 regular troops, no elites, no administrators; JAS says about 10, DE says 15 to 20. — category: warning · level: 3 · sources: [SRC army-compositions.json], [JAS v1.12-ref/sectors], [DE walkthrough/d15] · conflict: 10 vs 15-20
- Stealth approach: enter at night from the south, send a knife thrower (Dimitri in DE) east and around to the back of the building, outside the tank barriers; kill roamers quietly. — category: recommended · level: 3 · sources: [DE walkthrough/d15], [JAS-archive walkthrough/d15] · agree: yes
- Hide the other mercs in the trees and tall grass opposite the lantern at the gate; fire one unsilenced shot at the lantern so the guards run through its light and die against the dark. — category: recommended · level: 3 · sources: [DE walkthrough/d15] · single source
- Roof: cut a hole in the fence at the back, climb on the roof; the rooftop sniper is busy watching his comrades. — category: recommended · level: 3 · sources: [DE walkthrough/d15] · single source
- Second plan (Marco): two or three squads; marksmen with wire cutters from D16 cut the fence and take the roof; a ground squad from E14 uses trees; a third from D14. Expect 15 to 20 enemies, poorly armoured but many. — category: recommended · level: 3 · sources: [DE walkthrough/d15] · single source
- D14 is water per JAS terrain table, which contradicts DE's tree cover from D14. — category: warning · level: 3 · sources: [JAS v1.12-ref/sectors road types], [DE walkthrough/d15] · conflict
- After the fight, check among the gun emplacements: two or three soldiers usually hide there; one more may still be inside. — category: warning · level: 3 · sources: [DE walkthrough/d15] · single source
- The building has a locked room with no windows, needing explosives (shaped charge worked, plain kicking did not); inside are three ammo crates whose locks are trapped, shoot them open; DE warns the crates are electronically trapped. — category: loot · level: 3 · sources: [P §5.12, §2.3.3], [DE walkthrough/d15] · agree: yes
- Wire cutters are essential here; the B2 sector in Chitzena has some. — category: recommended · level: 2 · sources: [DE walkthrough/d15], [JAS v1.12-ref/sectors (B2 items)] · agree: yes
- Taking the SAM site is worth about 2.5 percent loyalty and a short Meduna "meanwhile" scene follows within 5 minutes, after which the queen sends a group of 3 + difficulty + (best progress percent / 15) troops. — category: warning · level: 3 · sources: [SRC Strategic_Town_Loyalty.cc, Meanwhile.cc, Strategic_AI.cc] · single source · time-limited
- Per DE: about a day after capture six enemies attack; bigger attacks follow a few days later; stay and train your own militia, do not leave before you have about 20 militia. — category: recommended · level: 3 · sources: [DE walkthrough/d15], [P §5.12] · agree: yes
- You can train militia at SAM sites, so do it at once. — category: recommended · level: 2 · sources: [P §5.12], [P §3.2] · single source
- A mortar can destroy a SAM site if you prefer. — category: secret · level: 3 · sources: [P §5.12] · single source
- Loot per JAS: none listed. — category: loot · level: 3 · sources: [JAS v1.12-ref/sectors] · single source
- Skyrider's talk reveals the D15 site first (one reveal per day at most); the other SAM sites follow only after the player has taken a SAM site. P says he tells all of them soon after you find him. — category: mechanic · level: 3 · sources: [SRC Map_Screen_Helicopter.cc], [P §5.2.3, §5.12] · conflict: all at once vs one by one
- Mike (late-midgame mercenary enemy) can appear at SAM sites; a lone elite with a G11. — category: warning · level: 3 · sources: [P §1.9.2, Strategy hints 23] · single source (patch era)

## A2 (Chitzena, ruins and tourists)
- A2 is the north sector of Chitzena with temple ruins; it is a tourist spot. — category: essential · level: 1 · sources: [P §5.6], [DE walkthrough/a2] · agree: yes
- Enemy count: about 16 per JAS, and DE calls it unusually many; the engine garrison is 10 (75 percent administrators). — category: warning · level: 3 · sources: [JAS v1.12-ref/sectors], [DE walkthrough/a2], [SRC army-compositions.json] · conflict: 16 vs 10
- Three enemies stand near the trees and two between the houses; the group that sees you first acts first. — category: warning · level: 3 · sources: [DE walkthrough/a2] · single source
- Tactics: two squads; one hugs the wall and shoots from kneeling then prone, the other pops out, fires once and returns; save before each risky step. — category: recommended · level: 3 · sources: [DE walkthrough/a2], [JAS-archive walkthrough/chitzena] · agree: yes
- Look behind pillars and statues; in GS tip one enemy hides at the entrance. — category: warning · level: 3 · sources: [DE walkthrough/a2], [GS p.151 tip 13] · agree: yes
- Yanni is the caretaker of the ruins; he gives the Chalice quest, but not to a team led by someone with weak leadership. — category: essential · level: 2 · sources: [P §5.6.2, Strategy hints 6], [DE walkthrough/a2] · agree: yes
- John and Mary Kulba, tourists from Cleveland, are stuck here and want a ride to Drassen airport; GS places them in a house. — category: essential · level: 2 · sources: [P §5.6.1], [DE walkthrough/a2], [GS p.151 tip 13], [JAS v1.12-ref/sectors] · agree: yes
- Loot in A2: 7.62 and 5.56 magazines, .45 SMG magazines, machete, throwing knife, Kevlar helmet, med kit. — category: loot · level: 2 · sources: [JAS v1.12-ref/sectors] · single source
- Do not hand John a weapon: you cannot recover it and he cannot use it. — category: warning · level: 3 · sources: [P §5.6.1] · single source
- The couple run funny animations in real-time movement. — category: secret · level: 2 · sources: [P §7.4.2] · single source
- A random terrorist (Annie, Joe or Jasmin) may be loose in Chitzena. — category: subquest · level: 2 · sources: [P §5.6, §6.3], [DE quests (B2)], [JAS v1.12-ref/NPCs/Carmen] · conflict: P and DE put terrorists in Chitzena, JAS NPC page does not
- Engine town data: Chitzena rebel sentiment 35, militia training allowed. — category: mechanic · level: 3 · sources: [SRC strategic-map-towns.json, Strategic_Town_Loyalty.cc] · single source
- Liberating Chitzena triggers a queen scene. — category: mechanic · level: 3 · sources: [SRC Meanwhile.cc] · single source
- Conquer-order tip: the official strategy guide suggests Omerta, Drassen, San Mona, Chitzena, Cambria. — category: recommended · level: 3 · sources: [P §3.1], [DE walkthrough/index] · agree: yes
- When a mine runs dry (B2, D13, H8 or I14) the queen's priority for the nearby garrisons drops to a quarter, so a dry mine is attacked less. — category: mechanic · level: 3 · sources: [SRC Strategic_AI.cc] · single source

## B2 (Chitzena, mine town)
- B2 is the south part of Chitzena with the silver mine office. — category: essential · level: 1 · sources: [P §5.6], [SRC strategic-mines.json] · agree: yes
- Enemy count about 12 per JAS; engine garrison 10, 75 percent administrators. — category: warning · level: 3 · sources: [JAS v1.12-ref/sectors], [SRC army-compositions.json] · conflict: 12 vs 10
- Tactics: two squads of two; left squad takes the first two houses, right squad goes behind a tree line where one enemy has his back turned. Draw guards from the mine house into a merc stationed in the woods. — category: recommended · level: 3 · sources: [DE walkthrough/b2], [GS p.151 tip 12] · agree: yes
- Expect heavy resistance at the mine house; a few shots from the left draw guards away, then shotguns reach them at the house. — category: warning · level: 3 · sources: [DE walkthrough/b2] · single source
- Head miner is Oswald (P, JAS); DE calls him Calvin, who is Grumm's miner. — category: essential · level: 2 · sources: [P §5.6], [JAS v1.12-ref/sectors], [DE walkthrough/b2] · conflict: Oswald vs Calvin
- Talk to him in the mine house next to the entrance; GS says the foreman's house stands right beside the mine entrance. — category: essential · level: 2 · sources: [GS p.150 tip 12], [DE walkthrough/b2] · agree: yes
- Mine type silver; engine minimum production 500, much less than Drassen. JAS gives $2,400 per day, unverified. — category: mechanic · level: 3 · sources: [SRC strategic-mines.json], [JAS v1.12-ref/sectors] · conflict
- Loot in B2: SKS, Mini-14, 5.56 and 5.45 magazines, 12 gauge buckshot, throwing knife, Kevlar vest and helmet, crowbar, wire cutters. — category: loot · level: 2 · sources: [JAS v1.12-ref/sectors] · single source
- Chitzena's mine can be the one chosen to run dry. — category: warning · level: 2 · sources: [P §3.3], [SRC Strategic_Mines.cc] · agree: yes
- Terrorists Annie, Jasmin and Joe are listed as random visitors here. — category: subquest · level: 2 · sources: [P §5.6], [DE quests] · agree: partly

## B2_B1 (Chitzena mine)
- Empty mine floor; if you need cash, silver nuggets lie around inside; no enemies. — category: loot · level: 2 · sources: [DE walkthrough/b2], [JAS-archive walkthrough/chitzena], [SRC strategic-map-underground-sectors.json] · agree: yes
- Break lights, duct tape, tool boxes, TNT may also lie here (random). — category: loot · level: 2 · sources: [P §3.3] · single source

## D2 (SAM site "Chitzena")
- D2 is the north-west SAM site beside Chitzena; it controls the airspace of the whole west and north. — category: mechanic · level: 2 · sources: [P §5.12], [SRC strategic-map-sam-sites-air-control.json] · agree: yes
- Garrison in engine: 9 troops, 10 percent elites. JAS about 10. — category: warning · level: 3 · sources: [SRC army-compositions.json], [JAS v1.12-ref/sectors] · agree: yes
- Two-squad plan: one waits in C2, one in D3, rest, wait for night, then enter D2 together (accept the coordinated arrival). — category: recommended · level: 3 · sources: [DE walkthrough/d2], [JAS-archive walkthrough/d2] · agree: yes
- Squad 1 cuts the fence on the west side level with the barracks; squad 2 lands mid-sector near the road, shoots the gate guards, climbs the barracks and control-room roofs. — category: recommended · level: 3 · sources: [DE walkthrough/d2] · single source
- Light cones of the lanterns make the approach tight. — category: warning · level: 3 · sources: [DE walkthrough/d2] · single source
- A smoke grenade through the door clears the barracks or control room before storming. — category: recommended · level: 3 · sources: [DE walkthrough/d2] · single source
- Alternative stealth plan: approach from E2 going north, drop marksmen in the water by the small island, camouflage, roof first, crawl past windows (standing interrupts), then open fire together; four or five soldiers remain around the guard hut. — category: recommended · level: 3 · sources: [DE walkthrough/d2] · single source
- Wire cutters, camouflage clothing and smoke grenades are the useful kit. — category: recommended · level: 2 · sources: [DE walkthrough/d2] · single source
- Items per JAS: sun goggles, extended ear, camo kit, energy booster, Mini-14. — category: loot · level: 2 · sources: [JAS v1.12-ref/sectors] · single source
- After capture train militia quickly with one or two trainers (DE suggests Scully and Raider). The queen will counterattack. — category: recommended · level: 3 · sources: [DE walkthrough/d2], [P §5.12] · agree: yes
- Mike may hide in the control room or barracks. — category: warning · level: 3 · sources: [DE walkthrough/d2], [P §1.9.2] · conflict: P says random midgame
- Capturing D2 triggers a queen scene (the "NW SAM" scene) about 5 minutes later and the queen then sends a group of 3 + difficulty + progress/15 troops here. — category: warning · level: 3 · sources: [SRC Meanwhile.cc, Strategic_AI.cc] · single source · time-limited
- The D2 site (SAM one) is the first of four in the engine's list: D2, D15, I8, N4. — category: mechanic · level: 3 · sources: [SRC strategic-map-sam-sites.json], [P §5.12] · agree: yes
- The rebel sentiment gain from a captured SAM is +2.5 percent loyalty; losing it costs the same. — category: mechanic · level: 3 · sources: [SRC Strategic_Town_Loyalty.cc] · single source

## B15 (wilderness, swamp)
- One of the four random Skyrider start sectors (also C16, D12, E14). JAS calls B15 and C16 swamp. — category: secret · level: 2 · sources: [SRC strategic-map-npc-placements.json], [DE walkthrough/b13], [JAS v1.12-ref/sectors] · agree: yes
- A shed here holds two full gas cans (reported once). — category: loot · level: 2 · sources: [P §2.8.1] · single source
- Terrain: swamp. — category: mechanic · level: 1 · sources: [JAS v1.12-ref/sectors] · single source

## C16 (wilderness, swamp)
- Possible Skyrider location; patrol group "A15, C15, C16" of 8 soldiers walks through here. — category: warning · level: 2 · sources: [SRC npc-placements, army-patrol-groups.json], [JAS v1.12-ref/sectors] · agree: yes

## D12 (wilderness)
- Possible Skyrider location; patrol group C10-C11-D11-D12 of 7 soldiers walks through. — category: warning · level: 2 · sources: [SRC npc-placements, army-patrol-groups.json] · single source

## E14 (wilderness, swamp)
- Possible Skyrider location; JAS lists E14 as his swamp and also staging sector for the D15 ground assault. — category: secret · level: 2 · sources: [JAS v1.12-ref/sectors], [DE walkthrough/d15], [SRC npc-placements] · conflict: JAS lists only E14, DE says B13/B15/C16/D12/E14
- Patrol E12-E15 of 10 soldiers runs near. — category: warning · level: 3 · sources: [SRC army-patrol-groups.json] · single source

## Other wilderness sectors (A11-E16, A2 area)
- B10-B12 patrol of 6; A8-B8-B9 patrol of 6; A11-A14-D14 patrol of 7; C8-C9-D9 patrol of 6; E8-E11-F11 patrol of 10. Soldiers roam these roads and carry longer-range guns. — category: warning · level: 3 · sources: [SRC army-patrol-groups.json], [P §Strategy hints 4] · agree: yes
- Terrain from JAS: farmland A11, forest A12 and C11, woods A13, woods-with-road B10, water B14 and D14. — category: mechanic · level: 1 · sources: [JAS v1.12-ref/sectors] · single source
- E11 is one of the random weapon-cache sectors (one of five; at least one has a stash). — category: loot · level: 2 · sources: [P §2.8.1], [SRC strategic-map-cache-sectors.json via coverage notes] · agree: yes
- The ice cream truck and its driver Hamous roam D3, D7, D9, F12, G6 (changes daily); recruit Hamous ($250, level 2, stealthy) for the truck. — category: recruit · level: 2 · sources: [P §4.2, §1.9.1], [SRC npc-placements.json], [JAS v1.12-ref/RPCs/Hamous] · conflict: P lists D11 and G6 too
- Leadership: Skyrider, Hamous and Yanni refuse you if your leading merc has too little leadership. — category: warning · level: 2 · sources: [P §Strategy hints 6] · single source
- A drivable truck for fuel: gas cans in the barn south of Omerta, B15 shed, Alma. — category: loot · level: 2 · sources: [P §2.8.1, §4.5] · single source
- Squad moves near D2: C2 north of the SAM site, D3 east, E2 south for the stealth plan. — category: mechanic · level: 2 · sources: [DE walkthrough/d2] · single source
- Air route: Skyrider's hover rules (10-minute warning, 20-minute forced return) apply over wilderness. — category: mechanic · level: 3 · sources: [SRC Map_Screen_Helicopter.cc] · single source

## Quests

### DELIVER_LETTER (Enrico's letter to Miguel)
- Trigger: starts by itself at the beginning of a new game. — level 1 · sources: [SRC Quests.cc], [P §5.1.1], [DE quests]
- Steps: win the first fight in A9, talk to Pacos, give the letter to Fatima, follow her to A10 and down to Miguel. — level 2 · sources: [P §5.1.1], [DE walkthrough/a9, a10], [JAS v1.12-ref/sectors]
- Reward: Ira (free), later Miguel, Carlos and Dimitri; the rebels support you; Omerta loyalty depends on it. — level 2 · sources: [P §1.9.1], [DE quests], [SRC Strategic_Town_Loyalty.cc]
- Consequences: killing Fatima and Dimitri closes the hideout; if the letter is never read, Omerta starts at 0 loyalty (halved start). — level 3 · sources: [P §5.1.1], [SRC Strategic_Town_Loyalty.cc]
- Can be missed: not really, but can be spoiled by violence against the rebels. — level 3 · flag: missable
- Timing: do it on day one; the queen will not attack Omerta before day 2, 07:45. — level 3 · sources: [SRC Strategic_AI.cc] · time-limited

### FOOD_ROUTE (food for the rebels, Father Walker)
- Trigger: Miguel asks you to get food to the hideout and names Father Walker in Drassen. — level 2 · sources: [P §5.1.1, §5.2.2], [DE quests], [GS p.150 tip 6]
- Steps: liberate Drassen; find Father (church in D13 or the C13 bar; random daily); buy alcohol from Herve or the D13 shop (a bottle of wine or two or three beers); give it to him and speak to him. P says use Ira if your merc's leadership is poor. — level 3 · sources: [P §5.2.2], [DE quests], [GS p.150], [JAS v1.12-ref/sectors]
- Father gets talkative when drunk (drunkenness is random 0-3 each day) and reveals Deidranna's use of dead bodies (a sci-fi hint) plus nurse Jenny Walden in Cambria. — level 3 · sources: [P §5.2.2], [DE quests], [SRC Strategic_Event_Handler.cc, Facts.h]
- Reward: more loyalty in rebels' eyes and free recruits; DE says return to Omerta a few days later and Miguel gives Dimitri. — level 2 · sources: [P §5.2.2], [DE quests] · conflict on Dimitri
- Can be missed: no hard deadline, but waiting a long time wastes rebel goodwill. — flag: none

### FREE_CHILDREN (Doreen)
- Trigger: talk to the children or civilians in C13. — level 2 · sources: [P §5.2.1], [DE walkthrough/c13], [GS p.150 tip 4]
- Steps: send a high-leadership merc to talk Doreen into leaving, or kill her (outside the factory, preferably after she left). — level 3 · sources: [P §5.2.1], [DE quests]
- Reward: Drassen loyalty up; extra 2 percent if you do both; her key gives access to the back room. — level 2 · sources: [P §5.2.1], [DE walkthrough/c13]
- Consequences: killing children or civilians hurts loyalty a lot; kids give the largest loss values. — level 3 · sources: [SRC Strategic_Town_Loyalty.cc]
- Can be missed: no; no timing. — flag: none

### CHOPPER_PILOT and ESCORT_SKYRIDER
- Trigger: after the airport is yours, Waldo (or a local, or Father's church girl) tells you of a pilot in the swamps; a hint gives the compass direction. — level 2 · sources: [DE walkthrough/b13], [P §5.2.3], [SRC Facts.h SKYRIDER_HINT_GIVEN]
- Steps: find him in B15, C16, D12 or E14 (random, he is usually in a house), talk friendly with a merc of decent leadership (opinion needed 30), recruit as escort and walk him to the helicopter in B13. — level 3 · sources: [SRC npc-placements.json, script-records-NPCs.json], [P §5.2.3, Strategy hints 6]
- Reward: use of the helicopter; he later reveals the SAM sites. — level 2 · sources: [DE quests], [P §4.1]
- Consequences: Skyrider cannot be used if you owe him money or Drassen loyalty is low; three SAM hits kill him; the airspace over unconquered SAM sites is dangerous. — level 3 · sources: [SRC Map_Screen_Helicopter.cc, Quests.cc]
- Can be missed: he can be found any time; just not before B13 is taken. — flag: none

### ESCORT_TOURISTS (John and Mary Kulba)
- Trigger: talk to them in A2 after clearing the sector. — level 2 · sources: [P §5.6.1], [DE walkthrough/a2], [GS p.151 tip 13]
- Steps: recruit them as escort and walk them to Drassen airport (B13); both should reach it alive; John should not carry a weapon. — level 3 · sources: [P §5.6.1], [SRC script-records-NPCs.json]
- Reward: about $2,000 (P: 2,000 to 3,000), and later a mailed Automag III (JAS five days after, DE says two, GS says modified weapons) through the Drassen delivery with an e-mail from John. — level 2 · sources: [P §5.6.1], [JAS v1.12-ref/sectors], [DE quests], [SRC Strategic_Event_Handler.cc] · conflict on count
- Consequences: Mary alone still ends the quest if John dies; the guns come only if John survives. — level 3 · sources: [SRC script-records-NPCs.json]
- Can be missed: yes if they die. — flag: missable

### CHITZENA_IDOL (chalice of Chance)
- Trigger: Yanni at A2 tells the story and sends you to Balime. — level 2 · sources: [P §5.6.2], [DE quests], [JAS v1.12-ref/sectors]
- Steps: steal the chalice from the Balime museum (L12) without killing Eldin, switch off the alarm, bring it back to Yanni. — level 3 · sources: [P §5.8.1], [DE quests]
- Reward: Chitzena loyalty to the maximum and a bonus in all other towns (P: +10). — level 2 · sources: [P §5.6.2], [DE quests], [SRC Strategic_Town_Loyalty.cc]
- Consequences: giving it to Kingpin instead lowers loyalty everywhere and loses the Balime militia option; killing Eldin sets Balime to 0. — level 3 · sources: [P §5.8.1], [DE quests]
- Can be missed: yes, depends on the Kingpin choice. — flag: missable

### KILL_TERRORISTS (Carmen bounty)
- Trigger: talk to Carmen in the C13 bar (or C5, G9); he gives a disk listing six wanted people. — level 2 · sources: [P §6.3], [DE quests], [JAS v1.12-ref/NPCs/Carmen]
- Steps: find disguised terrorists (named oddly in tactical), kill and decapitate with a blade, bring heads one at a time. — level 3 · sources: [P §6.3], [DE quests]
- Reward: $10,000 per head (P: ten to twenty-five thousand, half the real bounty), paid a day after delivery. — level 2 · sources: [P §6.3], [DE quests], [SRC Strategic_Event_Handler.cc]
- Consequences: not every terrorist appears every game; one is fixed in Grumm H2. — level 3 · sources: [P §6.3] · flag: missable
- Timing: Carmen moves between towns; he goes to C13 after a head was delivered. — level 3 · sources: [SRC npc-placements.json]

### Creatures (sci-fi only, affects Drassen mine)
- Trigger: three lair mines in player hands; random mine chosen. — level 3 · sources: [SRC Creature_Spreading.cc], [DE bugs]
- Steps: clean D13_B1 down to the queen at F13_B3. — level 3 · sources: [JAS v1.12-ref/sectors]
- Reward: end of the infestation and mine back. — level 3 · sources: [SRC] · flag: time-limited

## Timeline (order and counterattacks)
- Day 1, about 07:55: the queen's first situation check is scheduled; she makes no decisions until her first "meanwhile" scene wakes her. — category: mechanic · level: 3 · sources: [SRC Strategic_AI.cc] · single source
- About 5 minutes after the first battle is won (or the town left after it) a short scene with the queen and Elliot plays; on hard difficulty it wakes the queen, who sends soldiers (4 times difficulty) to the battle site. — category: mechanic · level: 3 · sources: [SRC Meanwhile.cc] · single source · time-limited
- The queen wakes after the player has taken 4, 3 or 2 sectors (easy, medium, hard); after that she reinforces thin garrisons from nearby patrols. — category: mechanic · level: 3 · sources: [SRC Strategic_AI.cc] · single source
- Day 2, 07:45: earliest attack on Omerta. Day 3, 06:30: earliest attack on Drassen. — category: warning · level: 3 · sources: [SRC Strategic_AI.cc] · single source · time-limited
- Liberating Drassen: scene about 5 minutes later, then the queen sends 6, 9 or 12 troops (easy, medium, hard), D13 half the time, else B13, else C13. — category: warning · level: 3 · sources: [SRC Meanwhile.cc, Strategic_AI.cc] · single source · time-limited
- Liberating Chitzena or capturing a SAM site gives the same type of scene (a "NW SAM" scene for D2, "NE SAM" for D15); a SAM scene is followed by a group sent to that site, bigger as the game goes on. — category: warning · level: 3 · sources: [SRC Meanwhile.cc, Strategic_AI.cc] · single source · time-limited
- The first town liberation adds a grace time before the queen pushes into the player's territory; the length is difficulty dependent (144, 96 or 48 hours for sectors just taken). — category: mechanic · level: 3 · sources: [SRC strategic-ai-policy.json] · single source
- A lost town triggers its own queen scene. — category: mechanic · level: 3 · sources: [SRC Meanwhile.cc] · single source
- Flower orders sent to the queen later trigger a funny scene 20-71 hours after the order. — category: secret · level: 3 · sources: [SRC Meanwhile.cc], [P §7.4.1] · agree: yes
- Only the high-value places are attacked: mines, airports and SAM sites; the town sectors were not seen to be attacked. — category: warning · level: 2 · sources: [P §2 (Q&A on attacks)], [SRC Strategic_AI.cc] · agree: yes
- DE's advice on the first counter-attacks: after D15 about one day to six enemies, bigger waves in the days after; train militia (20 or so) before moving the main team on. — category: recommended · level: 2 · sources: [DE walkthrough/d15], [P §5.12] · agree: yes
- Alma liberation (or a similar event) can lead creatures into the Drassen mine in sci-fi mode; a poster's squad was captured there and imprisoned in N7. — category: warning · level: 3 · sources: [P §surrender (Case 1)], [SRC Creature_Spreading.cc] · single source
- Enrico's e-mail event about Miguel exists as a scheduled event; its timing was not found. — category: mechanic · level: 3 · sources: [SRC Strategic_Event_Handler.cc] · single source

## Conflicts and doubts
- Dimitri's recruit rule: P and DE say recruit after Ira in A10; DE quests says Miguel gives him after the food quest; GS and DE a10 say later; engine marks him recruitable once Miguel is on your team. Sources conflict.
- Miguel and Carlos: P says five towns/mines; JAS says two towns (five on Experienced/Expert); GS says late; engine facts test whole towns held (3, 5, 6 or more with Omerta). Patch-era and difficulty effects unclear.
- Skyrider's locations: SRC and DE say B15, C16, D12, E14 (DE also lists B13 which is only the helicopter spot); JAS sector page lists only E14; JAS RPC page lists I14 and E14 and looks garbled; P says swamps within 3 sectors of Drassen.
- Hint source: Waldo (DE, JAS) versus church girl after Father (P) versus locals (P).
- Skyrider leadership: P says he will not join "with a 10+ leadership guy", likely meaning "without"; engine needs an opinion of 30 in friendly/direct approach.
- Head miner in Chitzena: Oswald (P, JAS, SRC profile 156) versus Calvin (DE b2, mirrored by JAS-archive); Calvin is Grumm's.
- Mine income: JAS gives $16,000 (D13) and $2,400 (B2) per day; engine minimum production is 1000 and 500; reconcile before use.
- JAS "30 percent loyalty needed for the miner" versus the engine's "disloyal below 50" flag.
- Enemy counts: JAS lists A9 ~5, B13 ~8, C13 ~5, D13 ~8, A2 ~16, B2 ~12, D2 ~10, D15 ~10; DE has D15 at 15-20; engine garrisons are 3, 10, 8, 9, 10, 10, 9, 10 (scaled by difficulty 70/100/125 percent, mostly administrators in towns).
- Father Walker location: P says either bar C13 or church D13; DE quests says mostly bars; GS says a shop or the church; engine swaps C13/D13 at random each morning. P's "northern sector church" disagrees with its own table (church is in D13, which is the southern sector).
- Doreen tone: friendly (P), friendly or direct (GS), threats (DE).
- Automags from the tourists: two (P, DE quests), one (DE a2), "modified weapons" (GS); delivery 5 days after (JAS) versus "a few days" (DE).
- Tourist reward: $2,000 (JAS, DE, GS) versus 2,000 to 3,000 (P).
- Carlos/Miguel mechanical, explosive, medical numbers appear swapped between P and JAS; check fadden.com.
- Terrorist locations: P and DE place terrorists in Chitzena/B2; JAS NPC page does not (Annie I14/G8, Joe C6, Jasmin G1).
- Hamous routes: P lists D3, D7, D9, D11, F12, G6; engine lists G6, F12, D7, D3, D9.
- Mike at D2 and SAM sites: patch-era report; engine data doesn't show him; may not apply to Gold.
- Pre-1.05 and exploit statements: P's enemy-AI view-blocking exploit (step out, shoot, step back), DE's note that creatures appear only if you enter around midnight and that skipping the Deidranna/Elliot scene blocks them, P's item-duplication section, and the Hummer duplication and Balime museum wall holes (outside this region). Treat all as patch-specific.
- Statements possibly 1.13-only: none found in this region.
- DE walkthrough pages carry a footer from the UB site; ignore.
- The SRC "send soldiers to Omerta" action: I did not find what triggers it; it may belong to a Miguel or Fatima dialogue; do not rely on it until verified.
- SRC data were read through a summarising fetch tool; fact numbers should be re-checked from the repository.
- GS reached pages 149-151 (tips 1-6 for Omerta and Drassen, 12-13 for Chitzena); the rest of GS was not read.
- D14 is water per JAS terrain table, yet DE's D15 plan lands a squad there under trees.
- JAS road-types table lists B15 and C16 as swamp but not E14, while its NPC list says "E14 swamp".
