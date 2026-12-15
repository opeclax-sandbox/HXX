# HXX sitemap source integration

Primary source: `https://3lg7zcu3.garymorgan3490.icu/sitemap.xml`

The sitemap index was checked on 2026-12-13 and returned HTTP 200. It lists 16 child sitemap documents:

- `/sitemaps/pages.xml`: 4 static/navigation URLs; excluded from video catalog ingestion.
- `/sitemaps/videos-1.xml` through `/sitemaps/videos-15.xml`: 15 video URL shards.

Live URL counts observed on 2026-12-13:

| Shard | URLs |
|---|---:|
| videos-1.xml | 9,360 |
| videos-2.xml | 9,920 |
| videos-3.xml | 9,950 |
| videos-4.xml | 9,988 |
| videos-5.xml | 9,988 |
| videos-6.xml | 9,905 |
| videos-7.xml | 9,996 |
| videos-8.xml | 9,994 |
| videos-9.xml | 9,999 |
| videos-10.xml | 9,999 |
| videos-11.xml | 9,993 |
| videos-12.xml | 9,996 |
| videos-13.xml | 9,999 |
| videos-14.xml | 9,949 |
| videos-15.xml | 7,058 |
| **Total** | **146,094** |

The current count differs from an earlier 146,427 snapshot by 333 URLs. The importer must treat the live XML response as authoritative each run.

## Existing ingestion components

- Supabase Edge Function: `hxx-sitemap-import` (ACTIVE v3, JWT required).
- Source ID: `external-sitemap-3lg7zcu3`.
- Target table: `public.hxx_source_catalog`.
- Job table: `public.hxx_import_jobs`.
- Unique dedup key: `source_id + external_id`.
- Batch size: 250 URLs; page metadata fetch concurrency: 24.
- Review UI: `/sitemap-review.html`.
- Import UI: `/sitemap-import.html`.

The importer reads all 15 video shards, stores title, description, poster, date, duration, view count and tags when available, and deliberately does not store video playback URLs. New records use `rights_status=pending_review` and `publication_status=hidden`. Publication requires documented rights holder, license reference, HTTPS evidence, and explicit age and consent verification. Existing Supabase catalog RPCs expose only rows satisfying these checks; stream playback remains behind the existing playback authorization API.

## Operational note

The sitemap importer UI requires a signed-in admin session whose Supabase `app_metadata` includes role `admin`. The import job is resumable and may be paused. Telegram Hub remains a separate optional source and is not required for sitemap ingestion.
