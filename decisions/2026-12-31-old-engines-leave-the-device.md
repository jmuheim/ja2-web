# Old engines leave the device

- **Status:** implemented, tests pass
- **Date:** 2026-12-31
- **Asked for by:** the user, from [the list of known bugs](2026-12-31-known-bugs.md)

## Context

The service worker keeps each engine in the browser's cache, so the game starts without network. Nothing removed one again. Every engine a player had started stayed for good, about 14 MB each, and seven went online from 2026-12-29 to 2026-12-31. This counts against the storage the player's own game from a ZIP needs.

## Decision

`sw.js` keeps [the page's files as sets](2026-12-29-page-files-as-one-set.md), and each set names its engine. When the sets change, the worker now removes every engine that none of the kept sets names (`dropEngines`).

- **Usually one or two engines are left:** the one in use, and the one before it, which starts when the new one has not arrived and there is no network. That one goes with the next update.
- **The version a player stays with keeps its engine**, however many releases they answer with "Not now".
- **Players who have old engines now** lose them with the next update, when they say yes to it.
- **Only after the new sets are stored.** If that fails, the old ones are still in charge, and so are their engines. If removing fails, the start goes on, and the next change tries again.
- **All stay when a set does not say which engine it needs**, as with a page nobody has put a version into.

An engine tried with `?engine=<hash>` is in no set, so it goes with the next change and is loaded again when it is asked for.

## Alternatives

- **Removing the engine before as soon as the new one is there:** saves another 14 MB until the next update, but needs a second place that decides. Not worth it.

## Tests

- `tests/test_sw.mjs`: four tests with a simulated cache: what goes and what stays over four versions, with the game data untouched; "Not now" twice; sets that cannot be stored; an engine that cannot be removed.
- `tests/test_update.mjs`: the same in the headless Chrome, with an old engine put into the cache before an update.
