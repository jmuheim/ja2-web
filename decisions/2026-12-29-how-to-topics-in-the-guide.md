# How-to topics in the guide

- **Status:** implemented (`walkthrough/guide/how-to.md`, 5 topics, 19 tips), iPad test pending
- **Date:** 2026-12-29
- **Extends:** [The in-game guide](2026-12-19-guide-overlay.md)

## Context

The user could not find out how to pay cash and silver into the account. The guide said that it can be done, not how. Asked for on 2026-12-29: tips for that, and for repairs, finding and disarming traps, and the like.

## Decision

Five topics that say step by step what to do: **Money and your account**, **Repairs**, **Traps and mines**, **Locks and doors**, **Healing**.

- **No gestures of ours in the text.** The steps say what to do ("use it on the wounded merc", "the merc's assignment menu") and name the game's own buttons and menus. Our gestures can be switched off ("Touch: Original") and do not exist with a mouse, so a tip that says "long press" would be wrong there. The first version did say so; the user objected on the same day. The rule for all tips is in [walkthrough/README.md](../walkthrough/README.md), "Authoring".
- **Facts from the engine source** where the sources are silent or vague, because it decides what happens in this version. Tags such as `SRC Keys.cc` name the file.
- **What must not be missed is on by default** (`essential`, `warning`): paying in, starting repairs, mines, traps, the menu of a locked door, bandaging, doctors. So every topic shows something without a change of the categories. The rest is `mechanic`, `recommended` or `secret`, off by default like everywhere in the guide.
- **A file of its own**, `how-to.md`, because these topics belong to no region or screen. It comes first in the build script's order, so its topics head the Topics tab: whoever looks for a how-to should not have to scroll past the quests.
- **The first level is the question** ("How do you disarm a mine?"), not a nudge as elsewhere: an instruction gives nothing away, and the player has to see which tip answers what.

## Found in the source

- **A blue flag protects nobody.** Mercs do not walk around it (the check in `PathAI.cc` is commented out) and an enemy mine goes off under them, flagged or not. The flag is only what makes disarming possible.
- **A tool kit cannot be repaired**, a locksmith kit can (`items.json`).
- **Below a chance of 30** picking, prying, kicking and disarming never work, however often the merc tries (`SkillCheck.cc`).

## Checked

In the headless Chrome with touch events: paying $1000 in with the $ button, the assignment menu by long press on another merc, the hand from the movement menu and two taps on a spot. The hand button in the merc's panel, with our gestures and with the original touch controls. The guide's tests pass (15 of 15). The rest was read in the source and not played: silver and gold, disarming a mine, traps on doors and items, the repair times.
