# Flight recorder for the 15 s hangs

- **Status:** implemented; tested in desktop Chrome (a blocked main thread shows up), iPad test pending
- **Date:** 2026-12-20
- **Explained on 2026-12-29:** the hangs were locks that nobody took away, see [The clock cursor that stays](2026-12-29-clock-cursor-freeze.md)

## Context

In turn-based combat the game sometimes stops for about 15 s: the clock cursor shows, the map still scrolls, nothing else answers. The user suspected the AI deadlock break (`DEADLOCK_DELAY` 15 s) and sent the engine log three times ([Show the engine log](2026-12-14-engine-log-on-options-screen.md)). It held the 33 start-up lines and nothing else, also in desktop Chrome when playing normally.

The engine source says why: at the default level INFO the engine logs nothing during normal play, and the deadlock break would write two lines, `Breaking Deadlock` (INFO) and `Aborting AI deadlock for N` (ERROR, `AIMain.cc`). Neither is in the log, so the hang is probably not the AI deadlock break. The militia/mine cause of that break is fixed anyway by patch 0001.

Other things that wait about that long or can block the page:

- The page saves every 15 s (`__ja2Sync`: IndexedDB, and mirrors to a folder, the cloud and the Mac).
- A quote or a face waits for a sound that never ends when the audio is stopped (patch 0011: 10 s and 30 s).
- The engine itself: it runs on the main thread, driven by the page's pump (`_ja2_pump_frame` from `startPump`).

## Decision

A flight recorder in `index.html` (`flight`) keeps the last 2500 events with the time of day. They are shown after the engine log in the log view (options screen → Log, Copy puts both on the clipboard), and saved to localStorage every 5 s and when the page is hidden, so the run before a reload or a killed app can be read too ("Recorder, the run before").

| Event | What it says |
|---|---|
| `state` | a change in the game state the engine reports (screen, sector, battle, our turn, enemies, UI mode, touch menu, selected merc) |
| `tick` | every 5 s: frames per second, slowest frame, ours/ENEMY turn, UI mode, game minute, audio state, seconds since the last tap, work in progress |
| `stall` | the main thread did not run for more than 1 s, with the work in progress (sync, mirrors) |
| `nopump` / `pump` | no engine frame for 1.5 s while the page is visible; frames again |
| `slow` | an engine frame took more than 150 ms; the save sync or a mirror took more than 300 ms |
| `audio` | the audio context changed state (running, suspended, interrupted) |
| `tap` | touch or mouse down with the position (the mouse event a touch makes is left out) |
| `page` | page hidden, shown, left |
| `error`, `stderr` | script errors and the engine's stderr |

How to read a hang: a `stall` means the page blocked (save, mirror, an engine frame that took long). Ticks with fps near 60 and an unchanged state mean the engine runs but waits for something, and then `audio` and the state at that moment say for what. Ticks with fps 0 or a `nopump` mean the engine's frames stopped.

## Alternatives

- **More engine logging** (log the AI turn, the dialogue queue): needs an engine build and tests; kept for when the recording does not explain the hang. WebState.cc could report the AI soldier that is acting, the dialogue queue and the busy cursor.
- **Chrome's performance profile / Web Inspector from the Mac:** needs the Mac connected while playing; the recorder works on the iPad alone.

## First recording (iPad, 2026-12-20, 23:18-23:33)

About 15 minutes of play, 700 events kept (the limit then; it is 2500 now, and ticks and taps are shorter, because the log pasted into the chat was cut at 50,000 characters).

- No `stall`, no `nopump`: the page and the engine ran at 60 fps all the time, the audio context was `running`. No sync or mirror blocked the page: `mirror-mac` took up to 4.2 s, but in the background (fps stayed at 60).
- Every enemy phase (`ourTurn=false`, `uiMode=14`, LOCKUI) lasted 2.5 to 10 s. The longest, 10.1 s, began at 23:27:57 without a tap on end turn: a battle started and the enemy moved first. None reached 15 s, so the 15 s break of the AI deadlock (`DEADLOCK_DELAY`) did not fire, which agrees with the engine log (no `Breaking Deadlock`).
- So the waits seen are a game state that waits while the engine runs: enemy moves and animations, or something the engine waits for. The recording cannot tell which. That needs the engine to report who acts (next step in the section above).
- UI modes: 2 move, 3 action, 4 menu, 5 confirm move, 14 LOCKUI (the clock cursor), 16 LOCKOURTURN.

