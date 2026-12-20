# Show the engine log from the options screen

- **Status:** implemented; the log works on the iPad (2026-12-15), the Copy button is tested in desktop Chrome only
- **Date:** 2026-12-14

## Context

In turn-based combat the game sometimes stops for many seconds: the cursor shows the clock, the map still scrolls, nothing else responds. It always happened now and then and seems to happen more often now (about every fifth round).

The likely cause is the engine's AI deadlock break. When an AI soldier (enemy, militia, civilian, creature) loops without finishing its action, the engine waits `DEADLOCK_DELAY` (15 s) and then ends that soldier's turn. The engine is Stracciatella v0.22.1, which logs `Aborting AI deadlock for N. Please sent LOG file and SAVE.` when this happens. N is the soldier ID; by the default team ranges, 0–19 are our mercs, 20–51 enemies, 52–83 creatures, 84–115 militia, 116–147 civilians.

Known triggers:

- **Militia that spot a buried mine** ([ja2-stracciatella#2544](https://github.com/ja2-stracciatella/ja2-stracciatella/issues/2544)): the mine is marked with the enemy flag, militia only check the player flag, so they plan the same path, spot the mine and stop again every frame until the break. The log shows many `Setting blacklist for N to …` lines before the abort. A bug from the original game, fixed on master in [PR #2546](https://github.com/ja2-stracciatella/ja2-stracciatella/pull/2546) for v0.23 (not released yet). Our v0.22.1 has it.
- **Civilians flopping between two objects** (reported on the GOG forum for the original game). Sometimes never resolves.
- Enemies stuck after going prone ([#466](https://github.com/ja2-stracciatella/ja2-stracciatella/issues/466)) was fixed in v0.16 and does not apply.

To tell which case it is, the log is needed. `settings.html` (the launcher's Logs tab) shows it, but it is not linked from the app, and the home-screen app has its own storage: the page opened in Safari never sees the app's `ja2.log`.

## Decision

- A **Log** button in the scale panel on the options screen, after a separator: "Scale 1× … | Log". It sits in the same line so the panel does not grow over the options. The options screen opens from the main menu (Preferences) and during a game, so the log can be read in the middle of a game without leaving it.
- It opens `settings.html` in a full-screen frame over the game, on its Logs tab, scrolled to the newest lines, with a Copy and a Close button. The frame is same-origin, so it reads the app's own IndexedDB.
- Before the frame loads, `FS.syncfs(false)` pushes the in-memory `ja2.log` to IndexedDB, so the log is current, not up to 15 s old.
- Only the Logs tab is shown (styles injected into the frame): Play and the map editor would start a second engine inside the frame, and the running game's IndexedDB sync writes its own `ja2.json` over settings changed there.
- `settings.html` itself is unchanged.
- **Copy** (added 2026-12-15, asked for by the user after the first test on the iPad) puts the whole log on the clipboard as plain text, for a bug report or a chat. The button shows "Copied" for 1.5 s. The Clipboard API needs a secure context (https through Tailscale, or localhost). Over plain http, e.g. on the LAN, it falls back to a hidden read-only textarea and `execCommand('copy')`.
- The log covers the current run only: the engine starts a new `ja2.log` at every start. To read it after a hang, open the options screen and tap Log; do not close the app first.

## Change on 2026-12-20: read `ja2.log` from the engine's memory

On the iPad, after a 15 s hang in the middle of a game, the log in the frame held only the start-up lines (time stamps one second after the start, no savegame, no combat), twice in a row from the same run. Either the log was not synced to IndexedDB or the engine had not written more. To tell which, and to have the log current in any case, the Log button now reads `/userdata/.ja2/ja2.log` with `FS.readFile` and shows it in a plain `<pre>` over the game. No IndexedDB sync, no `settings.html` frame. The header shows lines, characters and the time of reading, so a log that really stops at the start is visible as such. **Refresh** reads it again, **Copy** is unchanged, and the log still covers the current run only.

If the in-memory file shows the hang's lines, the sync was the fault. If it too ends after the start, the engine's logger does not write them and the cause lies in the engine, not in the page.

The bullets above on the frame, `FS.syncfs` and the Logs-tab styles describe the first version and no longer apply.

## Alternatives

- **Read `ja2.log` straight from the in-memory filesystem into an own view:** always current without a sync and independent of `settings.html`'s markup. The user asked for the settings page in a frame; this remains an option if the frame proves awkward on the iPad.
- **A Log button on the main menu as well** (in the savegame bar): built first, then dropped. The options screen is reachable from the main menu, so a second place adds nothing.
- **Web Inspector from the Mac:** works, but needs the Mac and a cable or network connection while playing.
- **Fix the deadlock:** needs an engine build with the patch from PR #2546, see [No engine changes yet](2026-12-13-no-engine-changes-yet.md).
