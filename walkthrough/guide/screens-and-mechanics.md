# Screens and mechanics

## screen:laptop · Laptop
kind: screen
summary: Your laptop: e-mail, the mercenary agencies, your files and accounts. At the start of the game everything begins here.

### laptop-first-steps · essential
1. Read your mail before you spend any money.
2. The first mail holds the link and code for I.M.P., where you create your own merc. Then look through A.I.M. for the mercs you want.
3. Check that the A.I.M. mercs you want are free, then save before creating your merc, so you can start over if the result disappoints.
sources: P hints; L part1

### laptop-help · mechanic
1. The H key opens the game's help screen.
sources: L part1

### laptop-sites · mechanic
1. Not every site is on the first page.
2. The A.I.M. site has a Links page that leads to Bobby Ray's and the insurance firm. New sites appear as bookmarks once a mail tells you about them.
3. Some mails have several pages; the arrow button turns the page. The I.M.P. code is on the second page of the first mail.
sources: M p.4; M p.5; M p.14

## screen:laptop/aim · A.I.M.
kind: screen
summary: The Association of International Mercenaries, the main agency, open from the start.

### aim-contracts · mechanic
1. Contracts come in three lengths.
2. One day, one week or two weeks. The longer the contract, the less each day costs. Some mercs also want a medical deposit.
3. Extend a contract only when you can pay for two weeks; it is the cheapest per day. Paying for a merc's gear at hiring is rarely worth it.
sources: FAD stats; P §3.12

### aim-busy · mechanic
1. A merc who is away can still be reached.
2. Leave a message: they mail you whenever they are back.
sources: P hints

### aim-wisdom · recommended
1. Cheap mercs can grow into good ones.
2. Wisdom decides how fast a merc learns. Cheap, inexperienced mercs with high wisdom improve quickly, above all in marksmanship.
3. Medical, mechanical and explosives rise slowly; hire those as experienced specialists. A skill at 0 never improves.
sources: P hints; P §1.2; DE bse; L part1

### aim-prices-rise · mechanic
1. Mercs get dearer as they get better.
2. Each experience level raises a merc's fee.
sources: P §1.3

### aim-gear-trick · secret
1. Some expensive mercs come with expensive gear.
2. Hiring such a merc for one day and keeping their gear when they leave is a known trick.
sources: P hints; L part1

### aim-browse · mechanic
1. The member list can be sorted.
2. Sort by price, experience, marksmanship, medical, explosives or mechanical; clicking the same sort again reverses it.
3. Key M shows all portraits, F opens a merc's file, A the alumni page with stories of mercs who have left the business.
sources: M p.10; M p.11

### aim-deposit · mechanic
1. The medical deposit is not lost money.
2. A merc who leaves unharmed returns it in full, a hurt one returns part, a dead one nothing.
sources: M p.11; M p.13

### aim-arrival · recommended
1. New mercs arrive by helicopter, at first in Omerta.
2. You can move the arrival point to another sector you hold: switch on the airspace filter on the map and drag the gold icon there.
3. A merc busy elsewhere may arrive only some hours later.
sources: M p.13; M p.41

## screen:laptop/merc · M.E.R.C.
kind: screen
summary: A smaller, cheaper agency, run by Speck. It opens a little after the start.

### merc-daily · mechanic
1. M.E.R.C. works differently from A.I.M.
2. You pay by the day only; there are no weekly rates. New mercs join the agency during the game, and Speck mails you about them.
3. Some later arrivals, Cougar above all, are among the best mercs in the game. Pay what you owe: unpaid bills bring nagging mails from Speck.
sources: FAD stats; P §1.7; L part1; ND §1 MERC

### merc-newcomers · mechanic
1. The better people arrive only if you are a good customer.
2. The agency opens after one or two days with six mercs. Each newcomer needs a certain day and a certain sum paid to Speck.
3. Bubba: day 8 and $5,000. Larry: day 15 and $10,000. Numb: day 20 and $15,000. Cougar: day 25 and $20,000.
sources: SRC mercs-MERC-listings.json

### merc-larry · warning
1. One of these mercs has a habit. Do not let him get bored.
2. Larry falls back into it when he idles in a squad with alcohol, boosters or a medical kit in his pockets, or in a sector with a bar, where he drinks on your account.
3. Give him an assignment, keep those things out of his pockets, and do not park him in C5, C6, C13, D5, D13 or H2. Kept away from it all, he recovers within about two days.
sources: SRC Hourly_Update.cc

## screen:laptop/bobbyr · Bobby Ray's
kind: screen
summary: An online gun shop. It delivers only to an airport you hold.

### bobbyr-airport · essential
1. Bobby Ray's needs somewhere to deliver.
2. The shop opens once you hold the Drassen airport (B13); later you can also have goods sent to the Meduna airport (N3).
3. You reach the shop from the Links page of A.I.M. Talk to Pablo, who handles the shipments at Drassen, before opening the crates; see B13.
disputed: The manual only says you cannot collect before you hold an airport (M p.14); Patusco and jas-guide say the shop opens only then.
sources: P §5.2.4; JAS v1.12-ref/bobby-bay; M p.14

### bobbyr-freight · recommended
1. Shipping costs more than you might think.
2. Freight is charged by weight; overnight is the most expensive. Order only what you need.
3. Stock changes several times a day. Used goods are cheaper but damaged; repairing them yourself saves money.
sources: P §2.8.2; P §3.12; JAS v1.12-ref/bobby-bay

