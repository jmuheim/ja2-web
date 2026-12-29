# Mercs that say nothing when tapped

- **Status:** implemented (engine patches 0033, 0034, 0036 and 0039, `controls.js`), tests pass, iPad test pending; which of the causes the user met is not known
- **Date:** 2026-12-29

## Context

The user on 2026-12-29: some mercs gave no answer any more when tapped, and of several mercs sent somewhere with a double tap only one answered; earlier all of them did, as far as they remember.

In every test here all mercs answered, one after the other: the engine lets only the leading merc confirm an order to a group, and always has. So the second half is how the game works. For the first half four causes were found, the fourth on the Android emulator later the same day, that make a merc silent without saying why.

## Causes and fixes

1. **Our mercs are only hit by the tile they stand on.** With a finger one taps the figure, and that was a tap on the tile behind it: the merc was not selected and did not speak. Everybody else is hit by the figure. Fixed by engine patch 0036, see [A finger finds our mercs by their figure](2026-12-29-finger-finds-the-figure.md).
2. **A merc still speaking for ever.** The number of the sound a merc is speaking was in the savegame. The numbers start again with every session, so after loading it could be the music's, and the merc answered to nothing for as long as the music played. Engine patch 0033 clears it when loading.
3. **Muted by a stray tap.** The mute button is a small one beside the portrait, in a panel that is always up, and the savegame keeps it. A muted merc answers to nothing and nothing says so. Now a notice stands above the button bar while a muted merc is selected, "Cliff is muted · Unmute"; a tap lets them speak again (`ja2_mute`, patch 0034). The portraits of a group show a small sign.
4. **Tapped too soon after another one.** The engine calls any two taps within 0.6 s on the battlefield a double tap, wherever they land, and in real time it dropped the second one when it was on another tile. So whoever tapped one merc after the other quickly got no answer from the second, and he was not selected. Engine patch 0039 makes them two taps. The page had the same mistake on a smaller scale: two taps within 30 px were a double tap also on two mercs side by side, which on an iPhone stand closer than that. Together with the first, this is the most likely cause: it depends only on how quickly one taps.

None of the saves in the backup has a muted merc in it, so the third cause is a guess for the user's case; the notice will tell.

## Alternatives

- **Take the mute button away.** It is part of the original panel, and some want it.
- **Let every merc of a group answer.** Not how the game was made; several voices at once are hard to understand.
