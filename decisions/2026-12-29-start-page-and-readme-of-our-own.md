# A start page and a README of our own

- **Status:** implemented, tests pass; not yet looked at on the iPad
- **Date:** 2026-12-29
- **Replaces:** [A README.md that lists our changes](2026-12-21-readme-lists-our-changes.md)

## Request

The user (2026-12-29): the README should show the most important selling points instead of the long and partly cryptic list, with some screenshots; the original's README goes into a file of its own, linked at the very bottom. The start page should draw a clear line: what our version can do (iPad, walkthrough, offline), and for everything else send people to the original's site.

## Decision

- **`README.md`** is for people who come across the project: what this version does, with pictures, when the original is the better choice, and how to run it.
- **`CHANGES.md`** has the full list that was in `README.md`. It stays because GPL-3.0 asks for a notice of modifications, and because the engine patches are listed nowhere else.
- **`ORIGINAL-README.md`** is the original's `README.md` of v1.0.4, unchanged.
- **`play/launcher.html`**, the start page at the site's root, is written anew: one button to play, what this version does, and a box that sends people with a computer to https://ja2.virtastic.app. The button's text follows what is there: the player's own game on this device, the server's data package, or neither ("Choose your game"). With a package, "Use your own copy instead (ZIP)" asks for the ZIP at once.
- **Gone from the start page:** the folder picker (`?src=local`), the Cloud Locker (`?src=cloud`), Virtastic's home page and social media links, and the link to `privacy.html`, which describes Virtastic's service. The code behind the two ways stays in the page, so merges from the original stay easy. The build switch `CLOUD_LOCKER` in the `Dockerfile` only hid the tile and is gone.
- **The canonical address and the preview picture** of the original's site are gone from the start page. Our own came with the [public website](2026-12-29-public-website-on-uberspace.md).
- **The pictures** are in `play/shots/`, used by the README and the start page: JPEG, 1600 px wide, 1.6 MB together. They show the game's art, as screenshots of any game do. That is different from the [menu icons](2026-12-14-public-fork-of-ja2-web.md) cut out of the game, which were removed.
- **A big "Thank you"** (user, 2026-12-30: very far up, because "I only benefit from their groundwork"): to Virtastic for ja2-web and to the team of JA2 Stracciatella for the engine, with links to both. A red heart stands beside it (user, 2026-12-30): a character of our own font, drawn like the red 2 in the title. It is as big as the title and stands right below the Play button, before any picture, so it is on the first screen on the iPad and on an upright iPhone.
- **The texts are the user's own words** (2026-12-31): the gestures with one and two fingers, the guide as a stand-in for the manual, Android as less tested, and a link to Virtastic's site again, now in the thanks. Do not reword them unasked.

## How the pictures were made

With `tests/drive.mjs` at the iPad's size (1194×834, twice the pixels) and an iPhone's (734×393, three times), from the test savegames: a street fight at the bar in Drassen (C13), the bar itself, and the guide. The street fight (`battle.jpg`) is staged with the game's test keys: Ctrl+T on the map brings the squad there from `f12-ice-cream-truck.sav` (18:32, still light), Alt+T puts each merc in place, Alt+B adds soldiers, Ctrl+K drops the grenade; then a series of pictures, with the engine's frames held for each, and the best one. `zip.jpg` is a part of the screen that asks for the ZIP. The game is the German edition.

On 2026-12-31 `battle.jpg` was taken again, for [an iPad with a hand around it](2026-12-31-ipad-and-hand-around-the-picture.md).

On 2026-12-30 `battle.jpg`, `iphone.jpg`, `items.jpg` and `og.jpg` were taken again with [the new look of the buttons](2026-12-30-pixel-look.md). The street fight now starts from `c13-bar-door.sav`, which is in Drassen already: Alt+T for each merc, L and a click to make them look up the street (else they do not see the soldiers), Alt+B five times, Ctrl+K, zoom 1.3. The mouse pointer on the panel was painted over. The menu on the iPhone is a long press on Cliff in `c13-at-the-counter.sav`. `guide.jpg` and `live-map.jpg` start from the same savegame: M for the map, W for the names of the towns, then the guide with B13 and all tips open, and with C13 and the live game data. `zip.jpg` is the plate of the ZIP screen, with the steps open.

## Open

- ~~The public website: its address, a privacy page of our own, and the texts in `play/index.html`~~: done, see [The public website](2026-12-29-public-website-on-uberspace.md).