### bobbyr-order · mechanic
1. Ordering takes three steps.
2. Left-click items to put them in the cart (right-click takes them out), then on the order form choose the destination and the shipping speed, and press Order.
sources: M p.14

## screen:laptop/imp · I.M.P.
kind: screen
summary: The Institute for Mercenary Profiling: here you create your own merc, once, for a one-time fee and no salary.

### imp-code · essential
1. The access code is in your mail.
2. The code is in the mail from Psych Pro Inc. The test costs $3,000, and you can create only one merc.
3. The code is XEP624, on the second page of that mail.
sources: P §1.8; L part1

### imp-quiz · mechanic
1. Your answers to the questions decide your merc's skills.
2. Each answer may add a skill, an attitude or a trait. Your merc ends up with at most two skills, chosen from the ones your answers allowed. Two answers for the same skill make them an expert.
3. Aim several answers at the skills you want and pick harmless answers elsewhere, so nothing unwanted slips in. Some answers give weaknesses such as claustrophobia or nervousness. Your merc's personality is revealed in a mail on day 3. You may skip questions with Next; a developer said the game picks at random among all skills your answers allowed.
disputed: Which answers give weaknesses: fadden.com (taken from the game code) lists several that Patusco says do nothing.
sources: P §1.8.1; FAD main; DE bse; BR §5

### imp-points · recommended
1. Spend the bonus points where practice will not help.
2. You get 40 points for ten values that start at 55, up to 85. Wisdom decides how fast your merc learns and hardly rises later, so raise it first.
3. Marksmanship and agility grow quickly in play. Lowering a skill to 0 frees points, but that skill can then never improve. A common build is stealthy plus night ops with good marksmanship.
sources: P §1.8.2; DE bse; L part1; JAS tactics/early-game

### imp-traits · mechanic
1. Not every trait is what it seems.
2. The auto weapons skill only makes bursts more accurate. A psycho gets a bonus to hit; the trait shows only with weapons that can fire bursts, and full aim keeps the merc in check.
sources: BR §5; ND §3 Chances

### imp-gear · mechanic
1. Your merc's starting gear depends on their values.
2. Marksmanship 80 or more brings a submachine gun, less a pistol. A high medical, mechanical or explosives value brings a matching kit; skills bring matching items.
sources: P §1.8.3; DE bse

## screen:laptop/email · E-mail
kind: screen
summary: Mail from your employer, the agencies and your mercs.

### email-reminders · mechanic
1. Mail is how the game tells you about news.
2. Mercs you left a message for, new M.E.R.C. recruits and your I.M.P. merc's personality all arrive by mail. If you idle too long, Enrico urges you on.
sources: P hints; P §1.7; P §7.2

### email-read · recommended
1. Unread mail is shown in bold.
2. Read Miguel's mails: they warn about the loyalty of your towns and militia.
sources: M p.14; M p.56

## screen:laptop/files · Files
kind: screen
summary: A viewer for computer files you collect during the campaign.

### files-recon · recommended
1. There is background reading here.
2. At the start the only file is a reconnaissance report on Arulco. Worth a look before your first move.
sources: M p.15; M p.5

## screen:laptop/personnel · Personnel
kind: screen
summary: An overview of your mercs.

### personnel-compare · recommended
1. Use this page to decide whom to keep.
2. It shows each merc's values, inventory, kills and contract, and compares mercs side by side.
sources: M p.14; M p.15

## screen:laptop/insurance · Insurance
kind: screen
summary: Malleus, Incus & Staple, a life insurance for your mercs, linked from A.I.M.

### insurance-payout · mechanic
1. Insurance softens the cost of a death.
2. You pay a small premium per merc in advance. If an insured merc dies under contract, you get back the pay for the days he had left.
sources: M p.14

### insurance-worth · recommended
1. Insurance is optional.
2. ND finds it not worth the money if you play carefully.
sources: ND §1 Insurance

### insurance-claims · warning
1. The insurance firm reads the small print.
2. A merc who dies within an hour of signing is worth nothing. If your own team killed him, or no enemy was near, the firm investigates first, and the money comes days later.
3. After two investigations, every further claim is investigated.
sources: SRC Insurance_Contract.cc

## screen:laptop/finances · Finances
kind: screen
summary: Your bank account: salaries and purchases out, mine income in.

### finances-saving · recommended
1. Money is tight early on.
2. Start with two or three mercs plus your own, take the Drassen mine early, sell spare weapons, and buy damaged gear to repair.
3. The helicopter and Bobby Ray's freight are the biggest drains. Silver found in mines can be paid into your account.
sources: P §3.12; P §3.3

## screen:laptop/history · History
kind: screen
summary: A log of what has happened, including quests.

### history-quests · recommended
1. This page shows which tasks are still open.
2. Open quests are listed in red; finished ones turn black with a note.
sources: P hints

## screen:laptop/florist · Florist
kind: screen
summary: A flower delivery service.

### florist-joke · secret
1. Flowers can be sent anywhere, even to someone who will not enjoy them.
2. Send a bouquet to Meduna with a rude card and watch what happens a day later.
sources: P §7.4.1

## screen:map · Strategic map
kind: screen
summary: The map of Arulco: move squads, give assignments, manage militia, sector inventories and contracts.

### map-assignments · recommended
1. Mercs who stand around still cost money.
2. Give idle mercs an assignment: doctor, patient, repair, practice or train others.
3. Let two mercs share a job in shifts, so both stay rested. Mercs can sleep while riding in a vehicle. A merc who collapses from exhaustion takes long to recover.
sources: P §1.4; P §3.11; DE tips/anfangstips

