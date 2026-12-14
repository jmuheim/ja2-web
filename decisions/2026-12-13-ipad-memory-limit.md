# Live with the iPad memory limit for now

- **Status:** accepted, watch during testing
- **Date:** 2026-12-13

## Context

- The user's iPad is an **iPad Air 4 with 4 GB RAM**. A single web process probably gets about 1.5 GB; Apple does not publish the limit.
- The game needs the 508 MB data package in memory (MEMFS), at least 512 MB of WebAssembly heap (`INITIAL_MEMORY`), plus Safari itself.
- Loading a savegame reloaded the page (iPadOS killed it) until the user closed all other tabs and apps. Then it worked.

## Decision

- Accept it for now: close other apps and tabs before playing.
- Autosaves and the [backup to the Mac](2026-12-13-savegame-backup-to-mac.md) keep losses small. The [version line](2026-12-13-loading-screen-version-line.md) shows "Last session: CRASHED" after such a kill.

## If crashes recur

Keep the big archives (speech, about 175 MB) in Cache Storage and read them on demand instead of copying the whole package into memory at start. That frees about an eighth to a sixth of the memory, but it is a bigger change.

Any additional data, such as Wildfire maps, makes this tighter.
