# Show a version and status line on the loading screen

- **Status:** implemented (texts English since 2026-12-14)
- **Date:** 2026-12-13

## Context

On the iPad it was hard to tell whether a stale page from the cache was running: the Web Inspector console takes no commands while the game runs, and a home-screen app has no reload button.

## Decision

The loading screen shows one line, for example:

`Last session: CRASHED (probably memory) · Page 13/12/2026, 17:02 · Engine 657728f4 · SW v2 · Data 506 MB from … · ready offline · Mac reachable · Saves: 4 on the Mac · ↻ reload`

- **Last session:** "CRASHED (probably memory)" when the page died without a clean exit, "game exited (reason)" when the engine quit itself.
- **Page / Engine / SW / Data:** date of `index.html`, engine hash, service worker cache generation, cached data package ("ready offline" or "Data not cached").
- **Mac reachable / NOT reachable:** a HEAD request for `sw.js`, which the service worker never answers from the cache.
- **Saves:** result of the savegame sync with the Mac.
- **Tapping the line reloads the page.** It only works while the loading screen is visible.

## Fix that came with it

Once hidden, the line no longer takes clicks. It lay over "Continue Saved Game" and reloaded the page when tapped slightly too high.

## 2026-12-22: the date of controls.js

"Page" is the date of `index.html` only. After a change to `controls.js` alone the line looked unchanged, and on the iPad it seemed the change had not arrived. The line now also shows "Controls <date>", from the `Last-Modified` header of the `controls.js` the page loaded. The line is usually drawn before that fetch has finished (with the service worker already in control it is drawn at once), so the fetch draws it again.

## 2026-12-29: the date of all page files

"Page" is now the newest date of `index.html` and the files it loads (`page/`, `guide.js`), so a change to one of them shows. The line also says why an older version started, for example "SW: newer version not complete: page/saves.js (HTTP 404)", see [The page's files start as one set of one version](2026-12-29-page-files-as-one-set.md).
