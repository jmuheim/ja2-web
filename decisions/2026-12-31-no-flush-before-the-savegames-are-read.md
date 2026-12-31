# Nothing is written to the savegame database before it has been read

- **Status:** implemented, tests pass, iPad and iPhone test pending
- **Date:** 2026-12-31
- **Asked for by:** the user, after the review of 2026-12-31 had found it

## Context

The savegames live in `/userdata` in memory, and Emscripten's IDBFS copies that folder to IndexedDB: every 15 s, when the page is hidden or left, and after every save (`__ja2Sync` in `play/page/engine.js`). A flush makes the storage equal to the memory. A file that is not in memory is deleted there, and one with another date is overwritten.

The page flushed from its first second on, whether the start had read the storage or not. Three ways to lose savegames came from that. The tests show them with the code of before; no player has reported one.

- **The page is left while the savegames are being read:** all of them are deleted.
- **The storage fails while it is read.** iPadOS has given such errors when writing ([the database that has to be reopened](2026-12-20-reopen-savegame-database.md)). One was enough: the game started without any savegame, and its next flush would have made the storage just as empty.
- **A second window:** on the public site the game can only be open once, and the second window says "The game is open in another window". But it had read the savegames by then, and every 15 s it wrote its old copy over what the first window had saved since. When the first window was closed, the old copy stayed.

The public site has no copy of the savegames anywhere else. With the Mac's server the backup there has them.

## Decision

- **No flush before the game runs** (`syncSaves` asks `__ja2Booted`). The game only runs once the storage has been read, and there is nothing to save before that. A second window that finds the game open never gets there, so it never writes.
- **A failed read is tried once more,** half a second later with a new connection.
- **If that fails too, the player decides** on the loading screen: "Your savegames could not be read. They are still there: try again." "Try again" loads the page again. "Play without them" starts the game, and nothing is written to the browser's storage in that session. A red bar says so in the game and names the way to keep a new savegame, Export on the main menu. A tap hides it for good.
- **The question stays until it is answered.** The start-up watch would load the page again after 30 s without progress, and the progress of the game data would write over the text; neither does while the loading screen shows a message (class `err`, `page/boot.js`).
- The copies to a folder, to the cloud and to the Mac work as before, also in a session without the browser's storage.

Also corrected: `settings.html`, opened in a browser in which the game has never run, made the database without the index IDBFS needs. The game could then neither read nor write it, for good. Only the Mac's server has that page.

## Alternatives

- **Start without the savegames and only show a bar:** the player could play for hours before finding out that nothing is kept.
- **Read the storage again later in the session and merge:** a restore makes the memory equal to the storage in the same way, so it would delete what was saved in the session.
- **A lock, so that only one window ever writes** (Web Locks): needed for two windows that both run, which only the Mac's server allows. Left as a [known bug](2026-12-31-known-bugs.md).

## Tests

`tests/test_saves.mjs`, in the headless Chrome without a backup on the server: a storage that answers late, one that fails once, one that fails for good, both answers to the question, and the settings page. The second window is in `tests/test_zip.mjs`, against `server.py` and against the public site behind Apache.

## Next

On the iPad and the iPhone nothing should be different. The question can only be seen there when the storage really fails.
