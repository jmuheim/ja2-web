# Rename the working branch to `touch-devices-and-walkthrough`

- **Status:** implemented
- **Date:** 2026-12-20

## Context

The work started as a way to play ja2-web on the iPad, so its branch was called `ipad`. It has since grown well beyond that (user, 2026-12-20): the iPhone, offline play, touch controls, an in-game walkthrough and guide, live game data from the engine ("god mode"), our own engine builds and regression tests. The name no longer said what the branch holds.

## Decision

- The working branch is now **`touch-devices-and-walkthrough`** (chosen by the user from several proposals). It is the only working branch; `engine`, the branch of the engine rework, was merged into it and deleted the same day.
- **`master` stays** as it is: the unchanged ja2-web v1.0.4 release. `git diff master touch-devices-and-walkthrough` shows everything we changed, and a new ja2-web release can be imported onto `master` and merged from there.
- The branch of our engine patches in the source checkout (`engine/setup-source.sh`) is now **`engine-patches`** instead of `ipad-engine`: named after what it holds, so it does not have to follow the repository's branch name.
- The project description in `CLAUDE.md` now names the whole scope.

## Alternatives

- `main` for the work: easy to mix up with `master`.
- Merging the work into `master`: the unchanged release would only be reachable through its first commit.
- Other names proposed: `ja2-web-plus`, `extended-edition`, `guided-web-edition`, `play-anywhere-with-guide`, `arulco-companion`, `develop`.
