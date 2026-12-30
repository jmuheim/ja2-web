# Our controls look like the game's own panel

- **Status:** implemented (`play/page/pixels.js`), tests pass (on a busy computer some fail and pass when run again alone), iPad and iPhone test pending
- **Date:** 2026-12-30
- **Changes:** the size and the look of the buttons of [the buttons touch](2026-12-29-buttons-without-gaps.md), and of all our other controls over the battlefield

## Context

Our buttons had round corners, thin lines, smooth icons and the system's font, right beside a panel of 1999 in pixels. The user on 2026-12-30: make them look like pixels. Then, with a first try in plain brown: grittier, browner and greener, like rust; smaller, "they don't need to be bigger than the original GUI buttons"; and icons for Stand, Crouch and the others. The second try, olive with moss, looked "like a meadow" and "should look like rusty metal".

## Decision

- **The metal:** brushed steel in a warm grey, red-brown rust that stands up from it and runs down a little, pits, and scratches to the bare metal; hard edges, light from the top left. No green: on the battlefield it reads as grass. The rust comes in small patches, so each button has some of it and some steel. It is made by the page when it starts, in a tile of 96×96, so there is no picture file. Each button shows another piece of it.
- **The size:** 27 pixels, as the game's bigger buttons (its small ones are 21). One pixel of ours is as big as one of the game as shown, in whole pixels of the screen.
- **On a phone** the game is shown at about 83 %, which would make 22 px. There our buttons stay at 27 px, slightly bigger than the game's, or fingers would miss them.
- **Room for a finger:** each button also takes taps a little outside of it, where no other button is: the bar 9 px towards the battlefield, the single ones 8 to 9 px all round.
- **Icons instead of words** on the whole bar, drawn by us as text in `pixels.js`, one character per pixel. Only Esc is still a word.
- **A button's name stands above it** while a finger rests on it, because the words are gone. Load, once tapped, says "Tap again to load the quick save".
- **Off** means a hatch over the button, as the game draws its own.
- **The letters are the game's own.** `Fonts.slf` in the player's data has them as pictures; the page turns two of them into web fonts (`font10arialbold` for small words, `font14arial` for exits and messages). Nothing of the game is in this repository. If they cannot be read, the system's font stands in.
- **Texts to read stay in the system's font:** the tips on the battlefield. Small pixel letters tire the eyes.

**Where:** the button bar, the portraits, the zoom slider, the panel's arrow, the guide's book, the exits, the switch for the item marks, the tips' buttons, and short messages. On the strategic map the buttons grow with the map (40 px on the iPad).

**Not yet:** the guide itself, the options screen's own lines, the keyboard button, the loading screen and the start page.

## Alternatives

- **A free pixel font** (Silkscreen, VT323, Jersey 10, Pixelify Sans): all tried. They look like other games.
- **The game's own icons,** read from the player's data like the letters: there are some for walking, crouching and crawling, but none for most of our buttons, and two styles in one row.
- **Buttons of 44 px with words,** as before: easier to hit, but twice the area, and they looked foreign.

## Open

- Whether 27 px are big enough for a finger, above all on the iPhone. The neighbours touch. What cannot be undone asks first (Load) or is off when it does not apply (Done).
- The pictures on the start page and in the README still show the old look.