### map-rest-before-attack · recommended
1. Tired mercs fight badly.
2. Move to the sector next to your target, rest, then attack.
sources: DE tips/anfangstips

### map-sector-inventory · loot
1. Check what is lying around after a fight.
2. The sector inventory shows items in a sector. After an attack on a town, the dead often leave armour, ammo and grenades.
3. Items shown greyed out belong to someone; taking them in sight of the owner causes trouble. If one of your mercs is in that sector, you can move an item straight into his inventory.
sources: P hints; P §5.5.3; M p.41

### map-depot · recommended
1. Keep your spare gear in one place.
2. A central town such as Cambria makes a good depot. Once the SAM site I8 is yours, you can have new mercs arrive there.
sources: DE tips/anfangstips; P §3.11

### map-two-squads · recommended
1. Two squads can attack one sector from two sides.
2. When sending the first squad, untick the option that jumps to the sector, then send the second.
sources: P hints

### map-meeting · mechanic
1. You do not have to enter a sector to notice someone there.
2. When a squad passes a sector with a notable person or vehicle, a message says you met someone.
sources: P §4.2; P §5.2.3

### map-time · mechanic
1. You control how fast time passes.
2. The clock runs paused or at 5, 30 or 60 game minutes per second; the space bar toggles pause. The game pauses by itself when something important happens.
3. A march from Omerta to Drassen takes about eight game hours.
sources: M p.9; M p.41; M p.42

### map-routes · mechanic
1. A squad goes nowhere until its route is confirmed.
2. Click a merc's destination field, click sectors as waypoints and click the last one again to confirm. Right-click removes the last waypoint.
3. Waypoints let you walk around an enemy-held sector. Shift forces the most direct route. A squad moves at the pace of its slowest merc, and overloaded mercs tire fast.
sources: M p.42; M p.43

### map-coordinated · recommended
1. Several squads can arrive together.
2. Give squads in neighbouring sectors the same target. When the first one reaches the border, the game asks whether to wait for the others.
sources: M p.43; M p.55

### map-filters · mechanic
1. The buttons below the map show different layers.
2. Towns with their loyalty, mines with their income, your teams, militia, and airspace (safe air in green). Right-click a sector for what you know about it. Other buttons switch to the underground levels. A red question mark means soldiers in unknown numbers.
sources: M p.40; M p.41; BR §1

### map-sleep-heal · mechanic
1. Mercs need sleep and time to heal.
2. Click the bed column to send a merc to sleep. Bandages only stop bleeding; a merc assigned as doctor, with a medical kit, heals patients in the same sector for good.
3. A repairer with a tool kit fixes jammed guns first, then gear in hands and armour, then pockets. Only the best trainer in a sector counts. A flashing assignment means the merc achieves nothing, for example a trainer without students.
sources: M p.32; M p.38; M p.39; M p.54

### map-contracts · mechanic
1. Contracts run out on their own.
2. Click a merc's departure field (or press C) to extend his contract by a day, a week or two weeks, or to end it.
sources: M p.39; M p.50

### map-items-vanish · warning
1. Do not leave valuables lying around.
2. Items left on the ground in a sector can disappear over time; someone takes them. Store what you want to keep, or carry it. If the army takes the sector back, up to nine of ten items are gone.
sources: SRC Player_Command.cc; M p.54; DE tips/anfangstips

## screen:prebattle · Before a battle
kind: screen
summary: The window that appears when a squad meets the enemy: autoresolve, go to the sector, or retreat.

### prebattle-choices · mechanic
1. You can choose how to meet the enemy.
2. Auto Resolve lets the computer decide, Go To Sector starts the fight on the tactical screen, Retreat sends the squad back where it came from.
3. Retreat is not offered when you are ambushed, and autoresolve is not offered when you attack a known stronghold.
sources: M p.43; M p.44; F Jagged_Alliance_2

## screen:tactical · Tactical view
kind: screen
summary: The battlefield, in real time until an enemy is seen, then in turns.

### tactical-turns · mechanic
1. Combat switches to turns when an enemy is spotted.
2. After about two rounds without seeing an enemy, the game returns to real time.
3. Wounds, exhaustion, overloading and being interrupted all reduce a merc's action points.
sources: P hints; P sorted-Q

### tactical-aim · mechanic
1. Aiming costs action points but pays off.
2. Each extra point spent aiming raises the chance to hit; right-click adds aim, up to four extra points. Burst fire (B) allows no extra aim.
3. Head shots hurt most and cost the target action points; bursts at long range mostly waste ammo. Early on, do not fire with less than three extra aim points unless the target is within two squares (BR).
sources: FAD secrets; P sorted-Q; DE tips/anfangstips; M p.28; BR §10

### tactical-odds · mechanic
1. No shot is certain.
2. The best chance to hit is 99%, so even a point-blank shot can miss. Beyond a gun's range the chance halves; damaged guns jam; being shot at and wounds spoil the aim.
3. Firing two guns at once needs the ambidextrous trait.
sources: ND §3 Chances

### tactical-downed · warning
1. A fallen enemy is not always finished.
2. Enemies who are down can still shoot, or fire a LAW. Finish them.
sources: ND §8 tip 3

### tactical-reserve · recommended
1. Do not spend every point.
2. Keep a few action points to drop prone or step into cover at the end of a turn.
sources: DE tips/index

### tactical-roofs · recommended
1. High ground helps.
2. Fight from rooftops, and lie back from the edge so enemies below cannot see you.
sources: P hints; DE tips/anfangstips

