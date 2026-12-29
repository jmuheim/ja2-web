# Savegame export and import on the main menu

- **Status:** implemented; since 2026-12-29 an import asks before it replaces a savegame, and works without a restart (engine `963a8a7fec18`); the share sheet path on the iPad is not confirmed on the device yet
- **Date:** 2026-12-13 (committed 2026-12-14), changed 2026-12-29

## Context

The [backup to the Mac](2026-12-13-savegame-backup-to-mac.md) needs the Mac. For longer times without it, and as an emergency copy, savegames must get in and out of the app by hand. Until then a `?import` hack fetched four fixed files from this folder; it did not work in the home-screen app, which has no address bar.

## Decision

- On the **main menu only**, a bar "Savegames · Export · Import" appears at the bottom right. Only there, so an import cannot collide with the game saving.
- **Export** packs everything in the save folder, including I.M.P. profiles (`mercprofile.*`), into `ja2-savegames-YYYY-MM-DD-HHMM.zip`. On the iPad the share sheet opens (Files, AirDrop); on the desktop the file downloads.
- **Import** takes a ZIP (stored or deflate; folders are flattened, `__MACOSX` is skipped) or single files.
  - ~~A save that is the same or newer on the device is never overwritten, so an old backup cannot break anything.~~ Replaced on 2026-12-29, see below.
  - Other files are ignored.
  - A toast reports what was imported, skipped and ignored.
  - Imported saves also go to the Mac backup.
- `?import` was removed, and the four files it used were deleted from this folder.

## Changed on 2026-12-29: ask first, and no restart

On ja2.josh.ch the user imported savegames into an empty game and had to restart it, and asked whether an import overwrites savegames.

- **It did, without a word:** a newer file with the same name replaced the one here, and an older one was dropped. The quick save has the same name on every device, so this was easy to run into.
- **Now the page compares the content.** The same savegame is skipped. Where the content differs, a box lists the savegames with both dates and offers:
  - **Keep both:** the imported one becomes `<name>-from-import.sav`. The load screen shows it as "QuickSave (import)", like one [from another device](2026-12-29-savegames-on-several-devices.md).
  - **Replace:** the one here is lost. An older one gets the current time, or the backup on the Mac would bring the replaced one back.
  - **Leave out:** only the others are imported.
  - **Cancel:** nothing is imported.
- **No restart:** the engine looked for savegames only when the main menu came up, so "Continue" stayed grey after the first import. The menu now looks again as long as the button is grey (`MainMenuScreen.cc`).

Not chosen: always keeping both without asking. Whoever carries savegames back and forth would collect copies with every import.
