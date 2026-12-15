# HXX optional video-list metadata crawler

Adapted from ClipViet.live's Apify actor under its MIT license; see `THIRD_PARTY_NOTICES.md`.

This actor discovers public page URLs and title hints only. It does not resolve media URLs, download videos, extract HLS manifests, bypass authentication, or publish catalog entries. Every output is marked `rightsStatus: PENDING`.

## Safety controls
- HTTPS start URLs only.
- Exact hostname allowlist; same-origin pagination only.
- Fetches and obeys robots.txt; fails closed if robots.txt cannot be fetched or parsed.
- Bounded page and request counts; concurrency is limited.
- Candidate URLs are not proof that a page contains a video or that content may be republished.
- Results must pass independent source, ownership, adult-age, consent, territory, expiry and takedown review before any catalog publication.

## Run separately on Apify
This directory is not part of Vercel's serverless runtime. Deploy it as a separate Apify Actor only after reviewing the target site's terms and robots.txt. Do not add Apify API tokens to GitHub. Supply explicit operator-approved HTTPS `startUrls`, `allowedDomains`, `maxPages` and `maxRequestsPerCrawl`.

Example input:

```json
{
  "startUrls": [{"url": "https://example.org/videos/"}],
  "allowedDomains": ["example.org"],
  "maxPages": 2,
  "maxRequestsPerCrawl": 20
}
```

The sample domain is illustrative only. Do not use sites or content without permission.
