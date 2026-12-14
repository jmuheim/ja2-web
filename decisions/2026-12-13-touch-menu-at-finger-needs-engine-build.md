# The touch menu next to the finger needs an engine change

- **Status:** deferred
- **Date:** 2026-12-13

## Context

The user asked whether Stracciatella's touch menu (Do/Item/Run/X, Do/Aim/Mode/X, Do/Run/X), which always sits in the bottom-right corner, could appear where you tapped, like a context menu.

## Decision

Not from `controls.js`. The engine draws the menu at a fixed spot, and JavaScript knows neither whether it is visible nor which buttons it has. An HTML menu at the finger would have to guess and would be unreliable.

In the engine it is a small change, deferred until engine builds are set up (see [No engine changes yet](2026-12-13-no-engine-changes-yet.md)):

- The buttons are positioned in one place (`rebuiltButtons` in `Touch_UI.cc`), and the engine already knows the last tap position.
- Place the menu next to the finger, so the finger does not cover it.
- Keep it inside the screen edges.
- Make the buttons larger than 32 px.
