# AppleCMS adapter test and rollout guide

## Isolated UI

Open `/provider-lab.html` on a deployed HXX preview. The production homepage and Telegram Hub catalog are unchanged.

## API routes

- `GET /api/providers`: provider configuration and rights status.
- `GET /api/provider-health`: probes only configured providers whose provider-level metadata approval is valid.
- `GET /api/provider-categories?sourceId=souavzy`: AppleCMS `ac=list`, filtered to non-root leaf categories.
- `GET /api/provider-videos?sourceId=souavzy&page=1&limit=20&keyword=...&categoryId=...`: AppleCMS `ac=detail` listing and search.
- `GET /api/provider-detail?sourceId=souavzy&id=123`: AppleCMS `ac=detail&ids=123`.

## Server-side configuration

Set source URLs only in private Vercel environment variables. Accepted host/path pairs are fixed in the adapter:
- `APPLECMS_SOUAVZY_URL=https://api.souavzy.vip/api.php/provide/vod/`
- `APPLECMS_APIYUTU_URL=https://apiyutu.com/api.php/provide/vod/`
- `APPLECMS_LBAPI9_URL=https://lbapi9.com/api.php/provide/vod/`
- `APPLECMS_SLAPIBF_URL=https://slapibf.com/api.php/provide/vod/`
- `APPLECMS_JIPINVIP1_URL=https://jipinvip1.com/api.php/provide/vod/`

No provider is enabled by setting a URL alone. A current provider-level approval and per-video approval record are required. The current adapter permits metadata only; it never returns `vod_play_url` or enables playback.

## Tests

Unit tests: `node --experimental-default-type=module --test tests/*.test.mjs`

Browser tests (desktop Chromium and iPhone 13 viewport emulation): install Playwright and Chromium, then run `node --experimental-default-type=module tests/provider-lab.browser.mjs`.

A successful iPhone viewport emulation is not a substitute for testing on a physical iPhone with Safari. HLS playback must only be tested with authorized playback URLs after the rights gate has been extended and reviewed.

## Operational limitations

The health endpoint is an on-demand probe. A six-hour scheduled monitor is not configured because the current Vercel deployment is protected by SSO and no authorized monitoring credential is configured. The UI failover tries the next already-approved provider only for upstream failures; an empty search/category result is treated as a valid response.
