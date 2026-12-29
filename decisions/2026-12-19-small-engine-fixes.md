# Small engine fixes: militia at mines, multi-selection in pan mode, the splash

- **Status:** implemented in engine build `0b096cf6d383` (patches `0001`, `0002`); on the iPad the multi-selection stays when scrolling with two fingers and the arrow pad (the page's scrolling, not the engine's pan mode, which the page does not use)
- **Date:** 2026-12-19

## Militia stuck at a buried mine (patch 0001)

A militia soldier who spotted a buried mine marked it for the enemy side only, planned the same path again, spotted the mine again and stopped, every frame, until the AI deadlock break ended his turn after 15 seconds (seen in the [engine log](2026-12-14-engine-log-on-options-screen.md)). Backported from [ja2-stracciatella PR #2546](https://github.com/ja2-stracciatella/ja2-stracciatella/pull/2546), which is on master for v0.23. Adapted to v0.22.1: there the side is a number, and the player's side (militia included) is `OUR_TEAM`.

## Multi-selection kept in pan mode (patch 0002)

`HandleTacticalUI()` drops a multi-selection in every UI mode but a few move-like ones, pan mode included. Pan mode only scrolls the map (two fingers in Stracciatella's touch mode, Shift + middle button with a mouse). It is now on the list of modes that keep the selection. The page still [scrolls through arrow keys](2026-12-13-map-scrolling-through-arrow-keys.md), which stays as it is; this makes the engine's own pan safe too.

## The splash as large as the main menu (2026-12-29, engine `963a8a7fec18`)

The German edition shows a SirTech/TopWare picture before the main menu. The engine stretched it over the whole frame, but the page enlarges only the 640×480 in the middle, as for the menu, so the logo was larger than the screen. How much was cut off depended on the scale. It is now drawn in those 640×480 (`JA2_Splash.cc`). `suite-engine.js` tests it.

## Not tested automatically

The first two have no test: the mine needs a militia soldier walking into a mine, and the page no longer uses the engine's pan mode. Both are one-condition changes.
