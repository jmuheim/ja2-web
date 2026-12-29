# Savegames on several devices

- **Status:** implemented (`index.html`, `server.py`, engine patch 0026), checked with two headless browsers; `tests/test_server.py` extended but not run, iPad and iPhone test pending
- **Date:** 2026-12-29
- **Changes:** [Back up savegames to the Mac](2026-12-13-savegame-backup-to-mac.md)

## Context

The user asked what happens when several devices overwrite each other's savegames. With "the newest file wins":

- All devices shared one `QuickSave.sav`, `Auto01.sav` and `Auto02.sav`. After a start the iPad's quick save could be the iPhone's. The [restart with quick load](2026-12-29-clock-cursor-freeze.md) would load it at once.
- When two devices changed the same save, the Mac refused the older upload, and the next start replaced it on its own device with the newer one. That progress was lost everywhere.

## Decision

- **The quick save and the autosaves belong to the device.** On the Mac they are `QuickSave-from-iPad.sav`, `Auto01-from-iPad.sav` and so on.
- **The other devices' quick saves are in the load screen**, as "QuickSave (iPad)". So changing the device is: quick save on one, start the game on the other, load it from the list. Their autosaves are only backed up. The save screen does not offer them.
- **Any other save changed on two devices is kept twice.** Each device remembers the version it last shared with the Mac (`ja2_synced` in localStorage) and sends it along (`X-Base`). When another device has replaced that version, the server refuses, and the device renames its own to `<name>-from-<device>.sav`, takes in the other one, and says so.
- **The Mac names the devices** (`X-Device`, `.devices.json` in the backup folder): "iPad", a second one "iPad2". A browser whose storage was cleared counts as a new device.
- The old shared `QuickSave.sav` on the Mac stays; only a device without a quick save of its own takes it.

The first start after the update knows no shared version yet, so for that one start the newest file wins as before; the server's `history/` has the older ones.

`server.py` must be started again for this. With an old one the page gets no device name and shares everything as before.

## Alternatives

- **A folder per device:** nothing could overwrite anything, but a game could not be continued on another device without copying.
- **Ask which one to keep:** a dialog at the start, about files the player cannot compare there. Keeping both loses nothing.
