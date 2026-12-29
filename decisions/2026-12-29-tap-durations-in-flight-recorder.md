# The flight recorder notes how long each tap rested

- **Status:** implemented in `controls.js`, waiting for the log of an iPad session
- **Date:** 2026-12-29
- **Related:** [Long press on the battlefield](2026-12-20-long-press-on-the-battlefield.md), [Flight recorder](2026-12-20-flight-recorder.md)

## Decision

The 0.2 s of the long press (`LONG_MS`) stay as the user chose them on 2026-12-20. A review on 2026-12-29 found the margin small: a plain tap lasts about 60-150 ms by the estimate behind that number, and a tap that rests a bit longer opens the movement or assignment menu, bandages, or uses the tool in hand instead of selecting or walking. Nobody had measured the user's own taps.

So `controls.js` now writes to the flight recorder (kind `ctl`) how long the finger rested on the battlefield:

- `tap 87 ms`, `double tap 74 ms` for a tap that stayed a tap (the double tap: its second tap),
- `long press lifted after 412 ms` for a long press.

A drag, a two-finger gesture and touches outside the battlefield are not noted.

## How to read it

After a session on the iPad: options screen, the log view, Copy, and paste it. Then:

- plain taps well below 200 ms (most under 150 ms) and long presses well above: 0.2 s fits, or even less would;
- plain taps that reach 170-200 ms, or long presses lifted at 200-250 ms where the user meant a tap: raise `LONG_MS` (300 ms is the next step; iOS itself uses 500 ms).

The user can also say which long presses were not meant; their times are in the log.

## Alternatives

- Raise `LONG_MS` to 300 ms right away: the user found 0.5 s too slow on 2026-12-20 and asked for 100 ms; changing their choice without data would guess.
- Note the duration in the recorder's own touch listener in `index.html`: it would note every touch, also on the panel, and would not know which ones became long presses.
