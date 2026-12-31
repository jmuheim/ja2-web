# The in-game guide: an overlay over the player's strategic map, the place detected from file reads

- **Status:** implemented, iPad test pending; on the strategic map it opens at the sector selected there since [2026-12-31](2026-12-31-guide-follows-the-selected-sector.md)
- **Date:** 2026-12-19

## Context

The guide in [walkthrough/guide/](../walkthrough/guide/) holds tips per sector, screen and topic, each with spoiler levels (see [walkthrough/README.md](../walkthrough/README.md) and the idea in [Walkthroughs and guides one tap away](2026-12-15-walkthroughs-in-game-idea.md)). The overlay should open at the place the player is in. The plan was to read the engine log line `Loading map: …`, or to wait for an engine change.

## What was tested

- **The log line does not come.** Loading a savegame in desktop Chrome prints no `Loading map:` line at the default log level. The text sits in the wasm next to the map editor's summary strings.
- **The map reads do.** The engine reads maps from `Maps.slf`, which lies in MEMFS. (Since 2026-12-20 the guide takes the sector from the game state the default engine reports instead, see [own engine as default](2026-12-20-own-engine-as-default.md).) Its table of contents (261 entries, 280 bytes each at the end of the file) gives each map's name, offset and length. A hook on the file's `read` saw only `A9.DAT`, from offset 0, when a savegame in Omerta was loaded, also while the game then showed the strategic map.

## Decision

- **No engine change.** `guide.js` wraps `FS.open`: the stream of any `maps.slf` gets a `read` that reports the map whose start (offset 0) is read; a loose map file (`maps/a9.dat`) reports on open. The archive is opened at boot, so `index.html` installs the hook in `preRun`.
- **Keys:** the map name without `.dat`, upper case, and without the variant suffix `_A` (and `_M` for `P3_M`). The variants are where Skyrider waits and where the weapon cache is, so the guide must not tell them apart.
- **Where the player is:** the last sector loaded. On the strategic map this is the sector the game last showed, which is what the guide opens at; the player can tap another one.
- **The laptop page** comes the same way from `Laptop.slf`: each page loads its graphics when it opens, and one file per page tells it (table `LAPTOP_PAGES` in `guide.js`). Seen in desktop Chrome on 2026-12-19:

  | Page | File |
  |---|---|
  | E-mail | `MAILWINDOW.STI` |
  | A.I.M., also its sub-pages | `AIMSYMBOL.STI` |
  | I.M.P. | `IMPSYMBOL.STI`, `METALBACKGROUND.STI` |
  | Bobby Ray's | `BOBBYWOOD.STI` |
  | Insurance | `LARGETITLE.STI`, `LEFTTILE.STI` |
  | Funeral home | `MORTUARY.STI`, `MARBLE.STI` |
  | Florist | `LEAFBACK.STI` |
  | Files, History, Personnel, Finances | `FILEVIEWER.STI`, `HISTORYWINDOW.STI`, `PERSONNELWINDOW.STI`, `FINANCESWINDOW.STI` |

  Not seen, going by the file names: M.E.R.C. (`MERCSYMBOL`, `MERCBACKGROUND`; not open on day 1) and the Bobby Ray's sub-pages (`GUNBACKGROUND` and the like; under construction on day 1). Files that a page shows from another site (the A.I.M. links page loads `BOBBYRAYLINK`, `MORTUARYLINK`, `INSURANCELINK`; the A.I.M. home page loads the ads `FLOWERAD_16`, `BOBBYRAYAD_21` …) are not in the table. The page is forgotten when the player leaves the laptop. Closing the browser to the bare desktop is not seen, so the guide then still opens at the last page.
- **The overlay:** a button at the top right on the tactical view, the strategic map, the laptop and the shop opens a full-screen page of our own over the game (like the Log page), with three tabs:
  - **Map:** a 16×16 grid drawn as SVG, rows A–P, columns 1–16, with a legend, over **the player's own strategic map** (below). Sectors with entries get a dot, sectors with underground levels a triangle; the sector loaded last is outlined. A tap shows the sector's entry beside the grid (below it on narrow screens); sectors with underground levels get chips for them. Before the player has been on the strategic map in this browser, the grid is drawn from the guide's data alone: towns, SAM sites and other places coloured, towns labelled. That plain grid was a stopgap (user, 2026-12-19: it only has to work).
- **The player's strategic map** (added 2026-12-19, same day): while the strategic map is on screen, `guide.js` copies the map out of the frames the engine uploads to WebGL (`texSubImage2D`, the same call the side panel reads), at most every half second and the last frame always included. Sector A1 starts at (291, 28) of the 640×480 art, sectors are 21×18 px (`MAP_VIEW_START_X/Y + MAP_GRID_X/Y` in the engine). The copy is a PNG `data:` URL of about 230 KB in `localStorage`, so it is there after a reload; it stays in the player's browser and never enters the repository. It shows what the player's map shows, including the game's mouse cursor where it was and any popup that was open over the map.
  - **Screens** and **Topics:** lists of the `screen:` and `topic:` entries. The overlay opens on the entry for the current screen when that is the laptop (at the detected page, e.g. `screen:laptop/aim`; a page without an entry, such as the funeral home, falls back to `screen:laptop`), the shop or autoresolve.
