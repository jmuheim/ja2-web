# Remove the unused video `ja2-mov.mp4`

- **Status:** implemented
- **Date:** 2026-12-14

## Context

The ja2-web v1.0.4 release ships `ja2-mov.mp4` (H.264, 1920×1164, 95 s, 9.3 MB) next to `index.html`. No page in this repository refers to it: not the game, the launcher, the settings page or the server. The engine does not load it either; it only plays Smacker videos from the data package (see [Drop the intro videos](2026-12-13-drop-intro-videos.md)).

## Decision

Delete it from the folder and the repository. It stays in the git history (commit `a3653dd`) if it is ever needed again.

## Notes

- `sw.js` still skips `.mp4` requests. The rule is generic and harmless, so it stays.
