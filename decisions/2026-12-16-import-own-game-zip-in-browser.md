# Import the player's own game ZIP in the browser

- **Status:** planned, on hold until the [public fork](2026-12-14-public-fork-of-ja2-web.md) and until the big archives are [read on demand](2026-12-15-read-archives-on-demand.md)
- **Date:** 2026-12-16

## Context

Today the game data comes as a [prebuilt package](2026-12-13-game-data-as-hosted-package.md). Building it needs Python, ffmpeg and Emscripten's `file_packager.py`. That works on the user's Mac, but not for players without technical skills, and a public site must not host game data.

The original ja2-web has two other ways. Neither fits the iPad:

- `?src=local` picks the Data folder with `showDirectoryPicker`. Safari does not have it, and all files are copied into memory (MEMFS) at every start.
- `?src=cloud` uploads the data to the player's private locker on Virtastic's server. The data leaves the device.

## How F2 Touch does it

F2 Touch (play.f2touch.com, Fallout 2 CE for iPhone and iPad) lets the player choose a ZIP of their own installation. From its source, [imbaner/fallout2-ce-mobile](https://github.com/imbaner/fallout2-ce-mobile), folder `os/web/`, read on 2026-12-16 (not checked whether the deployed site matches `main`):

- **The ZIP never leaves the device.** A worker unpacks it with zip.js (Store and Deflate, ZIP64) and stores the files in IndexedDB, in 256 KiB blocks keyed by their SHA-256. The code has no upload. The only outside request is a GoatCounter counter for events like "archive chosen", which players can turn off.
- **Privacy page:** "The game, its files and your saves stay in this browser. They are never sent anywhere."
- **A ZIP only, no installer:** install the game on a computer, zip the game folder, send it to the device by AirDrop or iCloud Drive. The import looks for the folder that holds `master.dat` and `critter.dat` and skips `.exe`, `.dll`, `__MACOSX` and similar.
- **Storage:** it checks the free space with `navigator.storage.estimate()` first and calls `navigator.storage.persist()` when a ZIP is chosen.
- **Reading:** the engine reads the files on demand through custom MEMFS nodes and Asyncify. That needs its own engine build.
- **Instructions:** iPhone players add the page to the home screen first, because files chosen in a Safari tab do not carry over to the home-screen app. Removing the app deletes the game and the saves.

## Decision

Offer the same for ja2-web, without an engine build and without Python:

1. The player chooses a ZIP of their JA2 folder with `<input type="file">`, for example from the Files app. Zipping the whole game folder or only `Data` both work: like `findDataDir` in `index.html`, the import looks for the folder with the `.slf` archives.
2. A worker unpacks the ZIP and writes the files to OPFS through sync access handles, as `data-worker.js` already does for the speech archives. `Intro.slf` is left out (see [Drop the intro videos](2026-12-13-drop-intro-videos.md)). A marker written last says that the import is complete.
3. The edition and its language (`resversion`) come from the file sizes in `data-manifests.json`: GOG English, Steam German, French, Polish and Russian.
4. At start, the small files go into MEMFS. The big archives are read on demand from OPFS, as speech already is.
5. The audio stays as it is. No MP3 conversion.

Nothing goes to the server. It only hosts the engine and the web layer.

## Reasons

- **No technical skills needed:** players need no Python, ffmpeg or command line, only a ZIP, as with F2 Touch.
- **A public site needs no game data**, which makes the [public fork](2026-12-14-public-fork-of-ja2-web.md) possible as a hosted site.
- **No engine build:** reading from OPFS on demand already works in Safari on the iPad (see [Read archives on demand](2026-12-15-read-archives-on-demand.md)). F2 Touch needed Asyncify for the same thing.
- **MP3 had two purposes:** a smaller download and less memory. A local import has no download, and archives read on demand take no memory.

## Why no MP3 conversion

It would be possible in the browser: LAME as WebAssembly in a worker, a small decoder for IMA ADPCM, and the SLF reading and writing of `ja2_compress_audio.py` ported to JavaScript.

Audio in the original GOG archives, counted on 2026-12-16:

| Archives | WAV files | Size | Length | Format |
|---|---|---|---|---|
| `speech`, `npc_speech` | 8,568 | 390 MiB | 10.2 h | IMA ADPCM 4 bit, 22 kHz mono (one file 44 kHz) |
| `battlesnds`, `sounds`, `ambient` | 1,960 | 33 MiB | 0.5 h | mostly IMA ADPCM in `battlesnds`; PCM 8 and 16 bit, 11–44 kHz in `sounds` and `ambient` |
| `music` | 14 | 100 MiB | 0.3 h | PCM 16 bit, 22 kHz stereo |
| **Total** | **10,542** | **523 MiB** | **11.0 h** | |

Native LAME on the user's Mac with one core: speech at `-V 8` about 480× real time, music at `-V 2` about 200×. All the audio takes about 1.5 minutes. In Safari on the iPad Air 4, WebAssembly and the slower chip probably make it 3–5× slower, so about 5–8 minutes on top of the unpacking. This is an estimate, not measured on the iPad.

It would save about 320 MB of storage on the device (about 480 MB instead of 800 MB), but no memory. Against it:

- The import takes several minutes longer, and the device gets warm.
- iOS pauses the page when the player switches apps, so the conversion would have to resume where it stopped.
- The audio loses quality compared to the original.
- A second processing path to maintain next to the Python script.

## Open

- **Read the other archives on demand first.** With the original audio and only speech on demand, about 397 MiB stay in memory, more than the 307 MB of today's package in *lazy* mode. With speech, music, sound effects, maps, tilesets, animations and load screens on demand, about 38 MiB stay in memory.
- **ZIP reader:** the browser's `DecompressionStream("deflate-raw")` with an own reader for the central directory, or a library like zip.js.
- **Time to unpack** about 800 MB on the iPad: unknown.
- **Storage:** import in the home-screen app, because a Safari tab has its own storage. Check free space with `navigator.storage.estimate()` and ask for `navigator.storage.persist()`. The savegames stay in IDBFS, with the existing [export and import](2026-12-13-savegame-export-import.md).
- **MP3 as a later option**, for example a "Save storage" button, if storage gets tight (Wildfire, small devices) or reading the audio on demand fails. A test page `tests/mp3-encode.html`, like `tests/lazy-read.html`, would first measure the speed on the iPad.

## Alternatives

- **Keep only the prebuilt package:** stays for the user's own Mac. Not allowed for a public site.
- **Upload to a server, like the Cloud Locker:** needs accounts and storage, and the data leaves the device.
- **Pick the folder:** Safari has no `showDirectoryPicker`.
- **Accept the GOG installer directly:** would spare players the computer, but needs an Inno Setup extractor like innoextract in the browser. Not now.
- **Convert the audio to MP3 during the import:** see above.

## 2026-12-29: the long-term goal

The user named it as a long-term goal: a website like f2touch.com where players bring their own game file as a ZIP, perhaps also Wildfire and Unfinished Business. Reading the big archives on demand, one of the two things this waited for, has been done since 2026-12-20; the [public fork](2026-12-14-public-fork-of-ja2-web.md) is still open.

- **Wildfire** has decisions of its own (on hold): [through the Stracciatella mod](2026-12-14-wildfire-via-stracciatella-mod.md).
- **Unfinished Business** is not looked into: whether the engine can run its data at all has to be checked first.