- **Grouped tips and Open all** (added 2026-12-19, same day; user: a switch like "open/close all", and categories with several items bundled): tips of one category in an entry come as one group, a header with the category chip and the count ("How it works · 2 tips") that opens and closes on a tap; inside, the tips are numbered instead of repeating the chip. A category with one tip stays a plain card. The groups start closed; their state is in `localStorage` (`grp`). Above the tips a button "Open all" opens every group and brings each closed tip to its first hint (the deeper levels stay behind their taps, so it spoils no more than a tap on each card would); when everything is open it reads "Close all" and closes groups and tips. It shows only where an entry has more than one visible tip.
- **Number in the first line, and "Always show all in full"** (added 2026-12-19, same day; user: the numbers took a line of their own, and he wants to read all tips in full at once): the number of a grouped tip now sits inline in its first line (the hint, or "Tap for a hint" while closed). A checkbox "Always show all in full" above the tips (`st.full`, in `localStorage`) shows every tip with all its levels, notes and sources and every group open; while it is on, the Hide links and the group toggles are not shown. The checkbox reads "Always show full contents" (renamed the same day), and the Open all / Close all button stays beside it; with the checkbox on it reads "Close all", and a tap switches the checkbox off and closes everything. It is a global switch, not per entry, and it is off by default so the spoiler levels stay the default.
- **Live reload with `?dev`** (added 2026-12-19, same day; user: changes should reach the running game, like `controls.js`): `guideHost` in `index.html` polls `guide.js` and `guide.json` every 1.5 s while dev mode is on (the same switch as for `controls.js`) and, on a change, syntax-checks and evals the new `guide.js`. The new copy takes over from the running one: the old copy's `destroy()` removes its box, button and style and saves the settings; the sector and laptop page are carried over, and an open overlay is rebuilt in place (same tab and entry). The hooks into the engine (`FS.open`, `texSubImage2D`) are installed once and call whichever copy is current through `window.__ja2Guide`, so a reload neither stacks hooks nor loses the file-read tracking. A change to `guide.json` (rebuilt by `build-guide.py`) reloads the same way, since the new copy fetches the data again. Tested with a stub page (reload while open and while closed, the `FS.open` hook reaching the new copy); the poll in `index.html` itself is not tested in the running game yet.
- **Keyboard shortcut** (added 2026-12-19, same day; user: a shortcut for the book button, named in brackets): the physical key left of 1 (`code` `Backquote`, constant `SHORTCUT` in `guide.js`) opens the guide wherever the book button shows, and closes it again (Escape still closes too). The engine has no use for it: F1–F6, the letters and Space are taken, see the manual notes. The game does not see the key (no Ctrl/Cmd/Alt combinations are taken, and not while a real text field has the focus). The button's tooltip and `aria-label` read "Guide (key)" with the key as the layout prints it, asked from Chrome's `navigator.keyboard.getLayoutMap()` (it says `<` on the Swiss Mac keyboard here, because Chrome puts the ISO key left of Z on that code); Safari has no layout map and shows `` ` ``. Typing that character into a save name in the game's own text field opens the guide, since those fields are not DOM inputs.
- **Tip count on the book, one badge per category** (added 2026-12-19, same day; user: the icon should show how many hints there are for the current screen, then: a badge of its own per kind of hint): a row of small round badges under the book button, one for each category that has tips in the entry the overlay would open at (the sector loaded last, or the laptop page / shop / autoresolve entry) and is switched on, in the category's colour with its count, in the order of the categories. No badges at 0. Hidden places (Tixa, Orta) count nothing until they are found, so the numbers cannot give them away. They update when a map or laptop page loads, on a screen change and when a category is switched; the guide data is fetched once the button first appears. The tooltip spells them out: "Guide (<): 2 Essential, 1 Warning". The row hangs below the button and may cover a little of the game's top right corner; the first version showed one total number on the button.
- **No game art in the repository.** The grid, colours and labels are drawn by the page from the guide's own data; the map picture comes from the player's running game.
- **Spoiler levels and categories** as in the walkthrough README: level 0 at once, one tap per further level; `essential` and `warning` on by default. Choices and the sectors visited live in `localStorage`, in try/catch.
- **Hidden places** (`hidden: yes`, Tixa and Orta) look like empty sectors ("No tips for this place") until a map in their sector has been loaded (since 2026-12-31: until [the game being played counts them as found](2026-12-31-hidden-places-by-the-savegame.md)). A general switch "Places not found yet" among the categories shows them all; a question on the sector itself would tell the player that something is there.
- **Data:** `walkthrough/build-guide.py` (Python, standard library) builds `guide.json` from `walkthrough/guide/*.md`; it is generated, but committed, so the site needs no build step. `guide.json` and `guide.js` are in `SHELL_FILES` of `sw.js`, so the guide works offline even if it was never opened.

## Alternatives

- **Pick the sector from a list:** works, but a map is quicker to find a place on.
- **A screenshot of the strategic map in the repository:** it is game art and the repository may become public.
- **Tap the sector on the game's own strategic map:** possible (the map's position in the 640×480 art is fixed), but it needs a mode in `controls.js` and works on one screen only. Can come later.
- **An engine build that reports the sector and the laptop page:** not needed, the file reads tell both.

## Result in desktop Chrome

- The sector is known from boot: after loading a savegame in Omerta the guide opens at A9, marked "you are here", also from the strategic map.
- Spoiler levels, underground chips (A10 → B1), category switches and the Screens list work, at full size and in a 734×393 frame (iPhone in landscape). There the button sits in the black margin beside the strategic map and in the empty top of the side panel column in the tactical view.
- The copy of the strategic map lines up with the grid (the town outlines fall on the sector borders), at full size and in the 734×393 frame, and it stays the strategic map after switching to the tactical view.
- On the laptop the guide opened at E-mail after the mail program, at A.I.M. after the A.I.M. page, and at Laptop on the funeral home; after shutting the laptop down the page was forgotten and the sector (A9) kept.
- Screenshots: `screenshots/guide-*.png|jpg` (not in git).

## Next

- Test on the iPad and the iPhone.
- Check M.E.R.C. and the Bobby Ray's sub-pages once they are open in a savegame.
