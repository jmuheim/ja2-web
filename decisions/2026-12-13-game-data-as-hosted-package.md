# Serve the game data as a prebuilt package

- **Status:** implemented
- **Date:** 2026-12-13

## Context

ja2-web can read the game data from a picked folder (`?src=local`, desktop browsers only), from a "cloud locker" (`?src=cloud`), or from a bundled package: `ja2-gamedata.js` and `ja2-gamedata.data` next to `index.html`. With a bundled package the launcher shows "Play now – hosted here".

## Decision

Use a bundled package, built with Emscripten's `file_packager.py` directly in this folder. The repo clone with `wasm-build/bundle-data.sh` was deleted, and the script only wraps this call:

```sh
python3 /opt/homebrew/opt/emscripten/libexec/tools/file_packager.py ja2-gamedata.data \
  --preload <prepared Data folder>@/game/gamedata/data \
  --js-output=ja2-gamedata.js
```

- 178 files under `/game/gamedata/data`, English GOG data (v1.12), `resversion` ENGLISH. **Update 2026-12-20:** the package is now the German edition (406 files, `resversion` GERMAN taken from the package), see [Play the German edition](2026-12-20-german-edition.md). The English package is kept as `ja2-gamedata.*.en.big`.
- The prepared Data folder has compressed audio and no videos (see [Encode all audio as MP3](2026-12-14-audio-as-mp3.md) and [Drop the intro videos](2026-12-13-drop-intro-videos.md)). On the user's Mac it is `~/ja2-small3/Data` (MP3); `~/ja2-small2/Data` holds the older Vorbis version.
- The original 860 MB package is kept as `ja2-gamedata.*.big` as a fallback. Both are ignored by git.

## Alternatives

- **One-time upload into the browser, like F2 Touch** (Fallout 2 web port: the user zips the game folder once, the app stores it): not done. The user only wants to change the controls, and the service worker already keeps the package, so it is not downloaded again (see [Offline play via a service worker](2026-12-13-offline-via-service-worker.md)). The waiting time during development came from page reloads, which [controls.js live reload](2026-12-13-controls-js-live-reload.md) solved. It stays a candidate if the page is ever hosted for others without game data; then store the data per file in IndexedDB or OPFS, not as one big blob. **Update 2026-12-16:** planned for the public fork, see [Import the player's own game ZIP in the browser](2026-12-16-import-own-game-zip-in-browser.md). The package stays for the user's own Mac.

## Consequence

At every start the whole package is copied into the engine's in-memory file system (MEMFS). See [iPad memory limit](2026-12-13-ipad-memory-limit.md).
