# Music from other apps plays along

- **Status:** implemented (`mixWithOtherApps` in `page/resolution.js`); tested in the headless Chrome with a stand-in for Safari's audio session, iPad and iPhone test pending
- **Date:** 2026-12-30
- **Replaces:** [Play the sound when the iPhone is set to silent](2026-12-15-sound-in-silent-mode.md)

## Context

The user wants to listen to music from the Music app while playing. The music stopped as soon as the game started, because the page set `navigator.audioSession.type = 'playback'`, so that the game had sound on an iPhone set to silent.

iOS ties the two together. WebKit maps the types to the system's audio categories without any options ([DOMAudioSession.cpp](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/Modules/audiosession/DOMAudioSession.cpp), [AudioSessionIOS.mm](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/platform/audio/ios/AudioSessionIOS.mm)):

| Type | Music from other apps | In silent mode |
|---|---|---|
| `playback` | stops | the game has sound |
| `ambient`, `transient` | plays along | the game is silent |

There is no type for "plays along, and sound in silent mode".

## Decision

The type is always `ambient`, set before the audio context is made: the context's first sound would stop the music. The log on the options screen notes it ("session ambient").

The game's own music is a separate matter: its volume [starts at 0](2026-12-20-music-volume-starts-at-zero.md).

## Consequences

- **With the iPhone or iPad set to silent, the game is silent**, as before 2026-12-15. To hear it, turn silent mode off.

## Alternatives

- **A switch on the options screen**, off at first: built the same day and removed again. The user wants it to be simply so, without a switch.

## To check on the iPad and the iPhone

- Music keeps playing when the game starts, and both can be heard.
- **After a short trip to another app (under about 2 s) the game may stay silent.** Another project reports this for `ambient` on iOS 27.2 and blames a bug in WebKit; longer trips and `playback` are not affected ([moku-labs/game#169](https://github.com/moku-labs/game/pull/169)). Their way out is a new audio context about 1 s after the return. Ours belongs to the engine, so that is only worth it if it happens here. The game would not hang: the sounds still end, they are just not heard. Closing and opening the app should bring the sound back.