### tactical-shirts · mechanic
1. You can read an enemy's strength from their clothes.
2. Yellow is weakest, red is the normal soldier, grey is elite. Camouflaged elites wear heavier armour.
sources: P §1.10; DE tips/anfangstips

### tactical-after-fight · recommended
1. After a fight, the order matters.
2. Reload first, then bandage, then loot. Keep weapons in good repair: worn weapons jam and shoot worse.
sources: DE tips/anfangstips; P sorted-Q

### tactical-reload-dice · mechanic
1. Loading a save does not reroll the dice.
2. The same actions give the same results after a reload. Change something, such as who acts first.
sources: P sorted-Q

### tactical-moving · mechanic
1. Each way of moving has its price.
2. Running is fast and costs fewer action points than walking, but it is loud and tiring, crouching quieter, crawling slowest and safest. Keys: R run, S stand, C crouch, P prone; Z sneaks, Alt-Z sneaks with the whole squad.
3. Double-click to run. Shift shows the exact path. Drag up from the edge of a wall to climb onto a flat roof; Tab switches between roof and ground.
sources: M p.18; M p.19; ND §8 tip 4

### tactical-ap · mechanic
1. Unused action points are not all lost.
2. Up to five unused points carry over to the next turn. A merc who used all his points cannot interrupt.
3. Reloading costs 5 points, so take cover first. Being hit costs points; heavy fire can force your mercs down by themselves.
sources: M p.29; M p.30; M p.53

### tactical-hit-and-run · recommended
1. Strike and vanish.
2. A stealthy spotter with night ops leads; the squad moves in crouched, each merc fires one aimed shot, then all crawl back in sneak mode to break contact.
3. Keep one agile merc lying behind cover to catch interrupts.
sources: BR §10

### tactical-steal · secret
1. An unarmed merc can disarm a soldier.
2. Knock a soldier out with a sneaky unarmed merc, then use the hand cursor (Ctrl) to take his gun before you finish him.
sources: ND §4 Killed enemies

### tactical-cover-map · recommended
1. The game can show you where you are hidden.
2. Hold End to colour the ground by how visible you would be to known enemies; hold Delete to show the best cover nearby.
3. Green is safest, red most exposed; plus and minus change the radius.
sources: M p.34

### tactical-wounds · warning
1. Bleeding mercs lose health for good.
2. The yellow part of the health bar is bleeding. Each point lost before bandaging lowers the merc's maximum. Below 15 he falls and cannot act; below 10 he is unconscious and dies without help.
3. Put a first aid kit in the medic's hand and right-click the patient, or press A after the fight to bandage everyone.
sources: M p.16; M p.32

### tactical-doors · mechanic
1. Locked doors and crates offer several ways in.
2. Click one for its options: key, crowbar, lockpick, force, explosives, check for traps, disarm.
3. A check for traps can be wrong. Hold Ctrl for the hand cursor to open, pick up and search. A blue flag marks something buried or a mine. Forcing or prying can take many tries; a shaped charge on the lock may still leave it to be forced.
sources: M p.24; M p.25; M p.26; ND §8 tip 10; BR §1

### tactical-talk · mechanic
1. How you speak to people matters.
2. Conversations offer Friendly, Direct, Threaten, Give, Buy/Sell, Repair and Recruit. Pick the tone that suits the person; threats work on some, but nobody likes them.
sources: M p.27

### tactical-roofs-targets · mechanic
1. An enemy glowing yellow is on another level.
2. He is usually on a roof. Press Tab to aim at the roof level.
sources: M p.30; M p.53

### tactical-water · warning
1. Water is not harmless.
2. Deep water drains energy, a merc with none left drowns, and gear can be damaged. Check your weapons after crossing.
sources: M p.20

## screen:shop · Traders
kind: screen
summary: Buying and selling with a shopkeeper.

### shop-who-pays-best · recommended
1. Each trader pays differently, and each has only so much cash a day.
2. Tony (San Mona) pays best for weapons and ammo, Keith (Cambria) for most other things, Jake (Estoni) for bloody knives, alcohol and canteens.
3. When a trader runs out of cash, leave the rest in the sector and come back the next day: traders refill cash and stock once you have spent a day away from their sector.
sources: P §3.12; P §2.8.2; ND §4 Weapon dealers

### shop-repairs · mechanic
1. Some traders repair instead of sell.
2. Perko in Cambria and Arnie in Grumm repair ordinary gear; Fredo in Grumm repairs electronics and removes rocket rifle fingerprint locks.
sources: P §2.4; P §2.8.2; JAS v1.12-ref/sectors

## screen:placement · Entering a sector
kind: screen
summary: Where your mercs start when they enter a sector.

### placement-edge · recommended
1. The side you come from decides where you start.
2. You place your mercs along the edge you came from: Spread lines them up (press again for another layout), Group keeps them together, or click a portrait and then a spot. Done starts the fight.
3. In an ambush your squad starts in the middle of the map. If an entry goes badly, pull back and come in from another edge; two squads from different sides keep the enemy guessing.
sources: P hints; M p.44; F Jagged_Alliance_2

## screen:autoresolve · Autoresolve
kind: screen
summary: Let the computer decide a battle.

### autoresolve-when · recommended
1. Autoresolve is only safe with a clear advantage.
2. Use it when your side clearly outnumbers and outclasses the enemy; otherwise you do better by hand. Mercs throw no grenades in autoresolve. You can make a merc flee by clicking their portrait. A lost fight can end with mercs captured. Militia without mercs always fight by autoresolve. Loot from autoresolved fights is poor: about three quarters of it is lost.
disputed: Patusco's general hints and both GameFAQs guides say never to autoresolve with mercs involved; Patusco's question section says it is fine when you are far stronger.
sources: SRC Tactical_Save.cc; P sorted-Q; P hints; P §3.10; M p.43; F Jagged_Alliance_2; ND §5 Autoresolve

