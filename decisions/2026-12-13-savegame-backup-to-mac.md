# Back up savegames to the Mac

- **Status:** implemented; since 2026-12-29 "the newest file wins" no longer holds between devices, see [Savegames on several devices](2026-12-29-savegames-on-several-devices.md)
- **Date:** 2026-12-13

## Context

Savegames live only in IndexedDB (`/userdata/.ja2/SavedGames`). Safari or iPadOS may clear that, and the home-screen app has its own storage. Without saves from the Mac the user could not test on the iPad.

## Decision

- `server.py` has endpoints under `/ja2-saves/` to list, fetch and store savegames. They are stored in `ja2-saves-backup/` on the Mac (ignored by git).
- An overwritten save moves to `ja2-saves-backup/history/`; the last 20 versions per name are kept.
- `index.html` pulls saves that are newer on the Mac or missing locally at start. It pushes changed saves every 15 s, after saving and when the page is left (`__ja2Sync`).
- **The newest file wins.** An older upload is rejected (409), so an old state never overwrites a newer one.
- **Deletes are never propagated.** A backup should never remove anything; the folder can be cleaned up by hand.
- Invalid names such as `../server.py` are rejected.
- Without a connection the saves stay on the device and are uploaded on the next contact.
- Brave on the Mac (localhost) uses the same backup, so saves move between Mac and iPad.

## Alternatives

- **The cloud-locker sync already in `index.html`:** rejected. There the server always wins, so saves made offline would be overwritten by older ones from the Mac, and deletes propagate.
