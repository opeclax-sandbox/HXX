# Video source integration reference

This directory contains the imported ClipViet AppleCMS/MacCMS video-source adapter specification.

## Status in HXX

- This file is a technical reference only; it does not activate or connect any third-party provider.
- HXX's existing Telegram Hub integration remains unchanged.
- Do not enable a provider or publish its catalog/playback URLs until HXX has documented permission to display and stream the specific videos, thumbnails, and metadata.
- Keep provider credentials server-side. Do not expose keys in browser code or query strings.
- Keep video segment delivery direct to the authorized CDN where the provider's terms require it; do not proxy, download, or bypass access controls.
- Validate HTTPS URLs, allowed hostnames, provider responses, rate limits, and playback behavior before any Preview rollout.
- Use the existing HXX rights-approval process and retain an auditable approval record for each provider/video.

The source document contains endpoint examples and operational observations from ClipViet dated 2026-11-25. Those observations are not independently verified for HXX and may become stale.