## topic:hiring · Hiring
kind: topic
summary: Mercs come from A.I.M., M.E.R.C., I.M.P. and from people you meet in Arulco.

### hiring-limits · mechanic
1. Your force has a size limit.
2. Up to 18 mercs, six per squad.
sources: JAS v1.12-ref/mercenaries; P §4.2

### hiring-locals · recruit
1. Not everyone worth hiring is on the laptop.
2. Several people in Arulco can join you; some for free, some only after a quest or with a merc of good leadership along.
3. Free: Ira, Dimitri, Carlos and Miguel (the rebels in Omerta), Maddog (Estoni) and the robot. Paid: Dynamo, Shank, Vince, Iggy, Devin, Conrad, Hamous.
sources: P §1.9; FAD stats

### hiring-start · recommended
1. Start small.
2. Two or three hired mercs plus your own are enough to take Drassen, and a small team is quieter.
sources: P hints; P §3.12

### hiring-team · recommended
1. A few good mercs beat many green ones.
2. Build around marksmen with high marksmanship and agility, plus one each of mechanic, trainer or negotiator, explosives expert and medic.
3. ND's picks from A.I.M.: Raider (best), Len and Stephen as negotiators and trainers; Buns and the free Ira as cheap medics; Gasket (cheap), Nails, Trevor and Steroid as mechanics; Fidel, Stephen, Red, Barry and Trevor for explosives; Meltdown and Grunty for heavy weapons; Gus and Scully as expensive all-rounders.
sources: ND §1 Specialists; ND §1 Assembling

### hiring-contracts · mechanic
1. Contracts have some fine print.
2. The medical deposit is paid only once if you keep extending. A raise after a level-up applies only when the contract ends. A merc about to quit can often be kept with a 50% raise.
3. Mercs refuse or quit over poor leadership, disliked teammates, frequent firing, lost battles or lost towns; wins, liberated towns and quests lift morale.
sources: ND §1 Hiring

### hiring-deaths · warning
1. Not every merc on the list will still be there.
2. One to three A.I.M. mercs, by difficulty, can die on other jobs before you hire them. If one you want is reported dead, reload.
sources: SRC; ND §1 Hiring

## topic:relationships · Relationships and morale
kind: topic
summary: Mercs like and dislike each other, and that affects how well they fight and learn.

### relationships-likes · mechanic
1. Not every merc gets along with every other.
2. A merc who dislikes a teammate complains and loses morale, and may refuse to sign up while that person is on your team. A merc who likes someone on your team joins more readily.
3. Low morale lowers aim and learning speed; keep known rivals apart.
sources: P §1.6; FAD stats; DE tips/anfangstips

## topic:training · Training
kind: topic
summary: Mercs improve with practice, with a teacher, and by doing things in the field.

### training-basics · mechanic
1. Idle days can be used to improve your mercs.
2. Practice alone, or let a merc with high values teach others; teaching is faster. Wisdom decides how fast a merc learns.
3. Practice pays off mostly for values below about 70, and practice and teaching stop at about 85; beyond that only use in the field helps. Do not idle for long: the army grows stronger over time.
sources: P §1.4; P §7.2; ND §2; BR §5

### training-in-field · mechanic
1. Mercs also learn from what they do.
2. Hitting targets raises marksmanship, sneaking near enemies raises agility, carrying heavy loads raises strength, repairs and locks raise mechanical, treating wounds raises medical, training militia raises leadership.
sources: P §1.4; DE training

## topic:militia · Militia
kind: topic
summary: Armed townspeople who defend a town or SAM site when your mercs are elsewhere.

### militia-training · essential
1. Towns need defenders when you move on.
2. Any merc can train militia in a town sector or SAM site you hold. A round costs $750 and needs some loyalty in the town.
3. Mercs with good leadership and the teaching skill train faster. A sector holds up to 20; once it is full, further training turns green recruits into regulars. Veterans come only from fighting.
sources: P §3.2; JAS v1.12-ref/game-options

### militia-trainers · recommended
1. More trainers, faster militia.
2. Use at least two mercs per sector, and trainers in the neighbouring sectors too; four good trainers finish quickly. Train in one sector, then spread the militia over the town's sectors in the militia view of the strategic map.
3. Let trainers rest before they start; after sleeping they carry on by themselves. Do not leave until the game says no more can be trained.
sources: ND §5 Training; BR §2

### militia-where · mechanic
1. Not every place can have militia.
2. Not in Omerta, San Mona, Estoni, Tixa or Orta; in Balime only after a quest.
sources: P §3.2; P §5.5; P §5.8; SRC

### militia-care · recommended
1. Militia need help to hold.
2. Train them to the second grade before leaving a town. Stay out of their line of fire: they shoot at anything. Cut fence holes so they can reach the fighting.
disputed: jaggedalliance.de and Patusco say militia can use weapons left in their sector; this is known from JA2 1.13, and whether the original does it is unclear.
sources: P §3.2; DE tips/anfangstips

## topic:loyalty · Loyalty
kind: topic
summary: Each town's loyalty to you, in percent.

### loyalty-effects · mechanic
1. A town's loyalty affects what it gives you.
2. It sets how much its mine pays and whether you can train militia: below about 20% (shown in red) no new militia can be trained, though those you have still obey. SAM sites do not depend on loyalty.
3. Quests for the townspeople and fights near the town raise it; killing civilians lowers it sharply, and so does making no attack for more than a week.
sources: P §3.3; P §7.4.3; DE tips/anfangstips; ND §5 Loyalty

