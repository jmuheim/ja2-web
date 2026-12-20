# Touch menu drawn after 300 ms

- **Status:** superseded the same day by [No touch menu](2026-12-20-no-touch-menu.md); it was built as `fbcc956a07d1`, never shipped, and is not in the patches
- **Date:** 2026-12-20
- **Related:** [Double tap makes mercs run](2026-12-13-double-tap-runs.md), [Long press on the battlefield](2026-12-20-long-press-on-the-battlefield.md)

## Decision

The grey touch menu (Do / Run / Item / X) is brought up at a tap as before, but its buttons are only created 300 ms later (`TOUCH_MENU_DELAY`, `Touch_UI.cc`; `UpdateTacticalTouchUI()` runs at the end of every frame). A menu that is already up and changes its mode stays; one that moves to another target waits again.

## Why

The first tap of a double tap goes to the engine at once, because the page cannot know that a second one follows. The engine showed its menu, and the second tap, sent as a mouse double click, closed it again: the menu flashed in between (user, 2026-12-20, iPad). With the delay the first tap's menu is never drawn if the second tap follows within 300 ms; a plain tap shows it 300 ms later than before.

## Also in patch 0013

The long press no longer presses "Do" on open ground: the user does not need it, the double tap is the way to walk or run at once. A long press there is a plain tap now (see the long press decision).

## Alternatives

- Delay the first tap in `controls.js` until the double-tap window (600 ms) is over: every tap would lag by that much, and the engine's own touch handling would not see the finger.
- Hide the buttons instead of not creating them: `GUI_BUTTON::Hide()` only disables the area, the button is still drawn.

## Open

- Whether 300 ms is right: a slow double tap (gap over 300 ms) still flashes the menu, a plain tap feels slower. `TOUCH_MENU_DELAY` is the one number.
