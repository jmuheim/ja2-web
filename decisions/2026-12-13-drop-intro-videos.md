# Drop the intro videos

- **Status:** implemented
- **Date:** 2026-12-13

## Decision

`Intro.slf` (Smacker videos, 72 MB) is left out of the data package. The package shrank from 577 to 508 MB, which matters because the whole package sits in memory on the iPad.

## Why it is safe

- The engine only requires that some SLF archive exists, not a fixed list.
- A missing video throws a `std::runtime_error`, which `SmkOpenFlic` catches and logs (`Cinematics.cc`). The intro then moves on to the next video (`Intro.cc`). The "Urban Chaos" mod relies on the same behavior.
- The console shows errors like `Failed to open 'INTRO/…smk'`. They are expected.

## Consequences

- No start video, no intro when starting a new game, no ending sequence.
- The videos cannot be re-encoded to something smaller: the engine only plays Smacker.

## To undo

Put `Intro.slf` back into the prepared Data folder and rebuild the package (see [Serve the game data as a prebuilt package](2026-12-13-game-data-as-hosted-package.md)).