### loyalty-idle · warning
1. Waiting is not free.
2. After four or five quiet days Enrico complains, and loyalty starts to fall in all towns, faster every day.
3. Fighting the army, taking a sector for the first time or visiting four new sectors in one day counts as activity.
sources: SRC Strategic_Status.cc

## topic:mines · Mines and income
kind: topic
summary: Your main income: the mines of Drassen, Cambria, Alma, Grumm and Chitzena.

### mines-income · essential
1. A captured mine does not pay by itself.
2. Talk to the head miner once to start the income. It is paid daily and grows with the town's loyalty.
3. The army attacks mines more than ordinary town sectors, so guard them with militia. A mine can run dry at random.
sources: P §3.3; P §3.12; P sorted-Q

### mines-share · mechanic
1. Holding the mine is not all that counts.
2. A mine's income depends on the mine, on how much of the town you control and on the town's loyalty. Right-click the mine sector on the strategic map to see what it could earn at most.
sources: BR §7; ND §6 Head miners

### mines-dry · warning
1. One mine may give out.
2. About two weeks into the game, one mine may run dry: its income rises for a few days, then falls to nothing within four or five days. It happens to one mine at most, and maybe to none.
sources: BR §7; ND §6 Head miners

### mines-head-miners · mechanic
1. Do not wonder if a guide names other people than you meet.
2. Only Matt in Alma is always the same. Fred is the head miner of the first mine you enter; Oswald, Calvin and Carl are drawn for the others.
sources: SRC StrategicMap.cc

## topic:weapons · Weapons
kind: topic
summary: Range, attachments and what works best.

### weapons-range · mechanic
1. Range matters more than rate of fire.
2. Beyond a weapon's range the chance to hit falls quickly. Rifles beat pistols and submachine guns at distance.
3. A squad with one calibre is easier to keep in ammo; a long-range assault rifle with attachments is a good standard weapon.
sources: P §3.4; FAD secrets; DE tips/anfangstips

### weapons-attachments · mechanic
1. Attachments improve a gun, and some can be made yourself.
2. Scopes help at long range, laser sights help to hit, a bipod helps when prone, a silencer lowers noise.
3. A good mechanic can make a barrel extender (steel tube, duct tape, glue) and a faster action (aluminium rod and spring). Both are permanent: the extender adds about 10 to range, the rod and spring cut the cost of a shot by about a sixth. A gun takes up to four attachments.
sources: P §2.1; FAD main; FAD items; ND §3 Gun attachments

### weapons-launcher · mechanic
1. An underslung grenade launcher has a price.
2. It takes two attachment slots and cannot be combined with a bipod, which works only when lying down. In ND's tests it was very inaccurate.
sources: ND §3; BR §4

### weapons-explosives · mechanic
1. Grenades wound more than they kill.
2. Aim at groups, not at prone targets. Smoke covers movement; a stun grenade thrown into a room first can stop enemy interrupts. Anyone can throw grenades; only TNT and similar need explosives skill.
3. Detonator timers run 1 to 4 turns; a remote detonator needs a remote trigger and works on one of four frequencies. Land mines are of little use.
sources: P §2.3; P §2.3.2; DE tips/anfangstips; ND §3 Explosives

### weapons-gas · warning
1. A gas mask is not a full answer.
2. Against mustard gas a mask helps only briefly: get the merc out the same turn and bring a medic. Masks protect against tear gas, but not against stun grenades.
sources: ND §3 Grenades

### weapons-law · warning
1. Mind who stands behind a rocket launcher.
2. A merc right behind a LAW takes damage from the backblast.
sources: P §2.5

## topic:ammo · Ammunition
kind: topic
summary: Normal, hollow point and armour piercing rounds.

### ammo-types · mechanic
1. Choose rounds for the target.
2. Hollow point does much more to unarmoured targets; armour piercing gets through armour.
3. Use hollow point against animals and creatures, armour piercing against well-armoured soldiers, more and more as the game goes on.
sources: P §2.2.1; DE tips/anfangstips

## topic:items · Items and merging
kind: topic
summary: Armour, tools and combining items.

### items-merging · mechanic
1. Some items can be combined into better ones.
2. A merc with mechanical skill combines items; electronics need a merc with the electronics skill.
3. Examples: Compound 18 or ceramic plates improve armour; RDX and TNT make HMX; RDX and C1 make C4.
sources: P §2.7.1; FAD items

### items-kit · recommended
1. Some items belong in every merc's pocket.
2. A first aid kit, a canteen and armour for each merc; a medical kit for the doctor. For the team: tool kit, lockpicks, crowbar, wire cutters, explosives.
sources: DE tips/anfangstips

### items-armour · recommended
1. Armour upgrades are rare; use them well.
2. Compound 18 also works on flak jackets and Kevlar, but is best saved for Spectra armour: vest first, then trousers, then helmet. Ceramic plates go into the vest.
3. Upgraded armour can go above 100%.
sources: SRC Items.cc; ND §3 Battledress

### items-odd · mechanic
1. Some junk has a use.
2. A soda can tied with string to a door rattles when it opens. A Walkman or portable TV deafens the listener to approaching enemies. Marbles make people fall. An energy booster gives extra action points for a few turns, then leaves the merc weaker; use it only when the fight will end within about five turns.
sources: ND §4 Weird items; BR §4 Items

