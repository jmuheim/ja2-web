# Flight recorder for the 15 s hangs

- **Status:** implemented; tested in desktop Chrome (a blocked main thread shows up), iPad test pending
- **Date:** 2026-12-20

## Context

In turn-based combat the game sometimes stops for about 15 s: the clock cursor shows, the map still scrolls, nothing else answers. The user suspected the AI deadlock break (`DEADLOCK_DELAY` 15 s) and sent the engine log three times ([Show the engine log](2026-12-14-engine-log-on-options-screen.md)). It held the 33 start-up lines and nothing else, also in desktop Chrome when playing normally.

The engine source says why: at the default level INFO the engine logs nothing during normal play, and the deadlock break would write two lines, `Breaking Deadlock` (INFO) and `Aborting AI deadlock for N` (ERROR, `AIMain.cc`). Neither is in the log, so the hang is probably not the AI deadlock break. The militia/mine cause of that break is fixed anyway by patch 0001.

Other things that wait about that long or can block the page:

- The page saves every 15 s (`__ja2Sync`: IndexedDB, and mirrors to a folder, the cloud and the Mac).
- A quote or a face waits for a sound that never ends when the audio is stopped (patch 0011: 10 s and 30 s).
- The engine itself: it runs on the main thread, driven by the page's pump (`_ja2_pump_frame` from `startPump`).

## Decision

A flight recorder in `index.html` (`flight`) keeps the last 700 events with the time of day. They are shown after the engine log in the log view (options screen → Log, Copy puts both on the clipboard), and saved to localStorage every 5 s and when the page is hidden, so the run before a reload or a killed app can be read too ("Recorder, the run before").

| Event | What it says |
|---|---|
| `state` | a change in the game state the engine reports (screen, sector, battle, our turn, enemies, UI mode, touch menu, selected merc) |
| `tick` | every 5 s: frames per second, slowest frame, state, game minute, audio state, time since the last tap, work in progress |
| `stall` | the main thread did not run for more than 1 s, with the work in progress (sync, mirrors) |
| `nopump` / `pump` | no engine frame for 1.5 s while the page is visible; frames again |
| `slow` | an engine frame took more than 150 ms; the save sync or a mirror took more than 300 ms |
| `audio` | the audio context changed state (running, suspended, interrupted) |
| `tap` | touch or mouse down with the position |
| `page` | page hidden, shown, left |
| `error`, `stderr` | script errors and the engine's stderr |

How to read a hang: a `stall` means the page blocked (save, mirror, an engine frame that took long). Ticks with fps near 60 and an unchanged state mean the engine runs but waits for something, and then `audio` and the state at that moment say for what. Ticks with fps 0 or a `nopump` mean the engine's frames stopped.

## Alternatives

- **More engine logging** (log the AI turn, the dialogue queue): needs an engine build and tests; kept for when the recording does not explain the hang. WebState.cc could report the AI soldier that is acting, the dialogue queue and the busy cursor.
- **Chrome's performance profile / Web Inspector from the Mac:** needs the Mac connected while playing; the recorder works on the iPad alone.
