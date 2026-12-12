# ClipViet Playback API — security requirements

Adapted from `zskbot/clipviet.live/api/video/Play/README.md`.

- Provider state and operational health are separate. A reachable API is not proof of distribution rights.
- Track `PENDING_REVIEW`, `METADATA_ONLY`, `APPROVED`, `REJECTED`, and `UPSTREAM_UNAVAILABLE` distinctly.
- Store credentials only as encrypted server-side environment variables; never commit tokens, cookies, API keys or session data.
- Metadata approval and playback approval are separate decisions. Playback defaults OFF.
- Enable a player only after written provider-level and individual-video rights, adult age/consent verification, territory, expiry, media-host allowlist and takedown path are recorded.
- Never proxy, download, rehost, or relay media bytes to work around provider restrictions.
- Diagnostic reachability is not a guarantee that a real browser can play the stream.
