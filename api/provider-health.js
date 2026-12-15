import { appleCmsHealth } from "../lib/applecms-provider-extended.js";
export default async function handler(req, res) {
  if (req.method !== "GET") { res.setHeader("Allow", "GET"); return res.status(405).json({ success: false, error: "Method not allowed" }); }
  const probe = req.query.probe !== "false";
  const providers = await appleCmsHealth(process.env, { probe });
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  return res.status(200).json({ success: true, checkedAt: new Date().toISOString(), providers,
    failoverPolicy: "Try next approved provider only on upstream error; never fail over on a valid empty result.",
    playbackEnabled: false });
}