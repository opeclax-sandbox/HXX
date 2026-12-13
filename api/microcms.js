import { getCache } from "@vercel/functions";

const ALLOWED_ENDPOINTS = new Set([
  "site-settings",
  "banners",
  "categories",
  "editorial-pages",
  "featured-sections",
]);
const MAX_LIMIT = 50;
const CACHE_TAG = "hxx-microcms-content";
const CACHE_TTL_SECONDS = 30;

function sendError(res, status, error) {
  res.setHeader("Cache-Control", "no-store");
  return res.status(status).json({ error });
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendError(res, 405, "Method not allowed");
  }

  const domain = String(process.env.MICROCMS_SERVICE_DOMAIN || "")
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/$/, "");
  const apiKey = process.env.MICROCMS_API_KEY;

  if (!domain || !/^[a-z0-9-]+\.microcms\.io$/i.test(domain) || !apiKey) {
    return sendError(res, 503, "microCMS chưa được cấu hình trên môi trường Vercel này.");
  }

  const endpoint = String(req.query.endpoint || "");
  if (!ALLOWED_ENDPOINTS.has(endpoint)) {
    return sendError(res, 400, "Endpoint microCMS không được cho phép.");
  }

  const params = new URLSearchParams();
  const limit = Math.min(MAX_LIMIT, Math.max(1, Number.parseInt(req.query.limit || "20", 10) || 20));
  params.set("limit", String(limit));
  if (endpoint !== "site-settings") {
    const offset = Math.max(0, Number.parseInt(req.query.offset || "0", 10) || 0);
    params.set("offset", String(offset));
  }
  for (const key of ["orders", "fields", "q", "filters", "depth"]) {
    const value = req.query[key];
    if (typeof value === "string" && value.length <= 500) params.set(key, value);
  }

  const url = endpoint === "site-settings"
    ? `https://${domain}/api/v1/site-settings`
    : `https://${domain}/api/v1/${endpoint}?${params.toString()}`;
  const cacheKey = url;
  const cache = getCache({ namespace: "hxx-microcms" });
  try {
    const cached = await cache.get(cacheKey);
    if (cached) {
      res.setHeader("Vercel-CDN-Cache-Control", "public, s-maxage=30, stale-while-revalidate=60");
      res.setHeader("Vercel-Cache-Tag", CACHE_TAG);
      res.setHeader("X-HXX-Content-Cache", "HIT");
      return res.status(200).json(cached);
    }
  } catch {
    // Cache is an optimization; fall through to microCMS when unavailable.
  }

  try {
    const upstream = await fetch(url, {
      method: "GET",
      headers: {
        "X-MICROCMS-API-KEY": apiKey,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(10000),
    });
    const raw = await upstream.text();
    let payload;
    try {
      payload = JSON.parse(raw);
    } catch {
      return sendError(res, 502, "microCMS trả về dữ liệu không phải JSON.");
    }
    if (!upstream.ok) {
      return sendError(res, upstream.status >= 500 ? 502 : upstream.status,
        payload?.message || "Không thể lấy nội dung từ microCMS.");
    }

    try {
      await cache.set(cacheKey, payload, { ttl: CACHE_TTL_SECONDS, tags: [CACHE_TAG] });
    } catch {
      // A cache outage must not prevent editorial content from being served.
    }
    res.setHeader("Vercel-CDN-Cache-Control", "public, s-maxage=30, stale-while-revalidate=60");
    res.setHeader("Vercel-Cache-Tag", CACHE_TAG);
    res.setHeader("X-HXX-Content-Cache", "MISS");
    return res.status(200).json(payload);
  } catch {
    return sendError(res, 502, "Không kết nối được microCMS.");
  }
}
