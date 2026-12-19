#!/bin/bash
# One-time toolchain setup into engine/toolchain (not in git): emsdk 6.0.1, Rust nightly-2026-07-02
# with rust-src and the wasm32-unknown-emscripten target, cmake 3.31 and ninja 1.12 (about 2.5 GB). The pins come from
# wasm-build/env.sh of ja2-web v1.0.4. No git needed (the sandbox may forbid writing .git/config).
set -euo pipefail
T="$(cd "$(dirname "$0")" && pwd)/toolchain"
mkdir -p "$T" && cd "$T"
echo "== emsdk 6.0.1"
if [ ! -x emsdk/emsdk ]; then
  curl -fsSL -o emsdk.tar.gz https://codeload.github.com/emscripten-core/emsdk/tar.gz/refs/heads/main
  mkdir -p emsdk && tar -xzf emsdk.tar.gz -C emsdk --strip-components 1 && rm emsdk.tar.gz
fi
(cd emsdk && ./emsdk install 6.0.1 && ./emsdk activate 6.0.1 --embedded)
echo "== rust nightly-2026-07-02"
# RUSTUP_USE_CURL: rustup's own TLS stack cannot reach the macOS trust store from Claude's sandbox.
export RUSTUP_HOME="$T/rustup" CARGO_HOME="$T/cargo" RUSTUP_USE_CURL=1 RUSTUP_INIT_SKIP_PATH_CHECK=yes
if [ ! -x "$CARGO_HOME/bin/rustup" ]; then
  curl -fsSL -o rustup-init https://static.rust-lang.org/rustup/dist/aarch64-apple-darwin/rustup-init
  chmod +x rustup-init
  ./rustup-init -y --no-modify-path --default-toolchain nightly-2026-07-02 --profile minimal \
    --component rust-src --target wasm32-unknown-emscripten
  rm rustup-init
fi
"$CARGO_HOME/bin/rustup" toolchain list
echo "== cmake + ninja"
mkdir -p bin
if [ ! -x cmake/CMake.app/Contents/bin/cmake ]; then
  curl -fsSL -o cmake.tgz https://github.com/Kitware/CMake/releases/download/v3.31.6/cmake-3.31.6-macos-universal.tar.gz
  tar -xzf cmake.tgz && rm cmake.tgz && mv cmake-3.31.6-macos-universal cmake
  ln -sf ../cmake/CMake.app/Contents/bin/cmake bin/cmake
fi
if [ ! -x bin/ninja ]; then
  curl -fsSL -o ninja.zip https://github.com/ninja-build/ninja/releases/download/v1.12.1/ninja-mac.zip
  unzip -q -o ninja.zip -d bin && rm ninja.zip
fi
bin/cmake --version | head -1; bin/ninja --version
echo "== done"
