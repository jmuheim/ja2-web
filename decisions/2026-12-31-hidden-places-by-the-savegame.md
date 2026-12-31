# Hidden places: found or not is the savegame's to say

- **Status:** implemented (patch 0051), tests pass, iPad and iPhone test pending
- **Date:** 2026-12-31
- **Asked for by:** the user, after the question in [the list of 2026-12-31](2026-12-31-what-could-be-better-idea.md)

## Context

The game keeps two towns off its map until the player has found them, Tixa and Orta, and four SAM sites. [The guide](2026-12-19-guide-overlay.md) does not give the two towns away either: their sectors look like empty ones. But it asked the browser, not the game. It remembered every sector that was ever loaded. So a second game showed both places from the first day, and the same savegame on another device hid them again.

The game itself forgot it too, and in the other direction. On the save and load screen the engine answers "found" for every place, because it only wants a name for the list there (`IsSecretFoundAt`). A save on that screen asked the same question and wrote the answer into the file. After loading it, both towns and all four SAM sites were on the map: seen with a new game, saved on day 1 at 01:00, before the first merc was hired. Quick saves were right, as they are not made on that screen.

## Decision

- **The guide asks the game.** The places found come from the engine's report (`secrets`), which the guide reads anyway when it opens and after a change of screen or sector. The switch for the live game data is not needed for this. The guide no longer remembers sectors.
- **A savegame gets what the game knows** (patch 0051): `GetSecretState` in `StrategicMap_Secrets.cc`, without the answer meant for the list.
- **"Places not found yet"** in the guide's categories still shows both at once.
- **Old savegames stay as they are.** One that was once saved on the save screen has all of them found, on the game's map and now in the guide as well.

## Alternatives

- **Stracciatella's own correction:** the original has since limited the answer to loading (`&& !gfSaveGame`). In a "Dead is Dead" game that is not enough: it saves on the load screen, right before it loads another savegame.
- **Putting old savegames right while loading:** possible for the towns. The game knows which sectors the player has been to, and its history has an entry when somebody tells about Tixa or Orta. Not done: it would take places off the map of a game in progress. For the SAM sites it was not looked into.

## Tests

- `tests/suite-engine.js`, session "new game": a new game, saved on the save screen, then another game loaded that has found all of them, then the new one again. Found or not is right each time, in the report and in the guide.
- With the engine of before, the same way by hand: all six found after loading. The test itself stops earlier there, at [the quick load that did nothing](2026-12-20-quick-save-buttons.md) after the save screen.
- `tests/suite-guide.js`, "hidden places stay empty until the game being played counts them as found". The old test did not notice that the switch "Places not found yet" was still on when it looked for the place.
- Not played: "Dead is Dead", and walking to Tixa on foot.
