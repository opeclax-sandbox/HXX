import { appleCmsDetail } from "../lib/applecms-provider-extended.js";
export default async function handler(req, res) {
  if (req.method !== "GET") { res.setHeader("Allow", "GET"); return res.status(405).json({ success: false, error: "Method not allowed" }); }
  const sourceId = typeof req.query.sourceId === "string" ? req.query.sourceId : "";
  const videoId = typeof req.query.id === "string" ? req.query.id : "";
  try { const video = await appleCmsDetail(process.env, sourceId, videoId); res.setHeader("Cache-Control", "private, no-store"); return res.status(200).json({ success: true, video, playbackAvailable: false }); }
  catch (error) { return res.status(error.status || 502).json({ success: false, error: error.message, code: error.code || "PROVIDER_ERROR" }); }
}