# The Mac's server keeps its secrets

- **Status:** implemented, tests pass; works once `server.py` has been started again
- **Date:** 2026-12-31
- **Asked for by:** the user, after the review of 2026-12-31 had found it

## Context

`play/server.py` handed out every file in `play/`: the key of its certificate (`tls-key.pem`), `.env`, its own source, and the savegame backup with a list of its files. Every device in the same Wi-Fi or in the tailnet could ask. With the key somebody in the same network could pretend to be this server towards the iPhone, which trusts the certificate. The public site was never concerned: it has none of these files, and `deploy.sh` checks for them.

## Decision

- **404 for what is nobody's business:** files and folders that begin with a dot, `*.pem`, `*.key`, `*.py`, `__pycache__`, the configured certificate and key (`TLS_CERT`, `TLS_KEY`) and the backup's folder (`SAVE_DIR`), wherever they are. The files are compared as such and the names without their case, because macOS opens `TLS-KEY.PEM` just as well.
- **No lists of folders**, for any folder.
- **The game's own way to the savegames stays** (`/ja2-saves/`), without a password. A device in the same network can still read them there, and write to them as the game does. That is what the backup is for, and the server is meant for one's own network.

## Alternatives

- **A list of what may be served**, instead of what may not: safer against files that come later, but every new file of the page would need an entry in one more place.
- **The key outside `play/`:** the user would have to move it, and the backup and `.env` would still be there.

## Tests

`tests/test_server.py`, two new tests: 22 ways to write such a path, each with GET, HEAD and a range, and the lists of folders. Both fail with the server of before.

## Next

- The server that is running has to be started again.
- The key was open to the network until now. Who has used the server in a Wi-Fi with strangers should make a new certificate, as in [Reach the game from the iPhone](2026-12-15-iphone-over-lan-https.md).
