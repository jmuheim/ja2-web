#!/bin/bash
# SPDX-License-Identifier: GPL-3.0-or-later
# The public site https://ja2.josh.ch on Uberspace 7: builds it, uploads it over SSH and looks whether it answers as
# the game needs it. See decisions/2026-12-29-public-website-on-uberspace.md.
#
#   deploy/uberspace/deploy.sh <user>@<host>.uberspace.de     build, upload, check
#   deploy/uberspace/deploy.sh publish                        the same, to the address in deploy/uberspace/target
#   deploy/uberspace/deploy.sh build [folder]                 only build (into deploy/uberspace/site/)
#   deploy/uberspace/deploy.sh check [address]                only check (https://ja2.josh.ch)
#
# Only the files named below go to the site. play/ also holds the game data, savegames and a TLS key, so it is never
# copied as a whole.
set -euo pipefail
cd "$(dirname "$0")/../.."
HERE=deploy/uberspace
DOMAIN=ja2.josh.ch
BRANCH=origin/touch-devices-and-walkthrough
SSH="ssh -o ConnectTimeout=20"

die() { echo "deploy: $*" >&2; exit 1; }

# The newest version in play/releases.json, read from stdin.
release() { grep -m1 -oE '"version": *[0-9]+' | grep -oE '[0-9]+$' || true; }

