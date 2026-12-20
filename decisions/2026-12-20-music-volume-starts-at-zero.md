# Music volume starts at 0

- **Status:** implemented in engine patch 0014 (build `177d31afbc2e`, the default); tests not run yet (the user saves credits); iPad test pending
- **Date:** 2026-12-20
- **Related:** [Sound in silent mode](2026-12-15-sound-in-silent-mode.md), [Build the engine from source](2026-12-19-build-engine-from-source.md)

## Decision

A player without saved settings starts with the music volume at 0 (`InitGameSettings()` in `GameSettings.cc`: `MusicSetVolume(0)` instead of 63). Sound effects and speech stay at 63. The music slider on the options screen turns it up; the game saves the value with the other settings.

## Why

The user asked for the music to be off by default (user, 2026-12-20).

## What does not change

- `InitGameSettings()` only runs when there is no settings file or its version is old. Anyone who already has saved settings keeps their music volume. To get the new default on a device, delete the settings file (clear the game's saved data in the browser) or set the slider to 0.
- The page does not touch the volume, so the default is the same in every browser and on every device.

## Alternatives

- Set the slider from the page after the first start: the page does not know the engine's settings file and would have to guess when it is the first start.
- Change the initial `uiMusicVolume = 50` in `Music_Control.cc`: the settings loader overwrites it right after the start, so it would do nothing.
