# Host the game from the Mac through Tailscale

- **Status:** implemented
- **Date:** 2026-12-13 (decided in a Claude app chat before the first Claude Code session)

## Decision

- The Mac serves this folder with `python3 server.py` on port 8795. The server sends the COOP/COEP/CORP headers the engine needs for `crossOriginIsolated` (threads).
- The iPad reaches it through **`tailscale serve --bg 8795`**: private to the tailnet, HTTPS, fast. It needs the Tailscale app on the iPad.
- The game data is only ever hosted privately, because it is commercial.

## Alternatives

- **`tailscale funnel`:** rejected. Public, slow (about 1 MB/s), and the connection broke. After trying it, `tailscale funnel reset`.
- **Public hosting without game data** (e.g. Cloudflare Pages with a `_headers` file): mentioned in the original plan, not done then. Since 2026-12-29 there is a [public website](2026-12-29-public-website-on-uberspace.md), where players bring their own game as a ZIP.

## Practical notes

- The server must run from this folder.
- The Mac's `tailscale serve` is shared with the user's GTA project: JA2 has the default address (HTTPS port 443), GTA port 8443. To change JA2's entry, remove only it with `tailscale serve --https=443 off`, never with `tailscale serve reset`, which removes GTA's entry too. Check with `tailscale serve status`.
- While the iPad downloads the data: `caffeinate -d` on the Mac, and auto-lock set to "Never" on the iPad.
- Debugging on the iPad: enable the Web Inspector (Settings → Apps → Safari → Advanced) and open it from Safari on the Mac (Develop → iPad). The console shows output but does not run commands while the game runs.
- Safari on the iPad kept opening a stale `/index.html?…` from its history when the address was typed. Going through `/` (launcher → "Play now") worked.
