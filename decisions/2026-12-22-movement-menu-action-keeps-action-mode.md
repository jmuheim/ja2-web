# The movement menu's action button keeps action mode

- **Status:** implemented (engine patch 0021, first in build `999e3709d08f`, now in the default `ddc5e424b0e9`); the quicker way since the same day: a long press with the tool in hand ([long press](2026-12-20-long-press-on-the-battlefield.md), patch 0022); tried in desktop Chrome with touch events, iPad test pending; tests not run
- **Date:** 2026-12-22

## Problem

Reported by the user on the iPad: a merc with wire cutters in hand did not cut a fence. A double tap on the fence did nothing; the long press's movement menu offered "cut", but a tap on the fence afterwards did nothing either. With the mouse, a right click (action mode) and a click on the fence worked.

## Cause

Found with a build that logged every change of the UI mode (`Handle_UI.cc`, `HandleTacticalUI`): the menu's action button changed to action mode (event `M_CHANGE_TO_ACTION`) and in the very next frame `M_ON_TERRAIN` took it back to move mode. `M_CHANGE_TO_ACTION` is a single event; after it the engine goes back to the previous event if the pointer is in the viewport, else to `M_ON_TERRAIN`. The menu's full-screen overlay has just gone, so the viewport does not have the pointer in its area yet. The look, talk and hand buttons of the same menu were already exempt from this ("ATE: Check first that some modes are met"); action mode was not. A right click changes to action mode from inside the viewport, so it was not affected. With a mouse on a desktop the same happens (tried: a click on the menu's action button without moving the mouse afterwards); there the next mouse move would not bring action mode back either.

## Decision

Engine patch 0021: action mode is exempt as well, so it stays after the menu's action button. This holds for every item with an action button: wire cutters, first aid kit, tool kit, guns, knives, explosives.

Together with the `controls.js` change of the same day ([double tap](2026-12-13-double-tap-runs.md), a quick second tap on an action's target is a plain tap), the way on a touch device is: long press on the merc, the action button (wire cutters), tap the fence (the target is set), tap it again: the merc walks there and cuts. Tried in desktop Chrome with synthetic touch events on the user's quick save: Mud66 cut the fence ([screenshot](../screenshots/wire-cutters-cut-the-fence.png), not in git).

## Not changed

- A double tap on the fence in move mode still only runs there; the wire cutters need action mode, as on a desktop.
- Tests: written, not run yet (the user saves credits): `suite-engine.js`, session "tablet 1180x706, touch, wire cutters" (the action button gives action mode and it stays; two quick taps on the fence cut it), and `suite-controls.js`, "a quick second tap on a target … stays a plain tap" for `shoot` and `action`.
