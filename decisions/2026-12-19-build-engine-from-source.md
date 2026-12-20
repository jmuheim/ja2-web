# Build the engine from source, with our changes as patches

- **Status:** implemented; the unchanged source builds and passes all tests (build `d00d96d1efa1`)
- **Date:** 2026-12-19
- **Replaces:** [No engine changes yet](2026-12-13-no-engine-changes-yet.md)

## Context

The custom features have reached what the web layer can do from outside (see the list in [No engine changes yet](2026-12-13-no-engine-changes-yet.md)). The user decided on 2026-12-19 to change the engine slightly: the game state reported to JavaScript, the touch menu at the finger, small fixes, quick save hooks. Before that, [regression tests](2026-12-19-regression-tests-before-engine-changes.md).

## Decision

- **Source:** [Virtastic/ja2-web](https://github.com/Virtastic/ja2-web) at tag `v1.0.4`, the source of our prebuilt engine (JA2 Stracciatella v0.22.1 with the wasm adaptations).
- **Native build on the Mac, no Docker:** `engine/setup-toolchain.sh` installs the pinned toolchain of ja2-web (`wasm-build/env.sh`: emscripten 6.0.1, Rust nightly-2026-07-02 with `rust-src` and the `wasm32-unknown-emscripten` target) plus cmake and ninja into `engine/toolchain/` (2.5 GB, not in git). Homebrew's emscripten is 7.0.5; ja2-web warns that other combinations miscompile, so it is not used.
- **Offline once set up:** `engine/fetch-deps.sh` downloads the source archives CMake's getters would fetch (Lua, magic_enum, miniaudio, sol2, string_theory) and `engine/build.sh` puts them where the getters look first. The Rust crates and the SDL2 port are cached by the first build.
- **Our changes as patch files** in `engine/patches/`, one per change, exported from branch `engine-patches` of the checkout; `engine/setup-source.sh` applies them. This repository stays small, and the patches can move into the [public fork](2026-12-14-public-fork-of-ja2-web.md) unchanged.
- **Builds go to `e/<hash>/`** like the prebuilt one. `index.html` switches to a build only when its `__ENGINE_VER` is set to the hash; until then `?engine=<hash>` tries it.
- **Neutral paths in the binary:** the build maps this Mac's folders to `/src`, `/build`, `/rustup` and `/cargo`, so no user name ends up in a committed engine.

## Claude's sandbox

Found while setting it up, handled in the scripts:

- Docker's socket is out of reach, so the build is native.
- Git may not write `.git/config`, hooks or `.gitmodules` inside the repository: the ja2-web checkout, the build tree and the crate cache live in `/private/tmp/claude-501/ja2-engine/` (`ENGINE_SRC`, `ENGINE_BUILD`); emsdk comes as an archive, not a git clone.
- rustup's and cargo's own TLS cannot reach the macOS trust store: `RUSTUP_USE_CURL=1` and `CARGO_HTTP_CAINFO=/etc/ssl/cert.pem`.
- Network access per command was unreliable (github.com was refused twice): another reason the build runs offline.

## Result

The unchanged source gives `ja2.data` byte for byte, a `ja2.js` that differs only in addresses, and a wasm that differs only in the embedded source paths. All tests pass with it, and its frames match the prebuilt engine's. A full build takes about 70 s on the Mac (8 cores), an incremental one a few seconds.

## Alternatives

- **Docker as in ja2-web's own CI:** reproducible, but the sandbox cannot reach the daemon, and several GB of images.
- **Patching the wasm binary:** no.
- **The public fork first:** on hold until the current version has proven stable ([Test the current version first](2026-12-14-test-current-version-first.md)); the patches will move there.
