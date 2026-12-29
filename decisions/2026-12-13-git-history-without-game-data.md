# Keep game data and savegames out of git

- **Status:** implemented
- **Date:** 2026-12-13

## Decision

- Commercial game data and personal savegames never go into git. `.gitignore` covers `ja2-gamedata.data`, `ja2-gamedata.js`, `*.big`, `*.sav`, `mercprofile.*`, `ja2-saves-backup/`, `.claude/` and `__pycache__/`.
- The first commit ("bla") contained the 902 MB data package and savegames. On 2026-12-13 the history was rewritten with `git filter-branch`: data and saves were removed from all commits, and the first two commits got better names ("Import ja2-web v1.0.4 release with save import patch", "Compress music to FLAC, ignore game data and saves").
- Checked on 2026-12-14: the pack is about 17 MiB, and no data package or savegame object is left in the history.
- Branches: `master` holds the imported release, `ipad` our work (renamed `touch-devices-and-walkthrough` on 2026-12-20, see [the decision](2026-12-20-branch-touch-devices-and-walkthrough.md)). Since the [public fork](2026-12-14-public-fork-of-ja2-web.md) (2026-12-29) the original's branch is `main`, and the remote is `jmuheim/ja2-web` on GitHub.

## Reason

The repository should be pushable, and eventually become a public fork (see [Knowledge lives in the repository](2026-12-14-knowledge-in-repository.md)), without distributing commercial data.
