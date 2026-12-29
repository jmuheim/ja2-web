#!/bin/bash
# Build the engine from the ja2-web source with our patches, into e/<hash>/ of this repository.
#
#   engine/build.sh            configure (first time), build, copy to e/<hash>/, print the hash
#
# ENGINE_SRC   ja2-web checkout (default engine/src). Our changes are commits on its branch
#              engine-patches; engine/patches/ holds them as patch files (engine/README.md).
# ENGINE_BUILD build tree (default engine/build).
# The toolchain comes from engine/setup-toolchain.sh. index.html is not touched: open the game
# with ?engine=<hash> to try the new build, or set __ENGINE_VER to switch.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(dirname "$HERE")"
SRC="${ENGINE_SRC:-$HERE/src}"
BUILD="${ENGINE_BUILD:-$HERE/build}"
T="$HERE/toolchain"
[ -d "$SRC/source-ja2" ] || { echo "build: no ja2-web checkout at $SRC (see engine/README.md)" >&2; exit 1; }

# The pins and flags of ja2-web (wasm-build/env.sh), then our toolchain in front: env.sh puts
# Homebrew first, whose emscripten is another version.
. "$SRC/wasm-build/env.sh"
# 1 GB of WebAssembly memory at most instead of ja2-web's 4 GB: the memory is shared between the
# threads and cannot move, so the browser reserves the whole maximum up front, and on the iPad a
# reload could not get 4 GB again. The game stays at its 512 MB (decisions/2026-12-20-engine-memory-maximum.md).
JA2_LINK_FLAGS="${JA2_LINK_FLAGS/-sMAXIMUM_MEMORY=4294967296/-sMAXIMUM_MEMORY=1073741824}"
export EMSDK_QUIET=1
. "$T/emsdk/emsdk_env.sh" >/dev/null
# The crate cache lives beside the build tree, outside the repository: crates hold files
# (.gitmodules) that Claude's sandbox may not write inside it. Kept when the build tree is wiped.
export RUSTUP_HOME="$T/rustup" CARGO_HOME="${ENGINE_CARGO_HOME:-$BUILD.cargo}" RUSTUP_TOOLCHAIN=nightly-2026-07-02
export PATH="$T/bin:$T/emsdk/upstream/emscripten:$T/cargo/bin:$PATH"
# Cargo's own TLS stack cannot reach the macOS trust store from Claude's sandbox; curl's can.
export CARGO_HTTP_CAINFO="${CARGO_HTTP_CAINFO:-/etc/ssl/cert.pem}"
# Neutral source paths in the binary (panic messages, asserts), like the official build's /root/...,
# instead of this Mac's user and folders.
export RUSTFLAGS="$RUSTFLAGS --remap-path-prefix=$RUSTUP_HOME=/rustup --remap-path-prefix=$CARGO_HOME=/cargo --remap-path-prefix=$SRC=/src --remap-path-prefix=$BUILD=/build"
JA2_COMMON_FLAGS="$JA2_COMMON_FLAGS -ffile-prefix-map=$SRC=/src -ffile-prefix-map=$BUILD=/build -ffile-prefix-map=$T=/toolchain"
emcc --version | head -1

mkdir -p "$SRC/source-ja2/assets/mods"
# The source archives from engine/fetch-deps.sh, where the ExternalProject getters look first.
"$HERE/fetch-deps.sh" --list | while read -r dep ep url md5; do
  f="$T/downloads/$(basename "$url")"
  [ -f "$f" ] || { echo "build: $f missing, run engine/fetch-deps.sh" >&2; exit 1; }
  mkdir -p "$BUILD/dependencies/$dep/$(dirname "$ep")/$(basename "$ep")-prefix/src"
  cp -p "$f" "$BUILD/dependencies/$dep/$(dirname "$ep")/$(basename "$ep")-prefix/src/"
done
# Configure the first time, and again when the link flags changed (they are kept in the cache).
if [ ! -f "$BUILD/build.ninja" ] || ! grep -qxF "JA2_WASM_LINK_FLAGS:STRING=$JA2_LINK_FLAGS" "$BUILD/CMakeCache.txt"; then
  emcmake cmake -S "$SRC/source-ja2" -B "$BUILD" -G Ninja \
    -DCMAKE_BUILD_TYPE=Release \
    -DWITH_UNITTESTS=OFF \
    -DBUILD_LAUNCHER=OFF \
    -DWITH_RUST_BINARIES=OFF \
    -DWITH_EDITOR_SLF=OFF \
    -DEXTRA_DATA_DIR=/game \
    -DCMAKE_C_FLAGS="$JA2_COMMON_FLAGS" \
    -DCMAKE_CXX_FLAGS="$JA2_COMMON_FLAGS" \
    -DJA2_WASM_LINK_FLAGS="$JA2_LINK_FLAGS"
fi
# Link every time: ninja does not see a change in the files packed into ja2.data (fsroot/).
rm -f "$BUILD/ja2.js"
ninja -C "$BUILD" ja2

# All three files: a change in the packed files alone leaves ja2.wasm as it is, and a folder that keeps its
# name is never loaded again by a browser that has it.
VER=$(cat "$BUILD/ja2.js" "$BUILD/ja2.wasm" "$BUILD/ja2.data" | shasum -a 256 | cut -c1-12)
OUT="$REPO/e/$VER"
mkdir -p "$OUT"
for f in ja2.js ja2.wasm ja2.data; do
  cp "$BUILD/$f" "$OUT/$f"
  gzip -9 -k -f "$OUT/$f"
done
echo "build: engine $VER in e/$VER/ (try it with index.html?engine=$VER)"
