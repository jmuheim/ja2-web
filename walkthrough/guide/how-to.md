# How to: money, repairs, traps, locks, healing

## topic:money · Money and your account
kind: topic
summary: Salaries and orders are paid from your account, not from a merc's pocket.

### money-pay-in · essential
1. How do cash and silver get into the account?
2. In a merc's pocket they do not pay anyone yet. Pay them in on the battlefield, with the $ button in the merc's inventory. Silver and gold nuggets count as cash. On the strategic map the balance is only a display.
3. Select the merc, tap the cash or the nuggets in his pocket so that they hang on the pointer, then tap the $ at the bottom right of his inventory, beside the key. The game names the amount; confirm. Do this for each stack. It also works while you trade.
sources: SRC Interface_Panels.cc; SRC items.json; P §3.3

### money-withdraw · mechanic
1. How do you take cash out, for example to pay someone in person?
2. Tap the $ with nothing on the pointer, choose the amount with $1000, $100 and $10, confirm, and put the cash into a pocket. One withdrawal is $20,000 at most.
sources: SRC Interface_Items.cc

## topic:repairs · Repairs
kind: topic
summary: Worn weapons jam and worn armour protects less. A merc with a tool kit restores both.

### repairs-how · essential
1. How do you repair weapons and armour?
2. Give a merc with mechanical skill a tool kit, in any pocket, assign him to Repair, then Items, and let time pass.
3. The assignment is in the merc list of the strategic map, or on the battlefield with a long press on a merc who is not selected. It does not work with enemies in the sector or on the march. Work is counted once an hour, and only for a merc who has been at it for about 45 minutes.
sources: SRC Assignments.cc; M p.39

### repairs-order · mechanic
1. What does he repair, and in which order?
2. He repairs what he and the other mercs in his sector carry, attachments included, but nothing that lies on the ground. Put loot into someone's pockets first.
3. Jammed guns come first, then his own things, then the others': hands and armour, headgear, pockets last. When everything is done he says so and time stops running fast.
sources: SRC Assignments.cc; M p.39

### repairs-speed · mechanic
1. Why do repairs take so long?
2. Mechanical skill and dexterity count most, experience helps, tiredness slows him down. Electronic items take twice as long without the electronics skill, and a poor mechanic gets nowhere with difficult items.
3. Tool kits wear out and cannot be repaired. The condition of all the kits he carries is added up: below 50% he works at three quarters of his speed, below 25% at half. So carry a spare kit.
sources: SRC Assignments.cc; SRC items.json

### repairs-jam · mechanic
1. What do you do with a jammed gun?
2. Pull the trigger again: each try can clear the jam, and good mechanics clear it more often. A repairer clears it for certain.
sources: SRC Weapons.cc; SRC SkillCheck.cc; SRC Assignments.cc

### repairs-vehicles · mechanic
1. Can vehicles and the robot be repaired?
2. Yes. The Repair menu lists vehicles and the robot in the sector. Or take the tool kit in hand and press long on the vehicle.
3. The helicopter can never be repaired. The robot takes twice as long as other work, and four times as long without the electronics skill.
sources: SRC Assignments.cc

## topic:traps · Traps and mines
kind: topic
summary: Mines in the ground, and booby traps on doors, crates and items.

### traps-find-mines · warning
1. How do you find mines before someone steps on one?
2. Not everyone sees them. Let one experienced merc with explosives skill and wisdom walk ahead, alone, and keep the others back. He notices mines on the tiles next to him and stops. Bleeding badly or being shocked makes him miss more.
3. Better still, give him a metal detector; any pocket will do. It finds nearly every mine on the eight tiles around him and marks it with a blue flag.
sources: SRC Handle_Items.cc; SRC SkillCheck.cc

### traps-blue-flag · warning
1. What does the blue flag do?
2. It marks a mine, no more. When a merc finds one, the game asks whether to place a blue flag. Say yes: only a flagged mine can be disarmed.
3. The flag does not protect anyone. Mercs do not walk around it on their own, and an enemy mine goes off under them all the same, so steer them past it. Mines you buried yourself do not go off under your own mercs and militia.
sources: SRC Explosion_Control.cc; SRC PathAI.cc

