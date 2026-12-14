# iOS keyboard button for text fields

- **Status:** implemented, tested in Chrome; entering the I.M.P. code on the iPad is not explicitly confirmed yet
- **Date:** 2026-12-13

## Context

The game draws on a canvas, so iOS shows no keyboard. Creating an I.M.P. merc (activation code `XEP624`) and naming savegames were blocked. The engine calls `SDL_StartTextInput` when a text field becomes active, but in the browser that does nothing, so the page does not know when a field is active.

## Decision

- A **"Keyboard" button** appears at the bottom right on the laptop screen (10) and the save/load screen (17).
- The button is a `<label>` for a hidden input field. A tap on it lets iOS focus the field natively, which opens the keyboard. A `focus()` from script in the button's `touchend` did not.
- Typed text goes to the game as `keypress` events with **only `charCode`**. With `keyCode` 48–57 the digits were dropped. Editing keys (Backspace, Delete, Enter, Escape, Tab, arrows) go as `keydown`/`keyup`. Enter and Escape close the keyboard. Typing does not trigger game shortcuts.
- The button is gold, 56 px high, with bold text, and pulses three times when it appears; the user asked for it to stand out more. While the keyboard is open it is dark with a gold border.

## Notes

- With a hardware keyboard attached, iOS never shows the on-screen keyboard.
