# Enlarge the game with `?scale`

- **Status:** implemented. Since 2026-12-14 the scale can also be set on the options screen, see [2026-12-14-scale-setting-on-options-screen.md](2026-12-14-scale-setting-on-options-screen.md). Since 2026-12-31 it is the map's only, 1.25× by default; the controls have [a size of their own](2026-12-31-controls-size-apart-from-the-map.md)
- **Date:** 2026-12-13

## Context

On the iPad everything was too small.

## Decision

- `?scale=<factor>` makes the engine render at window size divided by the factor (never below 640×480). The page then stretches the image to the full screen without distortion.
- The value is remembered in `localStorage`, so it also applies to the home-screen app (per address). `?scale=1` resets it.
- Mostly the tactical view and shops get bigger, and less of the map is visible. Menus, the laptop and the strategic map already fill the screen.
- The image gets slightly softer. After rotating the iPad, black borders remain until the page reloads.

## Alternatives

- **Changing the scale in-game, e.g. with a pinch:** not possible. The resolution is written into `ja2.json` at boot, and the engine builds its buffers and screen layouts from it. A pinch that picks the scale for the next start, plus a restart button, was offered. The user declined: fine as it is. On 2026-12-14 the user asked for a setting on the options screen that applies after a restart.
