# Later: five improvements

- **Status:** idea, deferred
- **Date:** 2026-12-22

The user's list of things to do later (2026-12-22). None is started. Each one gets its own decision file when work on it begins.

## 1. The Back button must not leave the game

Browser history: on the iPad or the iPhone the Back gesture or button leaves the page, and the game with it. It should stay in the game.

- Possible shape: push one history entry at the start and push it again on every `popstate`, so Back always lands in the game. In a home-screen web app there is no Back button, but a swipe from the edge can still go back in history.
- Open: ask before leaving when the game has unsaved progress? Or never leave through Back at all?

## 2. Items on the battlefield: make them easy to find

Show items on the battlefield always, and mark them better than now. The mark should also be visible when the item is outside the visible part of the map.

- Possible shape: an arrow at the edge of the screen that points to the item, with the item's name next to it. Items inside the view get a mark and the name too.
- The engine already reports items in the game state (see [Live game data in the guide](2026-12-19-live-game-data-in-the-guide.md)), so the data may be there; whether it has positions is still to check.
- Open: all items or only valuable ones? Many arrows would clutter the screen; maybe the nearest few, or a switch.

## 3. Press and hold (right click) takes too long

Press and hold, which stands for the right click, should take about half as long as now. Example: switching the bottom panel between the group view (all mercs) and the single view (the selected merc).

- The battlefield's own long press is already 0.2 s (`LONG_MS` in `controls.js`), so the slow one is the engine's: a press on the panel that becomes a right click. Find where that delay is set (the engine's touch code or `controls.js`) and halve it.
- Open: halve it everywhere, or only on the panel? A shorter delay makes a normal tap more likely to turn into a right click by mistake.

## 4. Two-finger tap with several mercs selected: keep only the main one

When several mercs are selected, a two-finger tap should deselect all of them except the one that is currently the main active merc.

- Since 2026-12-29 a two-finger tap switches to the right click ([decision](2026-12-29-right-click-and-original-controls.md)), so this needs another gesture or a button.
- Before that a two-finger tap sent Escape (see [Two-finger tap closes the touch menu](2026-12-14-two-finger-tap-closes-touch-menu.md)), which changes to move mode. The new use would come on top: with a group selected, it also reduces the selection to the active merc.
- Open: what if the touch menu is open? The menu should probably close first, as now, and the selection stays.
- Needs an engine call or a key that makes the active merc the only selected one; to check in the engine source.

## 5. The MB counter on the loading screen counts wrong

While the page loads, the line under the progress bar shows numbers that cannot be right: first for a moment something like «2 / 2 MB», then something like «102 / 86 MB» (done is bigger than the total).

- Two places write this line in `index.html`: `setLoading()` (from the engine's own status text «Downloading data... (done/total)», in MB of that text's numbers) and `shown()` inside `readPackage()` (what is in memory so far, `layout.at(got)`, of `layout.size`, the package without the archives that are read on demand). They may overwrite each other, or the engine's status may count a different thing than the package download.
- `layout.at(got)` can never be bigger than `layout.size`, so the «102 / 86» probably comes from the other writer or from a mix of the two (one's done value with the other's total). Not found yet; to check by watching the line during a start with the log of both writers.
- The user saw it on a normal start of the page (device not named). Needs a reproduction (first start after clearing the cache, and a start with the data already cached) before a fix.
