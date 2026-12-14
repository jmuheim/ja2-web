# Two-player skirmish: each player picks a merc team, then they fight on one map

- **Status:** idea, deferred
- **Date:** 2026-12-14

## Idea

Not replaying the campaign. Each player picks a team of mercs, and then the two teams fight each other on one tactical map.

## Context

- Neither vanilla JA2 nor Stracciatella has a multiplayer mode. This needs engine changes, not just the web layer.
- **JA2 1.13** has a multiplayer mode for up to 4 players (free-for-all, teams or co-op) with single-sector battles. It comes closest to this idea, but only runs on Windows. Worth studying how it handles team selection and the rules of a match.
- **[ja2-stracciatella-coop](https://github.com/mmamontx/ja2-stracciatella-coop)** is a Stracciatella fork where several players play the campaign together, with one shared turn in combat. It is co-op, not versus. Its networking uses RakNet (UDP), which browsers cannot use. It looked early-stage on 2026-12-14 (no stars, 23 open issues, last activity June 2026). Useful as a reference for keeping two games in sync.

## Possible shape

1. **Team selection:** each player picks mercs from the A.I.M./M.E.R.C. roster, e.g. with a budget, and gets their default equipment. The engine already has the profiles, faces and stats.
2. **Map:** pick a tactical map, e.g. a town sector. The teams start at opposite edges.
3. **Battle:** turn-based from the start. The match ends when one team is left.

## Variants

- **A) Hotseat on one iPad:** the players take turns on the same device, and a handover screen between turns keeps each side's positions hidden from the other. No networking. A good first prototype.
- **B) Online, two devices:** everything from A, plus a connection through WebSockets (e.g. via `server.py` on the Mac over Tailscale) or WebRTC. Both games must stay exactly in sync (random numbers, timing), and dropped connections need handling. Much more work.

## Engine work to investigate

- Let a human control the second team instead of the AI. The engine keeps the human side in `gbPlayerNum`; switching it per turn could be the core of hotseat.
- Separate visibility per side.
- A team selection screen with budget, a map choice and victory conditions.

## Prerequisites

- Engine builds are set up (see [No engine changes yet](2026-12-13-no-engine-changes-yet.md)).
- The work lives in the public fork (see [Turn the work into a public fork of ja2-web](2026-12-14-public-fork-of-ja2-web.md)).
- The current version has proven stable (see [Test the current version thoroughly first](2026-12-14-test-current-version-first.md)).
