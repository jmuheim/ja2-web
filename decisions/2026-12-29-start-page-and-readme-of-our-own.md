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

## How the pictures were made

With `tests/drive.mjs` at the iPad's size (1194×834, twice the pixels) and an iPhone's (734×393, three times), from the test savegames: a street fight at the bar in Drassen (C13), the bar itself, and the guide. The street fight (`battle.jpg`) is staged with the game's test keys: Ctrl+T on the map brings the squad there from `f12-ice-cream-truck.sav` (18:32, still light), Alt+T puts each merc in place, Alt+B adds soldiers, Ctrl+K drops the grenade; then a series of pictures, with the engine's frames held for each, and the best one. `zip.jpg` is a part of the screen that asks for the ZIP. The game is the German edition.

## Open

- ~~The public website: its address, a privacy page of our own, and the texts in `play/index.html`~~: done, see [The public website](2026-12-29-public-website-on-uberspace.md).