## Second look (same evening)

The user placed the hang at about 23:33 and said the clock went away by itself after about 10 s, and that tapping during it (several times) changed nothing. The recording of that stretch has no touch at all: ticks show `ours`, `ui=2` (not locked), 60 fps and `idle` growing for 13 s (23:32:49 to 23:33:02) and for 31 s (23:33:18 to 23:33:49). Either the touches did not reach the page, or the time is not the one meant. The first version of the recorder could not tell: `controls.js` swallows touches in some states (a gesture not finished, the map still scrolling) and the recorder only saw what got through.

Added, so the next hang answers it:

- `tap` and the new `up` (touch end or cancel, with the number of fingers still down) record only real touches (`isTrusted`), at the page's window in the capture phase, before `controls.js`. A finger that never lifts shows as `up fingers left=1` missing.
- `ctl` events: `controls.js` notes through `window.__ja2Flight` when it ignores a touch (`touch ignored: gesture hold not finished`, `touch ignored: map still scrolling`).

Engine findings from the source that bear on the clock cursor:

- With a move command in our turn, `SetUIBusy` locks the UI (`LOCKOURTURN_UI_MODE`, 16, clock cursor) until the soldier's action ends, with a safety release after 25 s (`Handle_UI.cc`). The AI's own break is 15 s.
- After the lock ends, `UIHandleLAEndLockOurTurn` sets the cursor again only `if (!gfIsUsingTouch ...)`. Whether a clock can stay on the screen under touch after the lock is not tested.
- The engine's autosave runs when our turn ends, before `EndTurn` (`Handle_UI.cc`), not at its start.

Open: the engine does not report the lock flags, the cursor, the soldier the AI acts for or the dialogue queue. If the recording above shows touches that arrive and a clock that stays, that report is the next step (engine patch, build, tests).

## If the hang happens again (for the next session)

The user pastes the log (options screen → Log → Refresh → Copy) and says the clock time of the hang. Read the recorder part around that time:

1. `stall` or `nopump` in the window: the page or the engine blocked. Look at the work in progress (sync, mirror) and `slow` lines. Cause is on the page side.
2. Ticks with about 60 fps, `ours`, `ui=2`, and `tap` / `up` lines present but nothing happens: touches arrive and the engine ignores them. Next step is the engine report (lock flags, cursor, acting AI soldier, dialogue queue in `WebState.cc`), which needs an engine build and tests. Ask the user for a "ja" first.
3. `ctl` lines (`touch ignored: ...`) in the window: `controls.js` swallowed the touches. Fix the state machine there (a gesture that never ends, a scroll that never stops).
4. `tap` shows touches, but no `up` follows: a finger is counted as still down. Look at the `touchend` / `touchcancel` handling in `controls.js`.
5. No `tap` at all while the user says they tapped: the touches do not reach the page (iPadOS gesture, overlay, Safari). Ask for the iPad's state at that moment (Stage Manager, a system overlay, Split View).
6. `ui=16` for 10 s or more after a move command: the lock of `SetUIBusy` (safety release at 25 s). Check whether the soldier's action ended.
7. The cursor stays a clock after the lock ended and `ui=2`: the touch branch of `UIHandleLAEndLockOurTurn` does not reset it; reset it in an engine patch.

The user's account of the first hang (23:33, 10 s clock in our own turn, taps useless, ended by itself) does not match the first recording (no touches, `ui=2`). Ask for the clock time again and compare. Ask whether the log really covers that run: the log view shows "Recorder, the run before" for the run before a reload.

State on 2026-12-21: recorder and `ctl` notes are committed, the iPad test is pending, no engine patch built, no regression tests run (the change would need the engine-frames, log-view and touch/controls tests).
