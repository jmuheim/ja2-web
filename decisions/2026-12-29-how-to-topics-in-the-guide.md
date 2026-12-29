# How-to topics in the guide

- **Status:** implemented (`walkthrough/guide/how-to.md`, 5 topics, 19 tips), iPad test pending
- **Date:** 2026-12-29
- **Extends:** [The in-game guide](2026-12-19-guide-overlay.md)

## Context

The user could not find out how to pay cash and silver into the account. The guide said that it can be done, not how. Asked for on 2026-12-29: tips for that, and for repairs, finding and disarming traps, and the like.

## Decision

Five topics that say which button or gesture does what: **Money and your account**, **Repairs**, **Traps and mines**, **Locks and doors**, **Healing**.

- **Gestures of this version:** the steps name our touch controls (long press, two taps), not only the mouse.
- **Facts from the engine source** where the sources are silent or vague, because it decides what happens in this version. Tags such as `SRC Keys.cc` name the file.
- **What must not be missed is on by default** (`essential`, `warning`): paying in, starting repairs, mines, traps, the menu of a locked door, bandaging, doctors. So every topic shows something without a change of the categories. The rest is `mechanic`, `recommended` or `secret`, off by default like everywhere in the guide.
- **A file of its own**, `how-to.md`, because these topics belong to no region or screen. It comes first in the build script's order, so its topics head the Topics tab: whoever looks for a how-to should not have to scroll past the quests.
- **The first level is the question** ("How do you disarm a mine?"), not a nudge as elsewhere: an instruction gives nothing away, and the player has to see which tip answers what.

## Found in the source

- **A blue flag protects nobody.** Mercs do not walk around it (the check in `PathAI.cc` is commented out) and an enemy mine goes off under them, flagged or not. The flag is only what makes disarming possible.
- **A tool kit cannot be repaired**, a locksmith kit can (`items.json`).
- **Below a chance of 30** picking, prying, kicking and disarming never work, however often the merc tries (`SkillCheck.cc`).

## Checked

In the headless Chrome with touch events: paying $1000 in with the $ button, the assignment menu by long press on another merc, the hand from the movement menu and two taps on a spot. The guide's tests pass (15 of 15). The rest was read in the source and not played: silver and gold, disarming a mine, traps on doors and items, the repair times.
