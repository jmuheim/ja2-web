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