build() {
  local out=$1 ver
  ver=$(tr -d '[:space:]' < play/e/default)
  [[ $ver =~ ^[0-9a-f]{12}$ && -f play/e/$ver/ja2.wasm ]] || die "no engine in play/e/ (engine/build.sh builds it)"
  rm -rf "$out"
  mkdir -p "$out"/{page,icons,shots,e/"$ver"}
  # With their dates (-p): by them the browsers see which files are new, and load only those (play/sw.js).
  cp -p play/{index,launcher,privacy}.html play/{controls,guide,data-worker,import-worker,sw}.js \
     play/{guide,releases,data-manifests}.json play/manifest.webmanifest "$out"/
  cp -p play/page/*.js play/page/style.css "$out"/page/
  cp -p play/icons/*.png "$out"/icons/
  cp -p play/shots/*.{jpg,webp} "$out"/shots/
  cp play/e/"$ver"/ja2.{js,wasm,data}{,.gz} "$out"/e/"$ver"/
  cp $HERE/htaccess "$out"/.htaccess
  cp $HERE/htaccess-engine "$out"/e/.htaccess
  # The engine's folder goes in, the savegame backup of server.py goes out. This file gets a new date every time,
  # and has to: another engine changes neither its size nor its date in play/.
  sed -i.bak -e "s/__ENGINE_VERSION__/$ver/g" -e '/name="ja2-saves-backup"/d' -e '/<!-- server.py keeps a copy of the savegames/d' "$out"/index.html
  rm "$out"/index.html.bak
  touch "$out"/index.html
  grep -q "$ver" "$out"/index.html && ! grep -q 'ja2-saves-backup"' "$out"/index.html || die "index.html was not filled in"
  local bad
  bad=$(find "$out" -type f \( -size +20000k -o -iname '*gamedata*' -o -iname '*.slf' -o -iname '*.sav' -o -iname '*.pem' -o -iname '*.zip' -o -name '.env*' \))
  [ -z "$bad" ] || die "this must not be published: $bad"
  find "$out" -type d -exec chmod 755 {} +
  find "$out" -type f -exec chmod 644 {} +
  echo "built: $out ($(find "$out" -type f | wc -l | tr -d ' ') files, $(du -sh "$out" | cut -f1 | tr -d ' ')), version $(release < "$out"/releases.json), engine $ver"
}

# GPL-3.0: who publishes the engine publishes its source too.
source_published() {
  git diff --quiet "$BRANCH" -- source-ja2 fsroot engine wasm-build ||
    die "the engine's source here is not what is on GitHub ($BRANCH): commit and push it first"
}

# The game asks the player before it updates, but only when releases.json names a new version. So a change without one
# would reach the players unasked. Only files that are online unchanged may go up again.
new_release() {
  local out=$1 here there f
  here=$(release < "$out"/releases.json)
  there=$(curl -sS --max-time 20 "https://$DOMAIN/releases.json") || die "$DOMAIN does not say which version is online"
  there=$(release <<< "$there")
  [ "$here" = "$there" ] || return 0
  while IFS= read -r f; do
    curl -sS --max-time 20 "https://$DOMAIN/$f" | cmp -s - "$out/$f" ||
      die "$f has changed, but version $here is online already: add a version to play/releases.json, with what is new in it"
  done < <(cd "$out" && find . -type f ! -name .htaccess ! -path './e/*' | sed 's|^\./||')
}

upload() {
  local target=$1 out=$2 dir
  dir=$($SSH "$target" 'd=/var/www/virtual/$USER; [ -d "$d/html" ] || exit 1; mkdir -p "$d/'$DOMAIN'" && echo "$d/'$DOMAIN'"') ||
    die "no /var/www/virtual/<user>/html at $target: not Uberspace 7, or no connection"
  # The engine first and without deleting: a page that is still open, or kept offline, may need the build before.
  rsync -rltz -e "$SSH" "$out"/e/ "$target:$dir/e/"
  rsync -rltz -e "$SSH" --delete --delay-updates --exclude=/e/ "$out"/ "$target:$dir/"
  echo "uploaded: $target:$dir"
}

# Asks the site like a browser: the headers the engine needs, the files, and that nothing private is there.
check() {
  local url=${1%/} bad=0 ver h
  ok() { if eval "$2"; then echo "  ok    $1"; else echo "  WRONG $1"; bad=1; fi; }
  head_of() { { curl -sS --max-time 20 -o /dev/null -D - "$@" || true; } | tr -d '\r' | tr 'A-Z' 'a-z'; }
  echo "checking $url"
  curl -sS --max-time 20 -o /dev/null "$url/" ||
    die "$url does not answer yet. A new domain needs its DNS records first, and then a moment for the certificate. Try again: $0 check"
  h=$(head_of "$url/")
  ok "the start page answers" '[[ $h == *" 200"* ]]'
  ok "cross-origin isolation" '[[ $h == *"cross-origin-opener-policy: same-origin"* && $h == *"cross-origin-embedder-policy: require-corp"* ]]'
  ver=$(curl -sS --max-time 20 "$url/index.html" | grep -oE '\|\| "[0-9a-f]{12}"' | grep -oE '[0-9a-f]{12}' || true)
  ok "index.html names an engine ($ver)" '[ -n "$ver" ]'
  h=$(head_of "$url/index.html")
  ok "index.html is isolated and never kept" '[[ $h == *"cross-origin-embedder-policy: require-corp"* && $h == *"cache-control: no-store"* ]]'
  h=$(head_of -H 'Accept-Encoding: gzip' "$url/e/$ver/ja2.wasm")
  ok "the engine is there, packed, and kept" '[[ $h == *" 200"* && $h == *"content-type: application/wasm"* && $h == *"content-encoding: gzip"* && $h == *"immutable"* ]]'
  ok "the engine arrives whole" '[ "$(curl -sS --compressed --max-time 60 "$url/e/$ver/ja2.wasm" | shasum -a 256)" = "$(shasum -a 256 < play/e/$ver/ja2.wasm)" ]'
  h=$(head_of "$url/e/000000000000/ja2.js")
  ok "a missing engine is not kept" '[[ $h == *" 404"* && $h != *"immutable"* ]]'
  for f in sw.js guide.json releases.json page/own-zip.js import-worker.js shots/og.jpg shots/ipad.webp privacy.html manifest.webmanifest; do
    h=$(head_of "$url/$f"); ok "$f" '[[ $h == *" 200"* && $h == *"cross-origin-resource-policy: cross-origin"* ]]'
  done
  for f in ja2-gamedata.js ja2-gamedata.data ja2-saves/ ja2-saves-backup/ tls-key.pem server.py e/ page/; do
    h=$(head_of "$url/$f"); ok "not there: $f" '[[ $h == *" 404"* || $h == *" 403"* ]]'
  done
  [ $bad = 0 ] && echo "everything as it should be" || die "the site does not answer as it should"
}

if [ "${1:-}" = publish ]; then
  # Claude's way: nobody is there to answer a question, and the sandbox hides ~/.ssh.
  [ -z "${SANDBOX_RUNTIME:-}" ] || die "this ran in Claude Code's sandbox, nothing was built or uploaded. Its exception only fits exactly this command, alone in its call: deploy/uberspace/deploy.sh publish"
  [ -f $HERE/target ] || die "no address in $HERE/target"
  SSH="$SSH -o BatchMode=yes"
  set -- "$(tr -d '[:space:]' < $HERE/target)"
fi

case "${1:-}" in
  build) build "${2:-$HERE/site}" ;;
  check) check "${2:-https://$DOMAIN}" ;;
  *@*)   source_published; build $HERE/site; new_release $HERE/site; upload "$1" $HERE/site; check "https://$DOMAIN" ;;
  *)     sed -n '3,12p' "$0" | sed 's/^# \{0,1\}//'; exit 1 ;;
esac
