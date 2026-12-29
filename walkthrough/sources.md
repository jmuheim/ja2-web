# Sources for the guide

Rated 2026-12-16 and 2026-12-19, best first. Game version of the guide: original JA2, Gold patch level (1.12), in JA2 Stracciatella; see [README.md](README.md).

Outside pages are not embedded in the game (see the idea file), so framing is only noted, not a criterion. Facts are taken over in our own words with a reference; no text is copied. Facts as such are not protected, but wording and structure are, which matters most for the CC BY-NC-ND and "all rights reserved" sources below.

## Rating at a glance

| # | Source | Version | Coverage | Reliability | Spoilers | Licence |
|---|---|---|---|---|---|---|
| 1 | JA2 Stracciatella source and data | engine | places, quests, screens, NPC placement | ground truth | full | data public domain, code SFI-SCLA |
| 2 | Patusco's JA2 Strategy Guide v1.3 | original 1.0x | widest: mercs, I.M.P., items, mechanics, every town, side quests | high | full | credit requested, no licence |
| 3 | jaggedalliance.de walkthrough, quests, tips | original 1.05–1.07 | 14 sector pages, 15 quests, beginner tips, I.M.P. | good, informal | full | all rights reserved |
| 4 | jas-guide (Tony), own v1.12 reference | 1.12 and Wildfire | sectors, mercs, weapons, items, Bobby Ray's, bugs, systems | good, systematic | full | CC BY-NC-ND 4.0 |
| 5 | fadden.com JA2 details | 1.12 | merc and item data, I.M.P. quiz | very high | low | not stated |
| 6 | GameStar 8/1999 tips | original 1.01–1.02 | thin walkthrough of all towns but four | medium | full | GameStar/IDG |
| 7 | Lilura1 retrospective walkthrough | patched original (1.07?) | 11 parts, whole campaign, laptop intro | medium, some errors | moderate | all rights reserved |
| 8 | Bear's Pit forum threads | mixed | I.M.P. quiz, merc rankings | varies | varies | forum posts |
| 9 | StopGame.ru walkthrough (Russian) | unclear | laptop, tactics, whole campaign | medium | full | StopGame |
| 10 | JA2 1.13 documentation | 1.13 only | — | for comparison only | — | — |

Not rated yet: the GameFAQs guides themselves and the original manual (copies to be read from `raw/`). StrategyWiki and GameFAQs sit behind Cloudflare checks; the user passed them by hand in their Chrome on 2026-12-19.

## StrategyWiki (first look, 2026-12-19)