### traps-disarm-mine · essential
1. How do you disarm a mine?
2. Save, move the others away, and send your best explosives expert to the blue flag with the hand.
3. Press long on the selected merc and choose the hand at the bottom of the menu, then tap the flag twice and confirm. Success gives you the mine to use yourself, failure sets it off. Explosives skill counts most, then experience, dexterity and wisdom; a beginner practically always fails. If you answer No, the game offers to take the flag away.
sources: SRC Handle_Items.cc; SRC SkillCheck.cc

### traps-items · warning
1. Can items on the ground be trapped?
2. Yes. A merc who notices says so and asks whether to disarm it: No leaves it safely where it is. A merc who does not notice sets it off.
3. So let your explosives expert pick up suspicious loot.
sources: SRC Handle_Items.cc

### traps-doors · warning
1. How do you find and disarm traps on doors and crates?
2. Locked doors and crates can explode, give an electric shock or raise an alarm. Choose the check for traps in the door's menu first, then disarm what it finds.
3. "No trap" can be wrong, and each check is a new try, so check twice. Explosive traps need explosives skill; shocks and alarms use the better of mechanical and explosives, and the electronics skill helps. A failed attempt sets the trap off.
sources: SRC Handle_Doors.cc; SRC Keys.cc; M p.25

### traps-marks · secret
1. Can this guide show the traps?
2. Yes. Switch on "Live game data (spoilers)" under Categories. The guide's page for your sector then lists its items, traps included, and "Mark on screen" shows them on the battlefield.
sources: SRC

## topic:locks · Locks and doors
kind: topic
summary: Ways through a locked door, a crate or a fence, from quiet to loud.

### locks-menu · essential
1. How do you get through a locked door?
2. Open it, and a menu offers key, lockpick, crowbar, force, explosives, check for traps and disarm. What the merc has no tool for is grey.
3. If nearly everything is grey, he stands at an angle to it. Place him straight in front.
sources: SRC Interface.cc; M p.24

### locks-pick · recommended
1. How do you pick a lock?
2. Lockpicking makes no noise and leaves the door whole. It takes a locksmith kit in good condition and a merc with high mechanical skill; the lockpicking skill, dexterity, wisdom and experience help.
3. If he says he cannot do it, believe him: below a certain chance it never works, however often he tries. Electronic locks halve his skill unless he knows electronics. A worn locksmith kit makes him worse at it, but unlike a tool kit it can be repaired.
sources: SRC Keys.cc; SRC SkillCheck.cc; SRC items.json

### locks-force · mechanic
1. How do you force a door?
2. A crowbar beats a kick, and strong mercs do best with both. Both make noise that guards can hear.
3. A near miss damages the lock, so trying again is worth it. A door opened by force can never be locked again, and crowbars wear out.
sources: SRC Keys.cc; SRC SkillCheck.cc

### locks-fences · mechanic
1. How do you get through a fence?
2. Take wire cutters in hand and press long on a wire fence: the merc walks there and cuts a hole.
sources: SRC Handle_Items.cc

## topic:healing · Healing
kind: topic
summary: A bandage stops the bleeding; only a doctor or a hospital brings health back.

### healing-bandage · essential
1. How do you stop the bleeding?
2. Put a first aid kit or a medical kit into the medic's hand and press long on the wounded merc. After a won battle the game offers to bandage everyone.
3. A bandage only stops the bleeding and brings a dying merc back to 15 health. A medical kit works one and a half times as fast as a first aid kit and is used up half as quickly.
sources: SRC Soldier_Control.cc; M p.32

### healing-doctor · essential
1. How do wounded mercs get their health back?
2. Assign the wounded merc as Patient and a merc with medical skill as Doctor, both in the same sector, and let time pass. The doctor needs a medical kit; a first aid kit is not enough.
3. A merc below 15 health needs a better doctor: at least 20 medical skill, plus 4 for each point missing. A wounded doctor can be treated by another one while he works. The hospital in Cambria (F8) is faster than any doctor.
sources: SRC Assignments.cc; M p.38
