# A second swipe while the map still scrolls, and fingers left over from a gesture

- **Status:** implemented, tests pass, iPad and iPhone test pending
- **Date:** 2026-12-31
- **Asked for by:** the user, from [the list of known bugs](2026-12-31-known-bugs.md)

## Context

Two fingers move the map [in the engine's steps](2026-12-13-map-scrolling-through-arrow-keys.md), at most one every 20 ms. After a brisk swipe the map is still on its way when the fingers have lifted. `controls.js` ignores a touch in that time, because a tap would land where the map has moved on. It did so before it counted the fingers. This had two effects, both seen in the game with the tests below:

1. **The next swipe did nothing.** Two swipes of 80 pixels in a row moved the map by 80, not by 160.
2. **The finger that lifted last made a tap.** Once the first finger was up, the gesture was over, and the other one's events went to SDL. SDL had never seen it land and took its next move for a landing. The selected merc got a target to walk to. The same happened with every finger that came into another one's gesture: a rubber band, a long press, a right click.

## Decision

- **A second finger makes it a swipe**, also while the map still scrolls. What is left of the swipe before is not dropped: the map goes as far as both together.
- **One finger alone is still ignored** until the map stands still.
- **A finger refused once stays refused until it lifts**, whatever happens to the gesture it came into. When a new finger joins it, the two scroll the map.

## Alternatives

- **Stopping the map when the next fingers land**, as map apps do: the way that was still to go would be lost, and that is the point of a second swipe.
- **Swallowing every event without a gesture:** simpler, but it would also take the end of a touch that SDL or a button had seen begin, for example one from before `controls.js` was loaded.

## Tests

- `tests/suite-controls.js`: two swipes in a row, with the fingers landing together and one after the other; one finger in that time; a finger left over from a rubber band alone, beside a finger on a button, and joined by a new one.
- `tests/suite-engine.js`, phone session: the same two bugs in the game. Both tests fail with the `controls.js` of before.
