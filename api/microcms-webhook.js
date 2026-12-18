import crypto from "node:crypto";
import { invalidateByTag } from "@vercel/functions";

export const config = {
  api: { bodyParser: false },
};

async function readRawBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 256 * 1024) throw new Error("Payload too large");
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

function validSignature(rawBody, signature, secret) {
  if (!signature || !secret) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const actualBuffer = Buffer.from(String(signature), "utf8");
  const expectedBuffer = Buffer.from(expected, "utf8");
  return actualBuffer.length === expectedBuffer.length &&
    crypto.timingSafeEqual(actualBuffer, expectedBuffer);
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const secret = process.env.MICROCMS_WEBHOOK_SECRET;
  if (!secret) return res.status(503).json({ error: "Webhook chưa được cấu hình." });

  let rawBody;
  try {
    rawBody = await readRawBody(req);
  } catch {
    return res.status(413).json({ error: "Webhook payload quá lớn." });
  }

  if (!validSignature(rawBody, req.headers["x-microcms-signature"], secret)) {
    return res.status(401).json({ error: "Webhook signature không hợp lệ." });
  }

  let event;
  try {
    event = JSON.parse(rawBody.toString("utf8"));
  } catch {
    return res.status(400).json({ error: "Webhook payload không hợp lệ." });
  }

  // Treat webhook as an invalidation signal only; never trust its content as publication authority.
  try {
    await invalidateByTag("hxx-microcms-content");
  } catch {
    return res.status(503).json({ error: "Webhook đã xác thực nhưng không thể vô hiệu hóa cache. Hãy thử gửi lại." });
  }
  res.setHeader("Cache-Control", "no-store");
  return res.status(202).json({
    accepted: true,
    api: typeof event.api === "string" ? event.api : null,
    contentId: typeof event.id === "string" ? event.id : null,
    message: "Cache tag invalidated across Vercel cache layers.",
  });
}
