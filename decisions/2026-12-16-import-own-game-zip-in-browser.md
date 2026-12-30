# Import the player's own game ZIP in the browser

- **Status:** implemented on 2026-12-29, tests pass; online on the [public website](2026-12-29-public-website-on-uberspace.md); used on the iPad by the user (told on 2026-12-31), without measurements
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

The user named it as a long-term goal: a website like f2touch.com where players bring their own game file as a ZIP, perhaps also Wildfire and Unfinished Business. The two things this waited for are done: reading the big archives on demand since 2026-12-20, the [public fork](2026-12-14-public-fork-of-ja2-web.md) since 2026-12-29.

## 2026-12-29: implemented

Where the sections above differ from this one, this one is right. The engine is unchanged.

**What the player sees**

- Without a data package on the server, `index.html` asks for the ZIP, instead of going to `launcher.html`. It explains how to make one. In a Safari tab on the iPad or iPhone it asks to add the page to the home screen first, because that app has its own storage.
- The import shows its progress and can be cancelled. After it the game starts, and later starts need neither the ZIP nor a network.
- With a package on the server, that stays the default. **Game data** on the options screen changes to the own ZIP and back, for the next start (user, 2026-12-29). Both have the same savegames.
- "Choose another ZIP, or remove the game" on the options screen makes the next start ask.

**How it works**

- `play/import-worker.js` reads the ZIP's directory (with ZIP64), unpacks with the browser's `DecompressionStream` and checks every file's checksum. No library. The ZIP is read 1 MB at a time.
- One import is one folder `ja2-own/<time>/` in OPFS: the archives read on demand as files, everything else in one `small.bin`, and `manifest.json`, written last. A folder without it is an import that broke off; the next start removes it. An import from before stays until the new one is complete, so it also needs the space for both, or the old one removed first.
- `play/page/own-zip.js` has the screen, the messages and the choice; `play/page/data-package.js` decides what starts. The files are mounted at the same place as the package's, `/game/gamedata/data`.
- `ja2-lazy/`, the package's copy of its archives, is not touched.

**Which ZIPs**

- The whole game folder, only `Data`, or only what is in it. The folder is found by its archives, at any depth.
- All 21 archives that the five editions in `data-manifests.json` have in common must be there, without `intro.slf`.
- Wildfire and Unfinished Business are recognised by names (`WF6.exe`, `JA2UB.exe`, the folder's name), and any other game or big mod by `maps.slf`: it is 78.9 MB in all five editions, and only 70 to 90 MB are accepted. The names come from the original's launcher and from forum posts; no Wildfire or Unfinished Business installation was at hand.
- The language comes from `<language>.slf`. The French edition has none, so without such a file the edition with the most archives of the same size decides.
- Everything the ZIP's directory can tell is checked before anything is written. `tests/test_zip.mjs` has all messages.

**Memory and storage**

| | In memory | On demand |
|---|---|---|
| The user's package (German, MP3) | 91 MB | 433 MB |
| GOG English, the package's six archives on demand | 180 MB | 650 MB |
| GOG English, with `music`, `sounds` and `battlesnds` too (imports) | 40 MB | 790 MB |

- The longer list is only for imports, so the package behaves as before.
- The engine loads every sound whole into its own memory and keeps it, music too: with the original files up to about 104 MB instead of 18 MB. In the headless Chrome the engine used 29 MB of its 512 MB in the main menu and 49 MB on the battlefield, so this should fit without an engine change. To be checked on the iPad.
- Unpacking 524 MB took 4 s in the headless Chrome on the Mac. The iPad is not measured; a guess is one minute.
- Chrome tells pages a round number instead of the space that is really free. Running out in the middle is therefore handled as well: everything written is removed.

**No MP3 conversion, also not as a button** (discussed again with the user on 2026-12-29): it would only save about 320 MB of storage. A ZIP of an already converted `Data` folder can be imported too.

**Unfinished Business,** checked on 2026-12-29: not playable with this engine, and not a question of the data alone. [Stracciatella's issue](https://github.com/ja2-stracciatella/ja2-stracciatella/issues/254) is open since 2016.

- There: its tilesets, and a start sector that can be set. With those a developer got into the game with its data in 2020.
- Missing: its quests, dialogue and events, which are in the program code. Much of Arulco would have to be switched off: the queen, town loyalty, the strategic AI. Its source code is available, and [the differences are split into almost 200 patches](https://github.com/ja2-derek/ja2-ub-comparison), few of them in Stracciatella. It would be a big project of its own in the engine.

**Wildfire** has [a decision of its own](2026-12-14-wildfire-via-stracciatella-mod.md), on hold.

**Still open**

- On the iPad the import works (user, 2026-12-31). Not measured there: the time, and the memory with the original music.
- ~~For the public website: texts that speak of "the Mac", and the savegame backup, which only the own server has~~: done, see [The public website](2026-12-29-public-website-on-uberspace.md).
