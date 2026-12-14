# Keep the controls in `controls.js` with live reload

- **Status:** implemented
- **Date:** 2026-12-13

## Context

Every page reload restarts the game and copies the 508 MB package into memory. Trying out control changes on the iPad was slow.

## Decision

- All input additions live in `controls.js`. `index.html` loads it and runs it; the file registers itself as `window.__ja2Controls = { update, destroy }`. `update()` runs on every screen change.
- With **`?dev`** (remembered; `?dev=0` turns it off) the page checks `controls.js` every 1.5 s. When it changed:
  1. The new code is syntax-checked. On an error a red toast shows the message and the old version stays active.
  2. `destroy()` of the old version removes its buttons, styles, listeners and timers and releases held mouse buttons and keys.
  3. The new version runs, and a toast says "Controls reloaded".
- The game keeps running with the same savegame. The user asked for a short toast on every reload.
- `controls.js` is in the service worker's page cache, so the controls work offline.

## Alternatives

- **One-time upload of the game data, like F2 Touch,** to make testing faster: not needed. The data was already cached; the waiting time was the reload itself.