### items-two-treatments · warning
1. More is not always better for your armour.
2. Compound 18 and the jelly of the creature queen both improve armour, but only one of them per piece.
3. Putting the second one on a treated piece destroys it. Both work on flak jackets, Kevlar and Spectra.
sources: SRC Items.cc; JAS v1.12-ref/sectors

### items-regeneration · mechanic
1. Healing out of a syringe has a limit.
2. Each further regeneration booster on the same day does less. Use one per merc and spread them over the days.
sources: SRC Drugs_And_Alcohol.cc

## topic:sight · Sight and night
kind: topic
summary: How far your mercs see, by day and at night.

### sight-night · mechanic
1. Night halves how far everyone sees.
2. Night vision goggles and the night ops skill extend your sight in the dark; glow sticks and flares light up an area.
3. Camouflage helps only outdoors, wears off over time and fades with movement and water. UV goggles do not work underground; sun goggles extend sight by day.
disputed: Night attacks: ND (GameFAQs) advises against them without mercs who have night ops; BR favours them with a night ops spotter. Several sector tips in this guide suggest attacking at night.
sources: P §2.1; FAD main; P hints; BR §4; ND §3; ND §8 tip 1; BR §10

## topic:stealth · Sneaking
kind: topic
summary: Moving quietly near the enemy.

### stealth-basics · mechanic
1. Enemies often hear you before they see you.
2. Sneak mode makes mercs quieter at a small extra cost per step. Stay low behind cover.
3. Throw a stone or fire a shot to draw guards to a corner where you wait. Silenced weapons are still heard when they miss. Thrown knives often kill unaware enemies silently.
sources: P §1.5.1; P hints; DE tips/index; P §3.5

## topic:interrupts · Interrupts
kind: topic
summary: Acting during the enemy's turn.

### interrupts-basics · mechanic
1. You can act during the enemy's turn.
2. A merc who sees an enemy move may interrupt. Experience and agility help.
3. To cover a corridor or door, line up several mercs looking the same way; each can take the interrupt.
disputed: Whether the night ops skill helps interrupts: the Sir-Tech notes quoted by Patusco and fadden.com say yes at night; Patusco's own hints say no.
sources: P hints; P §1.3; P §1.8.2; DE tips/index

## topic:cover · Cover
kind: topic
summary: What stops bullets and what only hides you.

### cover-basics · mechanic
1. Hiding and being protected are not the same.
2. Walls and solid objects stop bullets; tall grass only hides you. Windows are poor cover. Crouching and lying down make you harder to hit at range.
disputed: Whether trees stop bullets: the two jaggedalliance.de tip pages disagree.
sources: P hints; DE tips/index; DE tips/anfangstips; P §3.4

## topic:capture · Capture
kind: topic
summary: What happens when your mercs lose a fight and are taken prisoner.

### capture-prisons · warning
1. A lost fight does not always mean death.
2. Mercs who are overwhelmed can be captured and taken to a prison: the first time to Alma (I13), the next time to N7.
3. They stay there until you come. There is no hurry: they do not bleed to death.
sources: SRC Queen_Command.cc; P §3.10

### capture-offer · mechanic
1. Sometimes the enemy would rather have you alive.
2. Enemies offer surrender once per battle if you have three mercs or fewer in the sector, no militia fight along and there are at least three enemies for each merc.
3. This works from the first day. It happens only twice in a game: first Alma (I13), then N7. While somebody still sits in Alma, and after the second time, beaten mercs die.
disputed: ND (GameFAQs) says you have to wear a Deidranna or Arulco T-shirt; the engine does not look at clothes.
sources: SRC DecideAction.cc; ND §4 Weird items

### capture-alone · warning
1. Falling unconscious is not the same as giving up.
2. If a battle is lost with two or three mercs knocked out, they are captured. A merc who goes down alone is killed, and so are four or more.
3. So a lone merc has to accept the offer while he is on his feet. In autoresolve nobody is captured before day 4.
sources: SRC Overhead.cc; SRC Auto_Resolve.cc

### capture-waiting · mechanic
1. A prisoner costs you nothing while he waits.
2. His contract stands still, his bleeding is stopped and his health is set to about half. All his gear lies in the prison sector.
sources: SRC Queen_Command.cc; SRC Strategic_Merc_Handler.cc

## topic:vehicles · Vehicles
kind: topic
summary: The helicopter, the ice cream truck and the Hummer.

### vehicles-overview · mechanic
1. You can travel faster than on foot.
2. A helicopter pilot hides near Drassen; a man with an ice cream truck travels central roads; a Hummer is for sale near Balime.
3. The helicopter refuels by itself but is costly and needs the SAM sites cleared. The truck and the Hummer need gas cans, used by a merc standing at the vehicle. A vehicle cannot leave a sector once a battle has started.
sources: P §4; P §4.1; P §4.5; P §5.2.3

### vehicles-travel · mechanic
1. Vehicles have their own rules.
2. Any vehicle carries six mercs; assign them on the strategic map. The helicopter needs about 10 minutes per sector; the truck and the Hummer 30 minutes, on roads only. Ctrl-click boards a vehicle in the tactical view.
3. A vehicle that runs out of gas stays where it is until you bring some; gas cans lie in some wilderness sectors, and Jake sells more once Shank has spoken to him. Bloodcats attack only squads on foot, not those in vehicles.
sources: ND §7; BR §8; ND §8 tip 8

## topic:difficulty · Difficulty and game mode
kind: topic
summary: Novice, Experienced or Expert; realistic or sci-fi.

