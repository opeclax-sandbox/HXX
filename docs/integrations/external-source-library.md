# HXX external source integration register

## HXX invariants
- Supabase Auth, admin claims, catalog rights checks, age/consent review, publication gates, and playback authorization remain authoritative.
- Third-party sources cannot publish videos or grant playback rights.
- Store metadata and cover references only unless rights and license are verified.
- No authenticated-page scraping, cookie/token extraction, DRM/paywall bypass, or leaked proxy credentials.
- Review upstream code and embedded assets separately. Isolate third-party code behind adapters.

## Candidate inventory

| Repository | HXX use | Disposition |
|---|---|---|
| zskbot/tvbox (own) | Multi-source → line → site; cross-source search; per-line history | Design reference; implement HXX-owned source registry |
| bobyang3/tvbox (own/py) | Python TVBox source/config concepts | Inspect modules before reuse |
| websitexcode/51cgfun | Unknown | README only points to external viewing page |
| websitexcode/g0v-hackmd-archive | Document archive/search | Selective metadata indexing; per-document rights review |
| websitexcode/tracker-radar-wiki | Tracker/privacy intelligence | CC BY-NC-SA 4.0; attribution and share-alike obligations |
| websitexcode/FiltersRegistry | Filter lists | LGPL-3.0; review individual lists; no automatic patch application |
| websitexcode/vivi (patch-1) | Unknown | Supplied ref did not resolve for README |
| websitexcode/V2Ray-SiteDAT | Domain routing data | Reference only; do not import proxy credentials |
| Velclaw/clipviet.live source-review doc | Source review policy | A URL is not proof of playback rights |
| websitexcode/DACS1-maáter | Unknown | GitHub 404 |
| websitexcode/video-player | Player examples | README lists Video.js, VCPlayer, JW Player, Flowplayer, Radiant Media Player; keep HXX player until tested |
| k1no1502/C2SE.67-Goodwill-VietNam-V2 | Unknown | Inspect code/license/security before reuse |
| magicoflolis/Magic-PH | Adult-site userscript/downloader | MIT. Upstream README warns that downloading violates policies of multiple supported sites; pages.md marks several sites In Violation. Do not port downloader or bypass controls. HXX connector limited to official API or written authorization, age-gated metadata, and HXX rights/consent checks. |
| 0xjax/Ad-J | Mobile ad-filter rules | Review provenance and compatibility; no automatic injection |
| fghfghfghffghfgh/snpranto | Unknown | README has no technical description |
| duduskying/1003 | VLESS/proxy configuration | Contains connection credentials; do not import, expose, or distribute |
| teddyhubdev/diepvy | Unknown | README fetch unresolved |
| wizardforcel/think-dast-zh | Data structures documentation | CC BY-NC-SA 4.0; preserve attribution and license conditions |
| javanf/todo-liít | Unknown | GitHub 404 |

## Implementation stages
1. Add source register and admin navigation.
2. Build HXX-owned source records: source_id, repository_url, category, adapter_type, license, review_status, enabled, last_checked_at, notes.
3. Implement TVBox-style source grouping/search as HXX-native features. Only add endpoints supplied by the user or officially documented by providers.
4. Index document metadata separately; preserve origin, author, license and checksum.
5. Add filter review and opt-in controls; do not mutate player runtime automatically.
6. Test player adapters against authorized sample assets; no production player replacement before parity/security tests.
7. Magic-PH compatibility requires official provider API or documented permission. Do not implement upstream downloader paths that the repository itself says violate site policies.
8. Run unit, auth, RLS, rights, age/consent, playback and regression tests before production rollout.

## Gaps
- DACS1-maáter and javanf/todo-liít returned GitHub 404.
- vivi and diepvy README retrieval did not resolve at supplied/default refs.
- g0v-hackmd-archive has no root LICENSE at inspected ref; document-level rights remain unverified.
- video-player README did not identify a repository-level license; copying its code is not approved.
