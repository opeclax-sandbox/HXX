import { listApprovedAppleCmsVideos } from "../lib/applecms-provider.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const sourceId = typeof req.query.sourceId === "string" ? req.query.sourceId : "";
  const rawPage = typeof req.query.page === "string" ? req.query.page : "1";
  const rawLimit = typeof req.query.limit === "string" ? req.query.limit : "20";
  const keyword = typeof req.query.keyword === "string" ? req.query.keyword.trim().slice(0, 100) : "";
  const categoryId = typeof req.query.categoryId === "string" ? req.query.categoryId.trim().slice(0, 40) : "";
  if (!/^[0-9]+$/.test(rawPage) || !/^[0-9]+$/.test(rawLimit)) return res.status(400).json({ success: false, error: "Invalid pagination." });
  const page = Number(rawPage), limit = Number(rawLimit);
  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
    return res.status(400).json({ success: false, error: "Page must be positive and limit must be between 1 and 100." });
  }
  try {
    const result = await listApprovedAppleCmsVideos(process.env, sourceId, { page, limit, keyword, categoryId });
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    const status = Number.isInteger(error.status) ? error.status : 502;
    res.setHeader("Cache-Control", "private, no-store");
    return res.status(status).json({ success: false, error: error.message, code: error.code || "PROVIDER_ERROR" });
  }
}