### difficulty-effects · mechanic
1. Higher difficulty means less money and stronger enemies.
2. Less starting money, less mine income, slower loyalty, larger and better-equipped enemy groups.
3. Sci-fi mode (the default) adds creatures that infest the mines; realistic mode has none. These choices are made once, at the start of a new game.
sources: P §7.1; JAS v1.12-ref/game-options; P §6.1; M p.45; M p.46

### difficulty-options · mechanic
1. Two more choices at the start change the game.
2. Iron Man forbids saving during combat; additional guns adds more weapon models.
sources: M p.46

## topic:counterattacks · Counterattacks
kind: topic
summary: The army tries to win back what you took.

### counterattacks-hold · warning
1. What you take, the army wants back.
2. Expect attacks on towns, mines, airports and SAM sites. Stay near new conquests until militia are in place. Put your first militia on mines and SAM sites: ND saw attacks of more than 20 soldiers there, a dozen of them elite, on Experienced.
3. Enemy patrols grow stronger over time. A former A.I.M. merc, Mike, joins the queen around the middle of the game (from about 50% progress) and shows up in an important place.
sources: SRC Campaign.cc; DE tips/anfangstips; P sorted-Q; P §3.11; P §1.9.2; FAD stats; ND §5 Training

## topic:keys · Keys
kind: topic
summary: The most useful keyboard shortcuts.

### keys-common · mechanic
1. Many actions have a key.
2. H help on every screen; M map; Space next merc (on the map: pause); F1–F6 select mercs; D ends the turn; A bandages everyone; B burst; Alt-S and Alt-L quick save and load.
3. T hides treetops, W shows buildings as wireframes, G turns off merc lights at night, I makes items glow, E and Enter step through visible enemies.
sources: M p.49; M p.50; M p.51

## topic:speedrun · Straight to the end
kind: topic
summary: How little the game really asks of you, and how fast it can be over.

### speedrun-one-goal · mechanic
1. Only one thing ends the game, and you may try it on any day.
2. The queen's death ends the game, wherever it happens. No town, mine, militia or side quest is needed for it.
3. One exception in sci-fi mode: once the creature quest is running, the game goes on until the creature queen is dead too.
quest: kill-deidranna
done: quest kill-deidranna
sources: SRC End_Game.cc

### speedrun-direct · secret
1. One very good merc can win the whole game without freeing a single town.
2. The run on Speed Demos Archive (Expert, under seven minutes of play) sends Magic alone, sneaking, with a silenced gun. He avoids every fight he can, breaks into the palace and kills the queen in the first turn.
3. His way: A9, Cambria from the north, LAWs from a crate in F9, then K6, M3, N3, O3 and P3. To move on he only has to reach the far edge of a sector. Save before P3: a worn LAW can fail.
disputed: The runner opens the palace with two LAWs; jaggedalliance.de says LAWs do not break its walls. The crate in F9 holds none to two of them, at random.
quest: kill-deidranna
done: quest kill-deidranna
sources: SDA; DE walkthrough/p3

### speedrun-edges · secret
1. Where you come from decides where you start.
2. Your squad starts at the edge of the sector it came from. If that side is bad, walk into a neighbouring sector first and enter from there.
3. The runner does this at B9 to pass a sector along its safer side.
sources: SDA

### speedrun-last-road · mechanic
1. The last sector has only one way in above ground.
2. The palace (P3) can only be entered from the garden (O3), or from below through the garden's tunnel.
3. M3, N3, O3 and P3 lie in one line, so three sectors are enough to cross on the way in. All of them are strongly held.
done: quest kill-deidranna
sources: SRC strategic-map-movement-costs.json; SDA

### speedrun-prisoner · secret
1. Giving up can take you across the whole country.
2. The first surrender leads to Alma (I13), the second to N7, six sectors from the palace. A prisoner in I13 stays stuck until another of your mercs enters that sector.
3. With two mercs: one surrenders in A9 on the first day, the other lands later in the emptied sector, walks to I13 and surrenders there. Both are taken to N7, questioned by the queen and left behind there. From N7 the way leads by N6, N5, N4, N3 and O3 to P3, through army sectors.
disputed: Put together from the engine's code; no recorded run does it, and the known runs simply walk.
quest: interrogation
done: quest kill-deidranna
sources: SRC Queen_Command.cc; P §3.10

## topic:oddities · Oddities
kind: topic
summary: Small things the developers hid, and quirks few players notice.

### oddities-battered-face · secret
1. Watch the portrait of the queen's assistant.
2. Elliot looks more battered after every few scenes with the queen. Scenes you skip count too.
sources: SRC Faces.cc

### oddities-brothel · secret
1. One house in the country is particular about its customers.
2. The Madame of the Shady Lady (C5) serves men only and wants the exact sum: $100 for Carla, $300 for Bambi, $500 for Cindy, double for two. What happens next is shown by a smiley, and some minutes pass.
sources: SRC NPC.cc; SRC JAScreens.cc

### oddities-cow · warning
1. Leave the animals alone.
2. Shoot a cow on the Hicks farm (F10) while one of the family can see you, and you have a fight on your hands.
quest: hillbillies
sources: SRC Overhead.cc

### oddities-cheat-word · secret
1. The developers left their test keys in the game.
2. With a keyboard: in the tactical view, hold Ctrl and type gabbi (in the German version iguana).
3. Afterwards Alt-U refreshes the selected merc, Alt-T moves him to the cursor, Alt-E shows everyone and Alt-O wipes out the sector. The laptop's history notes that you cheated.
sources: SRC Turn_Based_Input.cc
