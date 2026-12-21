# A README.md that lists our changes

- **Status:** implemented
- **Date:** 2026-12-21

## Request

The user (2026-12-21): is there a README.md in the root folder? Write all optimisations and fixes added so far into it.

## Decision

- There was none, only `README.txt` from the ja2-web release. A new `README.md` describes the project and lists everything we changed and added, grouped like [the decisions](README.md): platform, game data and memory, savegames, display and sound, touch controls, the guide, the engine patches, debugging and tests. Each item links its decision; the details stay there.
- `README.txt` stays as it is: it is the release's own note, and branch `master` keeps the release unchanged.
- When a change is added, its line goes into `README.md` too, along with the decision.
