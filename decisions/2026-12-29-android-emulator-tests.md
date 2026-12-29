# Test on an Android emulator too, once a feature is accepted

- **Status:** done three times, for [the dock on the right](2026-12-29-dock-right-messages-lifted.md), for the dock at the top, the truck, the right click and the rubber band, and for the tips and items on the battlefield, taps on the figure, bandaging, the muted notice and the controls without gaps, at phone and tablet size; a real Android device has not been tried
- **Date:** 2026-12-29

## Decision

Asked for by the user on 2026-12-29: test on an Android emulator as well, but sparingly, only features that work in the desktop's headless Chrome and that the user has accepted.

## How

- **The user starts the emulator.** In Claude's sandbox it stops at once with exit code 132 (SIGILL), with every graphics mode; the cause is not known. Outside the sandbox it runs.
- **A device of its own**, in a temporary folder with its own `HOME`, `ANDROID_AVD_HOME` and `ANDROID_ADB_SERVER_PORT=5038`, so `~/.android` and a running adb are left alone. System image: `android-35/google_apis_playstore/arm64-v8a`, Chrome 124.
- **The server:** `tests/serve.sh` on this Mac, `adb reverse tcp:8798 tcp:8798` on the device. `http://localhost:8798` counts as a secure origin there, which the engine's threads need.
- **Chrome without its welcome page** (no account, no terms accepted for the user, no usage data): `adb shell am set-debug-app --persistent com.android.chrome` and `--disable-fre --disable-metrics-reporting` in `/data/local/tmp/chrome-command-line`.
- **The driver:** `adb forward tcp:9333 localabstract:chrome_devtools_remote`; Puppeteer connects there and `tests/drive.mjs` works on that page. Taps and drags go through `adb shell input`, so they come from the device's touch screen. Pictures: `adb exec-out screencap -p`.
- **Full screen:** a new page ends it. So a small page goes full screen first and holds the game in a frame, as large as the installed app would be.
- **Slow frames:** the emulator runs 2 to 30 frames a second, changing from run to run. Test scripts wait for the engine's frames (`__ja2Frame`), not for times.
- **No swipe from the screen's upper edge:** it pulls down Android's quick settings, which then take every touch (`adb shell cmd statusbar collapse` closes them).
- **Tablet:** the same device with `wm size 1600x2560` and `wm density 320`. `wm user-rotation lock 1` for landscape, after Chrome is up.

## Found

- **Chrome shows no WebGL on this emulator**, not even a canvas in one colour without the game: the drawing is right (`readPixels`), the screen stays black. Seven Chrome flags did not help. The test copies the engine's frames to a 2D canvas over the game's. So whether the game's own picture shows on a real Android device is not proven.
- **The guide's book lay on the panel** on long, low phones (915x412): the panel fills the column there up to the top. Now the book is left of the column in that case (class `full`, `page/side-panel.js`).
- **The arrow lay on the panel** where the strip is as wide as the window (an iPad on end at scale 1.5). Now it is at the left end of the button bar.
- **"Item marks" could lie on the book's badges** beside the side panel. Now the button is over the battlefield, left of the column.
- **Gestures went wrong in slow frames** (second round): a right click opened the menu, a rubber band became a long press, a long press a tap. Smooth Chrome on the Mac never showed it. Fixed: [Touches wait for the engine's frames](2026-12-29-touches-wait-for-engine-frames.md).
- **The second of two quick taps on two mercs was lost** (third round), also in Chrome on the Mac: the test suite always waited 0.9 s between two taps. Fixed by engine patch 0039 and in `controls.js`, see [Mercs that say nothing when tapped](2026-12-29-silent-mercs.md).
- **The movement menu stayed after a quick load** (third round), also on the Mac, and took the next taps. Fixed by engine patch 0040.
- **At one frame a second a long press became a tap** (third round, once): the engine forgets the page's long press after 1 s. Left as it is, because at two frames a second it worked, and nobody plays at that speed.

In the second round everything else passed: at both sizes no overlaps and all three mercs in the truck; at tablet size, where the panel can go to the top, the panel flush with the upper edge and below the turn bar in combat, the book beside it, and "Item marks".

All other checks of the first round passed at both sizes: the start (9 s), loading a save, one merc and several, the avatars, the arrow, Solo, Next, messages, the zoom slider, the map, Esc.

In the third round, with engine `7e8f2dd4684a`, everything else passed at both sizes: the portraits and the slider without gaps, the lead by a tap on a portrait, Solo, the muted notice, the team panel, taps on chest and head, bandaging by a long press, a tip's button that shows the person, and the list of items that goes to where one lies. The strategic map after loading took the page's Esc button.
