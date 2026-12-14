# Play on the iPad as a web app built on the ja2-web release

- **Status:** implemented
- **Date:** 2026-12-13 (decided in a Claude app chat before the first Claude Code session)

## Context

The goal is to play JA2 on the iPad, also without a network. [ja2-web](https://github.com/Virtastic/ja2-web) (GPL-3.0) is JA2 Stracciatella v0.22.1 compiled to WebAssembly (Emscripten, threads via SharedArrayBuffer). Its official page only supports desktop Chrome, Edge and Brave, because it reads the game data with `showDirectoryPicker()`, which Safari on iOS does not have.

## Decision

- Start from the prebuilt release **ja2-web v1.0.4**. The engine lives in `e/657728f4e689/`; nothing is compiled here. This release folder is the repository. `index.html.orig` keeps the release's original page for comparison.
- Play in Safari as a **home-screen web app**.
- Change only the web layer: `index.html`, `controls.js`, `sw.js`, `server.py`, `manifest.webmanifest`. The engine stays untouched for now (see [No engine changes yet](2026-12-13-no-engine-changes-yet.md)).

## Alternatives

- **Native iOS app of Stracciatella** (C++/Rust/SDL2 for `aarch64-apple-ios`, similar to DevilTouch for Diablo): reads the SLF archives from disk, so no Safari memory limits. Deferred: much more work, and only a private install is possible (free Apple ID: 7 days, Developer Program: 1 year or TestFlight).
- **WKWebView wrapper app:** rejected. Threads with a custom URL scheme are hard, and memory would be just as limited.
- **Third-party iPad browsers** such as Documents: they run on WKWebView without service workers, so the page always loads fresh from the Mac and cannot play offline. Not an option.

## Notes

- The engine source is in [Virtastic/ja2-web](https://github.com/Virtastic/ja2-web) (`source-ja2/`, `wasm-build/`, `Dockerfile.builder`) and matches release 1.0.4.
