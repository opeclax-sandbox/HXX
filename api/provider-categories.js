import { appleCmsCategories } from "../lib/applecms-provider-extended.js";
export default async function handler(req, res) {
  if (req.method !== "GET") { res.setHeader("Allow", "GET"); return res.status(405).json({ success: false, error: "Method not allowed" }); }
  const sourceId = typeof req.query.sourceId === "string" ? req.query.sourceId : "";
  try { const result = await appleCmsCategories(process.env, sourceId); res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600"); return res.status(200).json({ success: true, ...result }); }
  catch (error) { res.setHeader("Cache-Control", "no-store"); return res.status(error.status || 502).json({ success: false, error: error.message, code: error.code || "PROVIDER_ERROR" }); }
}