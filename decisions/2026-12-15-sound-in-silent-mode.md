# Play the sound when the iPhone is set to silent

- **Status:** superseded on 2026-12-30 by [Music from other apps plays along](2026-12-30-music-from-other-apps.md); it worked on the iPhone
- **Date:** 2026-12-15

## Context

On the iPhone the game was silent; on the iPad it has sound. Safari on iOS mutes Web Audio while the iPhone is set to silent (switch, Action button or Control Center), but plays a video's sound. The iPad has no silent switch.

## Decision

- `presetAudioContext` in `index.html` sets `navigator.audioSession.type = 'playback'` before the engine opens its audio. The game then sounds like a video: it plays in silent mode.
- Safari 17 and later. Older versions and other browsers do not have `navigator.audioSession` and are not affected.

## Consequences

- Music or a podcast from another app pauses when the game starts its sound, as with a video. The alternative `'ambient'` would mix with it but obey the silent switch, which is the old behavior.
- To play without sound, use the game's own volume settings or the volume buttons.
