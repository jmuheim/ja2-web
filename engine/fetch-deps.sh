#!/bin/bash
# Download the source archives the engine build needs into engine/toolchain/downloads (not in git).
# engine/build.sh puts them where CMake's ExternalProject looks first, so the build itself needs no
# network: the getters skip a download whose file is already there with the right MD5.
# Rust crates and the emscripten SDL2 port are fetched by the first build and then cached.
set -euo pipefail
D="$(cd "$(dirname "$0")" && pwd)/toolchain/downloads"
mkdir -p "$D"
# dependency dir | ExternalProject dir/name | URL | MD5 (from source-ja2/dependencies/*/{getter,builder})
DEPS='
lib-lua getter/get-lua https://www.lua.org/ftp/lua-5.3.6.tar.gz 83f23dbd5230140a3770d5f54076948d
lib-magic_enum getter/get-magic_enum https://github.com/Neargye/magic_enum/archive/v0.8.2.zip 3e684af4d7073c2d86f6ecf2f78b4120
lib-miniaudio getter/get-miniaudio https://github.com/mackron/miniaudio/archive/4dfe7c4c31df46e78d9a1cc0d2d6f1aef5a5d58c.zip 9e19c36f34567a0d2487bc44d4776acd
lib-sol2 getter/get-sol2 https://github.com/ThePhD/sol2/archive/v3.5.0.zip 2a52be066fbb16a44ad9568a6ebecc84
lib-string_theory builder/string_theory https://github.com/zrax/string_theory/archive/3.9.tar.gz 52f855d28460ac377c7c1df00e0438f1
'
if [ "${1:-}" = "--list" ]; then echo "$DEPS" | sed '/^$/d'; exit 0; fi
echo "$DEPS" | while read -r dep ep url md5; do
  [ -n "$dep" ] || continue
  f="$D/$(basename "$url")"
  if [ ! -f "$f" ] || [ "$(md5 -q "$f")" != "$md5" ]; then
    curl -fsSL -o "$f" "$url"
  fi
  [ "$(md5 -q "$f")" = "$md5" ] || { echo "fetch-deps: wrong MD5 for $f" >&2; exit 1; }
  echo "ok $(basename "$f")"
done
