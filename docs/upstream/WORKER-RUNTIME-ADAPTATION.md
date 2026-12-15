# Runtime adaptation notes: ClipViet Worker and Pages Functions

The upstream `functions/api`, `worker`, and `workers` directories target Cloudflare Pages Functions and Cloudflare Workers. HXX is a Vercel Node serverless project, so those entrypoints are not copied as deployable functions.

The following concepts were adapted into Node-compatible HXX files:
- Provider IDs and fixed HTTPS hostname/path allowlists.
- Separate provider-level and per-video rights approvals.
- Read-only catalog metadata API with pagination and bounded search.
- Timeout, redirect rejection, response validation and private no-store headers.
- Metadata-only response contract; playback URLs are never exposed by the new provider endpoint.

Not ported:
- Cloudflare D1/KV/R2 bindings, Cache API, Worker routes, Telegram Worker admin/session endpoints and the Cloudflare CMS preview.
- Supabase-backed Telegram importer and upload/storage workflows.
- Any Worker deployment, domain, DNS or production resource changes.

The existing HXX Telegram Hub endpoint `/api/videos` remains unchanged. New provider endpoints are isolated at `/api/providers` and `/api/provider-videos`.
