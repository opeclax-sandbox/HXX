# HXX × microCMS integration

## Boundary and source of truth

- microCMS: editorial copy, homepage banners, editorial categories/pages, featured-section labels and ordering.
- Supabase: authentication, user roles, catalog/video records, approval state, rights/consent checks and playback authorization.
- Vercel Functions: server-side microCMS proxy and signed webhook receiver.
- HXX player: continues to request playback only through the existing Supabase playback API. microCMS must never contain stream URLs, playback tokens, source URLs, private rights evidence or user records.

## Content API schema

Create the following Content APIs in the microCMS service. IDs are case-sensitive.

### 1. `site-settings` — Object API

| Field ID | Field type | Required | Notes |
|---|---|---:|---|
| `siteName` | Text | yes | Default: HXX |
| `tagline` | Text | no | Homepage subtitle |
| `announcement` | Text | no | Short public announcement |
| `logo` | Image | no | Editorial logo asset only |
| `supportUrl` | Text | no | HTTPS URL |

### 2. `banners` — List API

| Field ID | Field type | Required | Notes |
|---|---|---:|---|
| `title` | Text | yes | Banner title |
| `description` | Textarea | no | Short copy |
| `image` | Image | no | Approved artwork/poster |
| `link` | Text | no | HTTPS or relative HXX URL; validated by frontend |
| `isActive` | Boolean | yes | Only active banners are shown |
| `priority` | Number | no | Descending order |
| `startsAt` | Date | no | Optional campaign start |
| `endsAt` | Date | no | Optional campaign end |

### 3. `categories` — List API

| Field ID | Field type | Required | Notes |
|---|---|---:|---|
| `name` | Text | yes | Editorial category name |
| `slug` | Text | yes | Stable URL slug |
| `description` | Textarea | no | Editorial description |
| `image` | Image | no | Category artwork |
| `sortOrder` | Number | no | Display order |
| `isActive` | Boolean | yes | Visibility |

This API is for editorial navigation only. Existing Supabase catalog categories remain authoritative for video filtering.

### 4. `editorial-pages` — List API

| Field ID | Field type | Required | Notes |
|---|---|---:|---|
| `title` | Text | yes | Page title |
| `slug` | Text | yes | Unique slug |
| `summary` | Textarea | no | Search/list summary |
| `body` | Rich Editor | no | Editorial page body |
| `coverImage` | Image | no | Optional cover |
| `isPublished` | Boolean | yes | Explicit visibility |
| `seoTitle` | Text | no | SEO title |
| `seoDescription` | Textarea | no | SEO description |

### 5. `featured-sections` — List API

| Field ID | Field type | Required | Notes |
|---|---|---:|---|
| `title` | Text | yes | Section heading |
| `description` | Textarea | no | Short intro |
| `catalogVideoIds` | Textarea | no | Supabase catalog IDs, one per line |
| `sortOrder` | Number | no | Display order |
| `isActive` | Boolean | yes | Visibility |

Never copy playback sources or authorization flags into microCMS. The frontend must resolve catalog IDs through the existing Supabase search/catalog RPC and the existing playback API.

## Vercel environment variables

Configure as **Sensitive** server-side variables. Do not put them in HTML, public-prefixed variables, Git, or chat.

- `MICROCMS_SERVICE_DOMAIN`: service host only, e.g. `your-service.microcms.io`.
- `MICROCMS_API_KEY`: GET-only Content API key for the public editorial APIs listed above.
- `MICROCMS_WEBHOOK_SECRET`: webhook custom-notification secret.

Scope Preview first. Add Production only after Preview QA and explicit release approval. The integration must not use a Management API key or a Draft Key for public content delivery.

## Vercel endpoints

- `GET /api/microcms?endpoint=banners&limit=10&orders=-priority`
- `GET /api/microcms?endpoint=site-settings`
- `GET /api/microcms?endpoint=categories&limit=50`
- `GET /api/microcms?endpoint=editorial-pages&limit=20`
- `GET /api/microcms?endpoint=featured-sections&limit=20`
- `POST /api/microcms-webhook` — signed custom webhook only.

The proxy allowlists endpoint IDs and query parameters, caps list size, keeps the API key server-side, and stores successful GET responses in Vercel Runtime Cache with the `hxx-microcms-content` tag. CDN responses carry the same cache tag. The webhook validates `x-microcms-signature` using HMAC-SHA256 over the original raw request body, then calls Vercel `invalidateByTag` to invalidate CDN and Runtime Cache entries. A short TTL remains as a fallback.

## Webhook setup

In microCMS, add a Custom Webhook:
- URL: `https://<HXX-preview-host>/api/microcms-webhook`
- Secret: same value as `MICROCMS_WEBHOOK_SECRET`
- Events: content publish, update, delete, and API schema changes only if supported/needed.
- Do not enable draft notifications for the public website unless a separate protected preview flow is implemented.

## QA / release gates

1. Confirm the service domain and required API IDs exist.
2. Set the three secrets in Preview only.
3. Confirm proxy rejects unsupported endpoint IDs and non-GET methods.
4. Confirm no API key appears in browser source, network response, or build artifacts.
5. Confirm webhook rejects missing/invalid signatures and accepts a valid signature.
6. Confirm editorial content appears in Preview and fallback UI remains usable when microCMS is unavailable.
7. Confirm login still uses Supabase Auth.
8. Confirm unpublished, unapproved, expired, rights-ineligible, and unauthorized videos cannot play.
9. Confirm approved playback still uses the existing Supabase playback API only.
10. Inspect Vercel Preview build logs, runtime logs, headers, and smoke tests.
11. Do not merge to `main` or deploy Production until the owner approves the Preview results.
