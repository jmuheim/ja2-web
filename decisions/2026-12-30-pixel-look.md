# Our controls look like the game's own panel

- **Status:** implemented (`play/page/pixels.js`, the letters in `play/page/letters.js`), tests pass, iPad and iPhone test pending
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

## The other screens

The user on 2026-12-30, with a picture of the loading screen: "the other screens should have the pixel look too".

- **All of them have it now:** the loading screen, the screen that asks for the ZIP, the question before an update, our lines and dialogs on the options screen, the log, the savegame bar in the main menu, the import's question, the bar when the game is stuck, the keyboard button and the guide.
- **A dark plate in a frame of metal** with a screw in each corner (`px-frame`) for what stands alone: the loading screen and the dialogs. The guide is full screen, so only its head is metal, and its tips are plain dark plates with their category's colour at the left.
- **Bigger there** (`--big`): on these screens a pixel is half as big again as on the battlefield, in whole pixels of the screen (1.5 on the iPad, 1.33 on the iPhone). They are read, not played on, and nothing of the game stands beside them to compare.
- **Checkboxes** (`px-check`) have a light border like the game's own. With a dark one an empty box could not be seen.
- **A trace of rust instead of black** (user, 2026-12-30) behind the start page, the privacy page and the loading screen: the same metal at a quarter of its strength (`--rust`), twice as coarse as on the battlefield. Not behind the guide, where it would lie under long texts.
- **Not changed:** the wizard of the Cloud Locker in `style.css`. It is the original's and unused here.

## The start page and the privacy page

The user on 2026-12-30: "apply the pixel look to the published website too".

- **The same metal:** `launcher.html` and `privacy.html` load `pixels.js`. The Play button is a lit (gold) button, the pictures and the box about the original have a frame of the dark metal with a screw in each corner, and the icons stand beside the headings. The brighter metal was too loud around the pictures.
- **Headings in our own capitals** (below). The game's letters come from the player's data, and nobody has given any yet on this page.
- **The script tags of the start page say `./page/`**, not `page/`: by the latter the offline worker takes a page for the game (`rootPage` in `sw.js`), and everybody who has been here before would get the game instead of the start page. The workers already on people's devices do that too, so changing `sw.js` would not be enough. A test in `test_sw.mjs` watches it.
- **Texts to read stay in the system's font**, as in the game.
- **New pictures**, all of them: the old ones showed the round buttons and the old guide.

## Our own letters are a font

At first the headings were pictures (SVG) that a script put in the place of the words. The user on 2026-12-30: "can't we make a font of our own from them?" Yes, and it is simpler: ordinary text, which wraps, can be selected and is read out by a screen reader, with a class instead of a script.

- **Two alphabets,** drawn as text in `letters.js`, one character per pixel: "ja2 caps", capitals with strokes of two pixels, for headings and buttons; and "ja2 plain", thin and with small letters, for short lines like the version on the loading screen and the names on the guide's map.
- **No font file:** the page makes TrueType fonts from them when it starts, with the same code that already did it for the game's letters. They are there at once, also offline, and before the game's data is.
- **Twelve pixels to the em:** at 12 times `--px` a pixel of the letters is one of ours, and sharp.
- **The gold title** (`px-gold`) is twice as fine, so that a stroke has room for a light edge, a dark edge and gold between them. The edges are fonts too ("ja2 caps low" and "ja2 caps high"), laid over the word.
- **The game's letters come first** on the buttons, once the engine has them. Until then, and where they cannot be read, ours stand in.

## Alternatives

- **A free pixel font** (Silkscreen, VT323, Jersey 10, Pixelify Sans): all tried. They look like other games.
- **The game's own icons,** read from the player's data like the letters: there are some for walking, crouching and crawling, but none for most of our buttons, and two styles in one row.
- **Buttons of 44 px with words,** as before: easier to hit, but twice the area, and they looked foreign.

## Open

- Whether 27 px are big enough for a finger, above all on the iPhone. The neighbours touch. What cannot be undone asks first (Load) or is off when it does not apply (Done).
- The fonts are checked in Chrome only. Safari must take a font made in the page the same way; the game's letters already come like that.
