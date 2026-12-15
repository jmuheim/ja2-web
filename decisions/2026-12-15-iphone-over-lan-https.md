# Reach the game from the iPhone over HTTPS on the local network

- **Status:** implemented, works on the iPhone
- **Date:** 2026-12-15

## Context

The side panel has to be tested on the user's iPhone. The iPad reaches the Mac through Tailscale (see [2026-12-13-host-from-mac-via-tailscale.md](2026-12-13-host-from-mac-via-tailscale.md)), but the user does not want to install Tailscale on the iPhone.

Plain http on the Mac's LAN address is not enough: the engine is built with threads and needs `SharedArrayBuffer`, which a browser only offers when the page is `crossOriginIsolated`, and that only works in a secure context (HTTPS or `localhost`). The service worker and the Cache API need a secure context too.

## Decision

- `server.py` also serves HTTPS on port 8796 (`TLS_PORT`), next to http on 8795. It starts only when `tls-cert.pem` and `tls-key.pem` exist in this folder (`TLS_CERT`, `TLS_KEY`). The TLS handshake runs in the request's own thread.
- The certificate comes from **mkcert** and names the Mac's LAN address, its `.local` name and `localhost`. The mkcert root certificate is installed on the iPhone once as a profile and trusted under Settings → General → About → Certificate Trust Settings.
- The iPhone opens `https://<LAN address>:8796` in the same Wi-Fi. `tailscale serve` stays on port 8795 for the iPad.
- The certificate files are ignored by git (`tls-*.pem`).

## Setup

```sh
mkcert -install
mkcert -cert-file tls-cert.pem -key-file tls-key.pem 192.168.1.58 "$(scutil --get LocalHostName).local" localhost
open "$(mkcert -CAROOT)"   # AirDrop rootCA.pem (not rootCA-key.pem) to the iPhone
```

Then restart `server.py`. If the LAN address changes, use the `.local` name or make a new certificate.

## Alternatives

- **Tailscale on the iPhone:** rejected by the user.
- **`tailscale funnel`:** public and slow, already rejected for the iPad.
- **ngrok:** public, data limit on the free plan, and the game data is only ever hosted privately.
- **iOS Simulator:** `localhost` would be a secure context, but it needs Xcode, which is not installed, and it does not show the real device's memory limit and touch.

## Risks

- While the mkcert root certificate is trusted on the iPhone, any certificate made with the key in `$(mkcert -CAROOT)` on the Mac is trusted there. `rootCA-key.pem` must never leave the Mac. Remove the profile when it is no longer needed.
