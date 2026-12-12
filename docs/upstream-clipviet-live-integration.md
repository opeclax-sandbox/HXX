# ClipViet.live integration into HXX

## Imported/adapted
- `lib/applecms-provider.js`: Vercel/Node adapter based on the AppleCMS provider contract in ClipViet.live. It uses fixed HTTPS host/path allowlists, bounded inputs, timeouts, metadata normalization, source-scoped IDs, and independent provider/per-video rights checks.
- `api/providers.js`: read-only provider status endpoint.
- `api/provider-videos.js`: read-only, per-provider metadata endpoint. It never returns playlist strings or playback URLs.
- `data/video-provider-discovery.json`: source inventory with all AppleCMS candidates disabled pending rights review.
- `apify/video-list-crawler/`: optional metadata-only Apify actor, imported with robots.txt fail-closed behavior, exact host allowlists, bounded crawl limits and PENDING rights labels.
- `api/video/Play/README.md` was reviewed as a rights/security specification and copied into this repository's docs.

## API
- `GET /api/providers`: provider status; makes no upstream requests.
- `GET /api/provider-videos?sourceId=souavzy&page=1&limit=20&keyword=...`: reads metadata only after provider-level and per-video approvals pass.
- Existing `GET /api/videos` remains the Telegram Hub proxy and is not overwritten.

## Required private Vercel environment variables
Do not set these until the relevant written permissions and evidence have been reviewed:
- `APPLECMS_SOUAVZY_URL`
- `APPLECMS_APIYUTU_URL`
- `APPLECMS_LBAPI9_URL`
- `APPLECMS_SLAPIBF_URL`
- `APPLECMS_JIPINVIP1_URL`
- `VIDEO_PROVIDER_RIGHTS_JSON`
- `VIDEO_VIDEO_RIGHTS_JSON`

The endpoint URL must exactly match its provider's fixed HTTPS hostname and `/api.php/provide/vod/` path. Rights JSON is a private server-side record; never put it in frontend code, Git, logs or query strings. Provider records must be approved, enabled, unexpired, region-scoped and use `metadata_only`. Every returned item also needs its own approved record with source/ownership/performer-age/performer-consent verification and `metadata_only` permitted use.

## Explicitly not enabled
- No AppleCMS source is active by default. No provider API is contacted when rights are absent or pending.
- No third-party playback or media URLs are returned. HLS/MP4 playback remains disabled for these providers until separate owner-hosted/official-embed rights and a dedicated playback implementation are reviewed.
- No external site crawler is scheduled or run automatically. Apify requires a separately configured account/Actor and operator-supplied HTTPS start URLs.
- No Cloudflare D1/KV/R2 resources, Cloudflare Worker, DNS, Telegram bot, Supabase database or Vercel production protection settings are changed.
- The Xhamster downloader userscript is not imported. Its README advertises downloading streams despite site restrictions; HXX will not include a bypass/downloader.
- ClipViet's Cloudflare Pages Functions and Worker entrypoints were reviewed but not copied verbatim because HXX runs Vercel Node serverless functions. Their provider registry, allowlist, rights gate, read-only API and timeout patterns were adapted in Node-compatible code.

## Compatibility and rollout
The new endpoints are backend additions only. The existing HXX homepage continues using its Telegram Hub catalog until a separately reviewed UI source selector is implemented. Production rollout requires tests, private environment configuration, approval records and a successful Vercel deployment.
