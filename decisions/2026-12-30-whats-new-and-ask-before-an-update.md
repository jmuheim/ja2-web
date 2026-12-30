# What's new, and a question before an update

- **Status:** implemented, tests pass, iPad and iPhone test pending
- **Date:** 2026-12-30

## Context

Every start took the newest version from the server without a word ([the page's files as one set](2026-12-29-page-files-as-one-set.md)). The user wants to see what a new release brings, new features and fixes, and to be asked whether to update at all.

## Decision

- **Releases have numbers:** 1, 2, 3 and so on, listed in [play/releases.json](../play/releases.json), the newest first, each with its date, what is new and what is fixed. The texts are for players: what they notice, in short sentences. [CHANGES.md](../CHANGES.md) stays the full list by topic. Versions 1 to 3 are the uploads to ja2.josh.ch before this one.
- **The question comes on the loading screen**, before the engine or the game data is loaded. It lists every release the player does not have yet, not only the last one. "Update" loads the page again, "Not now" plays the version that is there.
- **"Not now" is remembered** for that release, so it is asked once and not at every start. The button "What's new" on the options screen is then called "Update", and an update from there takes effect at the next start: loading the page again in the middle of a game would lose it. The next release asks again.
- **"What's new"** on the options screen lists all releases at any time. The version line and the log say which version runs.
- **Only a new number asks.** A change without one starts by itself, as before. So work on the Mac's server asks nothing until a release is written down.
- **Every upload to ja2.josh.ch is a release.** `deploy.sh` stops when files have changed but the newest number is online already. The same files may go up again.
- **Not asked:** when the version of before could not start by itself (its engine is not on the device), when the new engine is missing and there is no network, after "Restart" (it loads the quick save without a tap), and with `?autoplay` (tests) or `?dev`.

## How it works

`sw.js` already keeps the running version until a new one is complete. Now it also compares the two lists of releases. When the new one has a release that the running one does not know, the running one starts, and its page gets the news in `__ja2Update`. On a yes the page sends `ja2-update`, `sw.js` notes the number as `wanted` beside the sets, and the next start takes the new version. The yes also holds when the new engine does not arrive at the first try.

- **`guide.json` is now in the set** too, about 190 KB. Until now it came from the server on its own. A player who stays with an old version would otherwise get new tips for an old guide.
- **`sw.js` itself is always the server's**: the browser updates it on its own. So it has to work with pages that are several releases old. `__ja2Update`, `ja2-update`, the form of `releases.json` and the names of the caches must not change without a thought for them.
- **The update to version 4 is not asked for:** the worker of before does not know the question. The first question comes with version 5.

## Alternatives

- **The release list from `CHANGES.md` or the commits:** written for developers, by topic and not by release.
- **Asking at every start:** one more tap each time for somebody who does not want the update.
- **A yes in the middle of the game that loads the page at once:** loses what is not saved.
- **Dates or 1.2.3 as version:** two uploads on one day are common here, and the difference between 1.2 and 1.2.1 says nothing to a player.

## Not covered

- Going back to an older version.
- The game data package on the Mac's server: a new one is still loaded without a question.
- A browser without a service worker (a private tab) always has the newest version.

## Checks (2026-12-30)

- `tests/test_sw.mjs`: eight new tests with a simulated server: the question and the yes, with and without network, a release that was not wanted, a corrected release, an engine that does not arrive, a full storage, a version without `releases.json`, and the form of the list.
- `tests/test_update.mjs`: the whole way in the headless Chrome.
- The options screen test of the regression suite opens "What's new".
- `deploy.sh` against a made-up site: a first upload, the same files again, a change without a new number (stops) and with one.
- Not tested: Safari, the iPad and the iPhone.