- **URL:** https://strategywiki.org/wiki/Jagged_Alliance_2 — table of contents with Gameplay (controls, characters, map, tactics), a walkthrough page per town (Omerta, Drassen, Cambria, Alma, Chitzena, Grumm, San Mona, Estoni, Balime, Meduna) and appendices (weapons, enemies).
- **Depth:** thin; the wiki itself rates the guide at completion stage 0. The Drassen page has a few paragraphs per topic and agrees with the other sources (Skyrider in B15, C16, D12 or E14; Father Walker in D13 or C13). One extra fact: Bobby Ray's can also be reached from the links section of A.I.M.
- **Licence:** CC BY-SA (StrategyWiki's standard licence). Adds little beyond what the notes already hold.

## GameFAQs guide list (2026-12-19)

https://gamefaqs.gamespot.com/pc/197667-jagged-alliance-2/faqs lists four guides, none read yet:

| Guide | Author | Size, year | URL |
|---|---|---|---|
| Strategy Guide | ND | 136 KB, 2002 | https://gamefaqs.gamespot.com/pc/197667-jagged-alliance-2/faqs/2543 |
| Strategy Guide | BRobinson | v1.0, 36 KB, 1999 | from the list |
| Mercenary Stats | Velari | v1.0, 18 KB, 2006 | from the list |
| Sci-Fi Mode FAQ | GeorgesIV | v1.3, 13 KB, 2011 (listed under Wildfire) | from the list |

Rated 2026-12-19 from saved copies in `raw/` (facts in [notes/gamefaqs.md](notes/gamefaqs.md)):

- **ND (2002):** written for v1.03 US on Experienced. Very good on NPCs, merc choices and mechanics; no sector walkthrough, nothing on SAM sites; some slips and several early-patch bugs. Full spoilers. It supports Patusco on Conrad, Dynamo, Joe and Brewster, and jaggedalliance.de on Armand, Carmen, the Hicks wedding and Vince.
- **BRobinson (1999):** a Usenet FAQ for v1.0, before the patches. Thin and partly untested; medium spoilers.

GameFAQs guides belong to their authors; facts in our own words only.

## Jagged Alliance Wiki on Fandom (first look, 2026-12-19)

- **URL:** https://jaggedalliance.fandom.com/wiki/Jagged_Alliance_2 — readable in the user's Chrome (plain fetches get HTTP 402).
- **Licence:** CC BY-SA. The only source whose text may be adapted, but adapted text would have to be shared under the same licence; we keep writing in our own words.
- **Coverage:** the whole series, JA2 among it. Categories with JA2 content: Sectors (60 pages), Jagged Alliance 2 Quests (15: letter, food, Doreen, Hicks, Joey, helicopter pilot, Dynamo, Shank, Maria, tourists, chalice, bloodcats, terrorists and more), NPCs (56), Recruitable mercs (21), Traders (16), Terrorists (7), I.M.P. (7), and one category per town. Many pages are stubs (270 across the wiki).
- **Depth and quality:** quest pages are short but concrete (trigger, walkthrough, rewards). The JA2 overview explains the map and tactical screens, placement on entering a sector (along the edge you came from; an ambush puts the squad in the middle and rules out autoresolve) and that militia fight alone by autoresolve — facts missing elsewhere.
- **Contradictions settled by a third source:** the food quest page says Dimitri can be recruited after Father Walker sets up the supply line, as jaggedalliance.de does.
- **Version:** mostly the original; 1.13, Wildfire and Back in Action have their own categories.
- **Spoilers:** quest pages full.

## 1. JA2 Stracciatella source and data

- **URL:** https://github.com/ja2-stracciatella/ja2-stracciatella (branch master; our build is ja2-web v1.0.4 and may differ).
- **What it gives:** the authoritative lists of towns and their sectors, SAM sites, mines, underground levels, secret sectors, the weapon cache candidates (`assets/externalized/strategic-map-*.json`); the quest list (`src/game/Strategic/Quests.h`, titles in `QuestText.cc`); the screen and laptop page enums (`ScreenIDs.h`, `Laptop.h`); random NPC placements (`strategic-map-npc-placements.json`); map file naming (`GetMapFileName` in `StrategicMap.cc`).
- **Limits:** fixed NPC start sectors and recruitment rules live in the binary `prof.dat`, map files and dialogue scripts, not in readable data. No tactics or advice.
- **Use:** checks the place names and keys of every guide entry, and settles contradictions about where things are. Facts collected so far are in [coverage.md](coverage.md).
- **Licence:** `assets/externalized/*.json` public domain since commit 8287b98; the code is under the SFI-SCLA.

## 2. Patusco's JA2 Strategy Guide v1.3

- **Author, date:** Hélio "Patusco" Andrade; v1.0 2 Aug 1999, v1.3 19 Feb 2000.
- **URL:** http://www.sininen.de/Patusco13.txt (plain text, 254 KB); mirrors listed in the Bear's Pit thread https://thepit.ja-galaxy-forum.com/index.php?t=msg&th=3147. A copy for rating is in `raw/patusco-1.3.txt` (not committed).
- **Type, version:** a text FAQ, partly compiled from forum posts (the author says so and does not vouch for every line). Written for the original English release with patch notes up to 1.05; predates Gold. Nothing 1.13.
- **Coverage (its own sections):** merc stats, skills, training, relationships (1.1–1.6); M.E.R.C. (1.7); I.M.P. quiz, ability choice, starting gear (1.8); recruitable and other NPCs (1.9); weapons, attachments, ammo AP/HP, grenades, rocket rifles, LAWs, armour, item merging, where to buy (2.x); conquer order, militia, mines, range and accuracy, lockpicking, stealing, stealth, surrendering, saving time, money (3.x); helicopter, ice cream truck, Hummer, tanks, fuel (4.x); every town with its quests: Omerta, Drassen, Alma, Cambria, San Mona, Chitzena, Grumm, Balime, Tixa, Estoni, Orta, SAM sites, Meduna (5.x); creatures, bloodcats, terrorists, scientist and robot (6.x); difficulty, limits, flower service, tourists, item duplication (7.x).
- **Gaps:** no walk through the laptop sites as screens (A.I.M., Bobby Ray's, e-mail, files, finances, history); interrupts and sight only in passing.
- **Quality:** all spot checks right (SAM sites D2, D15, I8, N4 in 5.12; airport B13; hospital F8; Omerta A9/A10; Tixa J9; Orta K4). One loose sentence places Tixa "near the Cambria SAM site". Patch-specific bug and exploit notes (1.03–1.05) may not hold in Gold.
- **Spoilers:** full, including exploits.
- **Licence:** none; the author asks for credit if the guide is posted elsewhere. Facts in our own words with credit are fine.

## 3. jaggedalliance.de (German fan site)

- **URLs:** walkthrough index https://www.jaggedalliance.de/ja2/walkthrough/index.shtml (sector pages a9, b13, d15, c6, b2, d2, h3, i6, f8, h13, l12, j9, k4, n3, n7, bugs); quests https://www.jaggedalliance.de/ja2/walkthrough/quests.shtml (15 quests plus a trader table); beginner tips https://www.jaggedalliance.de/ja2/tips/anfangstips.shtml (by Dr.Kill); tactics index https://www.jaggedalliance.de/ja2/tips/index.shtml; I.M.P. help https://www.jaggedalliance.de/ja2/bse.shtml; stat training https://www.jaggedalliance.de/ja2/training.shtml (exploits, v1.05 notes).
- **Authors, date:** several (Dr.Kill, Fabrice, Severin Glaeser, Dark Magic); site copyright 1999–2002, I.M.P. page changed 2004.
- **Version:** original, 1.05–1.07 era; mentions sci-fi mode. The ub/ tree is Unfinished Business, excluded.
- **Coverage:** the walkthrough follows one route of 14 sectors plus N7 and the creature cave; no page for the I8 or N4 SAM sites. The quest page gives triggers, rewards and consequences.
- **Quality:** informal but consistent with Patusco. Contradictions with jas-guide's own pages: when Vince joins (Cambria loyalty vs. number of towns), enemy counts, whether B13 is a Skyrider location.
- **Disputed tip:** leaving weapons in militia sectors so the militia uses them. Patusco describes it too, and both predate 1.13; it is a known 1.13 feature, so whether the original does it is unclear. The guide names it as disputed.
- **Spoilers:** tips low to medium, walkthrough and quests full.
- **Licence:** the imprint (operator GAMIGO AG) reserves all rights and forbids copying without written permission. Facts in our own words only.
- **Framing:** `X-Frame-Options: sameorigin`. No ads, about 40 KB per page.

## 4. jas-guide: Tony's Jagged Alliance Series Systems & Tactics Guide

- **URL:** https://jas-guide.pages.dev (source https://github.com/tony9527167/jas-guide), author tony9527167, ongoing.
- **Two parts:**
  - **Own pages** (`/en/system/`, `/en/tactics/`, `/en/v1.12-ref/`): systems (combat, stealth and detection, night ops, AI), tactics, and a v1.12 reference: sectors with enemy counts and items, mercs, weapons, items, Bobby Ray's, bugs. Systematic and good. The `/en/wildfire-ref/` pages are Wildfire and must not be used.
  - **Archive** (`/en/resources/jaggedalliance.en/`): an English translation of jaggedalliance.de (same structure, sections, route, quests and credits; new wording). Some translation slips reported ("Assault Editor" for the I.M.P. merc Alter Ego, militia colour blue vs. green). Check the walkthrough pages for Wildfire influence; they state no version.
- **Spoilers:** full.
- **Licence:** CC BY-NC-ND 4.0 for the docs. It cannot grant rights to the translated German text, which stays all rights reserved. Facts in our own words with credit.
- **Framing:** no header; light static site, no ads, about 15 KB.

## 5. fadden.com JA2 details

- **URL:** https://fadden.com/gaming/ja2/ — Andy McFadden, after 2004.
- **Coverage:** merc and NPC stats, weapon and item tables, merge table, skills, the I.M.P. personality quiz with its effects. No places or quests.
- **Quality:** very reliable; taken from the 1.12 data.
- **Licence:** not stated. **Framing:** `SAMEORIGIN`. About 24 KB, no ads.

## 6. GameStar 8/1999, "Die Befreiung Arulcos"

- **URL:** https://download.gamestar.de/public/32900/32941/08_1999_tipps_ja2.pdf — German, 8 pages (magazine pp. 149–156), about 3.5 MB, no author named.
- **Version:** original with patches 1.01/1.02. Its weapon table predates 1.05 and is not usable.
- **Coverage:** 47 numbered tips on annotated maps: Omerta, Drassen, Alma, Chitzena, San Mona, Cambria, Balime, Grumm, Meduna, and E3, L10, N7, F10, I6. Missing: Orta, Tixa, Estoni, Cambria's mine, Skyrider, militia.
- **Quality:** agrees on B13, F8, A9/A10, N4; shallow. Miguel joining only late and the order of the chalice chain look version-specific.
- **Spoilers:** full, through to the end. **Licence:** GameStar/IDG.

## 7. Lilura1, Jagged Alliance 2 retrospective walkthrough

- **URL:** https://lilura1.blogspot.com/2017/04/Jagged-Alliance-2-Retrospective-Walkthrough-Part-I.html and following parts (11 parts, 2017 and 2019, plus a maps page).
- **Version:** patched original (jas-guide says 1.07, not Gold).
- **Coverage:** the whole campaign as a story; part I explains the laptop, I.M.P., A.I.M. and the strategic map. Friendly tone, good for beginners.
- **Quality:** contradictions found: the Cambria SAM site given as F8 instead of I8; the Hummer's location. Use only together with another source.
- **Licence:** all rights reserved. **Framing:** no header; about 190 KB, Google Tag Manager.

## 8. Bear's Pit forum (thepit.ja-galaxy-forum.com)

- **Threads:** personality quiz th=3569; merc rankings th=19219 and th=19212; solutions FAQ th=14552 (dead links); Patusco mirrors th=3147.
- **Use:** community views on mercs and the I.M.P. quiz. No quest guide. Much of the forum is about 1.13; check each post.
- **Access:** readable without login on 2026-12-16; on 2026-12-19 the server answered curl with 403 and the sandbox then blocked the host.

## 9. StopGame.ru, "Jagged Alliance 2: Прохождение"

- **URL:** https://stopgame.ru/show/2123/jagged_alliance_2_prohozhdenie — Mike Nillow, 23 Mar 2002, Russian.
- **Coverage:** A.I.M., I.M.P., M.E.R.C., relationships, travel, tactics, item combinations, a walkthrough Omerta to Meduna. Few sector coordinates (SAM sites only by direction).
- **Use:** a cross-check, nothing more.

## 10. JA2 1.13 documentation

- **URL:** https://1dot13.github.io/documentation/ — 1.13 only. Useful to recognise and mark statements in other sources that may hold only in 1.13.

## 11. Speed Demos Archive, "Jagged Alliance 2"

- **URL:** https://speeddemosarchive.com/JaggedAlliance2.html (Janis Lukss, 2008; tag `SDA`).
- **Coverage:** the notes on one run on Expert: which merc, the route, what to save before.
- **Use:** the fast way to the end; nothing else. See [notes/obscure.md](notes/obscure.md).

## Not usable

- discmaster.textfiles.com `jagged.txt`: a Jagged Alliance 1 guide.
- A Scribd copy of the GameFAQs FAQ by "ND" (2002): no readable text.
- gamepressure, neoseeker, IGN, MobyGames, Steam guides: nothing for JA2 found.

## Still to get

- **Fandom, StrategyWiki, GameFAQs:** delivered by the user as saved pages into `raw/`.
- **Original manual:** not on archive.org or replacementdocs. A copy is on manualmachine.com (behind Cloudflare, https://manualmachine.com/gamespc/jaggedalliance2/1118879-user-manual), and GOG reportedly ships it as a PDF with the game. It would fill the screen gaps (laptop sites, strategic map, interface).
