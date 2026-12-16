import { getHxxSourceRegistry, HXX_SOURCE_COUNT } from "../lib/hxx-source-registry.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ success: false, error: "Method not allowed" });
  }
  const checkConnections = req.query.probe !== "false";
  const sources = await getHxxSourceRegistry(process.env, { checkConnections });
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  return res.status(200).json({
    success: true,
    checkedAt: new Date().toISOString(),
    total: HXX_SOURCE_COUNT,
    sources,
    policy: {
      checks: "HEAD only; redirects are not followed; no page scraping or media downloads",
      metadata: "Disabled until documented API access and provider-level plus per-item rights approval",
      playback: "Disabled until explicit playback rights, performer age and consent verification, and a reviewed playback integration"
    }
  });
}
