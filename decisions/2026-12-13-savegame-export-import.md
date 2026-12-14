# Savegame export and import on the main menu

- **Status:** implemented; the share sheet path on the iPad is not confirmed on the device yet
- **Date:** 2026-12-13 (committed 2026-12-14)

## Context

The [backup to the Mac](2026-12-13-savegame-backup-to-mac.md) needs the Mac. For longer times without it, and as an emergency copy, savegames must get in and out of the app by hand. Until then a `?import` hack fetched four fixed files from this folder; it did not work in the home-screen app, which has no address bar.

## Decision

- On the **main menu only**, a bar "Savegames · Export · Import" appears at the bottom right. Only there, so an import cannot collide with the game saving.
- **Export** packs everything in the save folder, including I.M.P. profiles (`mercprofile.*`), into `ja2-savegames-YYYY-MM-DD-HHMM.zip`. On the iPad the share sheet opens (Files, AirDrop); on the desktop the file downloads.
- **Import** takes a ZIP (stored or deflate; folders are flattened, `__MACOSX` is skipped) or single files.
  - A save that is the same or newer on the device is never overwritten, so an old backup cannot break anything.
  - Other files are ignored.
  - A toast reports what was imported, skipped and ignored.
  - Imported saves also go to the Mac backup.
- `?import` was removed, and the four files it used were deleted from this folder.
