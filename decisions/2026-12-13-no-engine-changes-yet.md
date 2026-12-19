# No engine changes yet

- **Status:** superseded on 2026-12-19 by [Build the engine from source, with our changes as patches](2026-12-19-build-engine-from-source.md)
- **Date:** 2026-12-13

## Decision

All work so far is in the web layer. The engine (`ja2.wasm`) is the unchanged ja2-web v1.0.4 build. Setting up engine builds is deferred.

## Candidates that need an engine build

- [Touch menu next to the finger](2026-12-13-touch-menu-at-finger-needs-engine-build.md).
- A tap on an own merc selects him even while the touch menu is open: on finger-down, look up the target from the real finger position, not from the cursor the menu pins. Worked around by the [two-finger tap](2026-12-14-two-finger-tap-closes-touch-menu.md).
- Smooth scrolling: the engine scrolls in steps and renders nothing in between.
- Reporting game state to JavaScript: selected mercs, combat or real time, touch menu visible. That would let `controls.js` avoid e.g. the [double tap](2026-12-13-double-tap-runs.md) firing at enemies in combat.
- Keep the multi-selection in pan mode (one extra condition in `Handle_UI.cc`). Worked around by [scrolling through arrow keys](2026-12-13-map-scrolling-through-arrow-keys.md).
- An "always run when standing" option.
- Reading big archives on demand instead of preloading them (see [iPad memory limit](2026-12-13-ipad-memory-limit.md)).
- The fix for the militia AI deadlock at buried mines ([ja2-stracciatella PR #2546](https://github.com/ja2-stracciatella/ja2-stracciatella/pull/2546), on master for v0.23; our engine is v0.22.1). See [Show the engine log from the options screen](2026-12-14-engine-log-on-options-screen.md).

## Build path

- Source: [Virtastic/ja2-web](https://github.com/Virtastic/ja2-web), which matches release 1.0.4.
- The build runs in Docker (`Dockerfile.builder`: emsdk 6.0.1 and Rust nightly-2026-07-02). The first build means several GB of downloads and probably 20–30 minutes.
- Claude's sandbox probably cannot reach the Docker daemon, so the user would run the build commands.

## When to decide again

When the current version has proven stable (see [Test the current version first](2026-12-14-test-current-version-first.md)) and the fork needs one of the candidates above.
