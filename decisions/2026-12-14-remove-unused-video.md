# Remove the unused video `ja2-mov.mp4`

- **Status:** dropped on 2026-12-31: the file came back with the fork and stays, in the folder and in the history
- **Date:** 2026-12-14

## Context

The ja2-web v1.0.4 release ships `ja2-mov.mp4` (H.264, 1920×1164, 95 s, 9.3 MB) next to `index.html`. No page in this repository refers to it: not the game, the launcher, the settings page or the server. The engine does not load it either; it only plays Smacker videos from the data package (see [Drop the intro videos](2026-12-13-drop-intro-videos.md)).

## Decision

Delete it from the folder and the repository. It stays in the git history (commit `a3653dd`) if it is ever needed again.

## Notes

- `sw.js` still skips `.mp4` requests. The rule is generic and harmless, so it stays.

## What became of it (2026-12-31)

The file was deleted in the release bundle the work began in. With [the fork](2026-12-14-public-fork-of-ja2-web.md) it came back as `play/ja2-mov.mp4`: it is part of the original's history, from its eighth commit (`a103c3b`), and so of `main`, of the tags `v1.0.0` to `v1.0.4` and of our branch.

The user asked whether it can be taken out of the history. It can, but not at a price worth 9.3 MB per clone:

- Everything after that commit would be written anew: 67 commits of the original, its five tags, `main` and all our own commits. `main` and the tags would no longer be the original's, a later version of the original could no longer be merged, and it needs a push with force, which `CLAUDE.md` rules out.
- Writing only our branch anew gains nothing: a clone still gets the file through `main` and the tags.

The other way was a commit that only deletes the file, which leaves it in the history. The user decided to leave everything as it is (2026-12-31). The file is still not used, and it does not go to the public site: `deploy/uberspace/deploy.sh` copies only the files it names.
