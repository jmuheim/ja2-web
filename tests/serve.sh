#!/bin/bash
# A test instance of server.py on port 8797, for tests/run.html. Another origin than the game on
# 8795, so its own IndexedDB, service worker and localStorage: tests never touch the saves of the
# game on this Mac. Its savegame backup is tests/out/saves (not in git), seeded from the Mac backup (play/ja2-saves-backup)
# with the saves the tests load: from tests/saves/ (frozen copies, not in git), else from the Mac
# backup. No HTTPS. Results and reference frames go to tests/out/.
cd "$(dirname "$0")/.."
mkdir -p tests/out/saves
for f in $(cat tests/saves.txt); do
  [ -f "tests/out/saves/$f" ] || cp -p "tests/saves/$f" tests/out/saves/ 2>/dev/null || cp -p "play/ja2-saves-backup/$f" tests/out/saves/ 2>/dev/null ||
    echo "serve: $f missing in tests/saves and play/ja2-saves-backup" >&2
done
PORT="${PORT:-8797}" TLS_CERT=/nonexistent SAVE_DIR="$PWD/tests/out/saves" TEST_OUT="$PWD/tests/out" OPENMW_LAUNCHER=0 exec python3 play/server.py
