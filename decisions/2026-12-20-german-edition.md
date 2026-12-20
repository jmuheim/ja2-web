# Play the German edition: GOG data with the Compiware German patch

- **Status:** implemented, works in desktop Chrome; iPad test pending
- **Date:** 2026-12-20

## Context

The user wants to play in German. Their GOG product [Jagged Alliance 2](https://www.gog.com/en/game/jagged_alliance_2) is English only (text and audio, store page read on 2026-12-20). German is in [Jagged Alliance 2 Classic](https://www.gog.com/game/jagged_alliance_2_classic), a separate DLC for the free Wildfire: the original 1999 release, with no version number on the store page. Steam's German Classic is release 1.02 (`data-manifests.json`).

The German fan forum Compiware offers a [German patch](https://www.compiware-forum.de/downloads/file/461-jagged-alliance-2-german-patch/) (`JA2_DE.exe`, version 1.0.0.0 of 25 September 2025, 497 MB) for the GOG version. According to its author it gives German text and speech, and a community version "1.12.1" built from the source code. That version fixes German strings that are misplaced or too long and undoes the brothel censorship of German 1.12. In the [support thread](https://www.compiware-forum.de/forum/thread/44058-jagged-alliance-2-german-patch/) one user reports that it runs with Stracciatella.

## Decision

Use the Compiware patch on top of the English GOG data, and buy nothing.

- The patch is an Inno Setup 5.5 installer. `innoextract` (Homebrew) unpacks it on the Mac without running it: `innoextract -d de-patch/out -I app/Data de-patch/JA2_DE.exe`. `de-patch/` is ignored by git.
- It brings `GERMAN.SLF`, German `SPEECH.SLF`, `NPC_SPEECH.SLF`, `BATTLESNDS.SLF`, `BINARYDATA.SLF`, `MERCEDT.SLF`, `NPCDATA.SLF`, `Intro.slf`, and 386 loose files. The loose files replace every loose file of the English GOG data. The other 15 archives (maps, tilesets, graphics, music, sounds …) stay the English GOG ones.
- **The German Data folder:** the 15 archives the patch leaves alone plus all patch files, except `Intro.slf` ([Drop the intro videos](2026-12-13-drop-intro-videos.md)) and `Temp/` (installer leftovers). On 2026-12-20 the 15 archives came out of the English package, because 14 of them are byte-identical to GOG there and `Music.slf` is already MP3. Starting again from the original GOG Data folder gives the same result: copy it, copy the patch's `app/Data` over it, remove `Intro.slf` and `Temp/`.
- Then as before: `ja2_compress_audio.py` (speech, NPC speech and battle sounds to MP3; 480 → 215 MB), then `file_packager.py` into `ja2-gamedata.*`. The German package is 499 MB, the English one 485 MB. The English package is kept as `ja2-gamedata.{data,js}.en.big`; to switch back, rename it.
- **The package decides the language:** a localized edition brings its own `<language>.slf`. `index.html` (`packageResversion`) looks for `dutch`, `french`, `german`, `italian`, `polish` or `russian.slf` in the package's file list and starts the engine with that `resversion`, else ENGLISH. With the bundled package this overrides a `resversion` in `ja2.json`, so a value left by `settings.html` or an earlier package does not apply. `?src=local` and `?src=cloud` keep the launcher's value.

## Reasons

- **The patch is the newer data:** Classic is 1.02 and lacks the data fixes of the later patches. The Stracciatella FAQ recommends the latest official patch for these.
- **The engine does not censor:** in the Stracciatella sources read on 2026-12-20 (`GameRes.cc`, `JA2_Splash.cc`, `NPC.cc`, `Quests.cc`, `Interface_Dialogue.cc`, `Dialogue_Control.cc`, `Civ_Quotes.cc`, `Intro.cc`), GERMAN only picks the localized images and the splash screen. The brothel logic has no version check. Not the whole repository was searched.
- **The language goes with the package,** so every device gets the right one without settings. Each home-screen app has its own storage, so settings per device would be a chore.

## Consequences

- Menus, the strategic screen and the load screen are in German (screenshots `screenshots/german-main-menu.jpg`, `screenshots/german-strategic-map-english-save.jpg`).
- English savegames load. Messages already in the save's log stay English.
- The guide and the walkthrough stay English. God mode shows the names the engine reports, now in German.
- Not checked yet: whether the brothel works, whether the longer German texts fit the touch menu, and memory on the iPad with the slightly bigger package.
