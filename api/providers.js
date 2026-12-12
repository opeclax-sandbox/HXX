import { listAppleCmsProviderStatuses } from "../lib/applecms-provider.js";

export default function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  return res.status(200).json({
    success: true,
    providers: listAppleCmsProviderStatuses(process.env),
    telegramHub: { id: "telegram-hub", status: "EXISTING_INTEGRATION_UNCHANGED" }
  });
}
