import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });

async function requireAdmin(req: Request) {
  const authorization = req.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return null;
  const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: ANON_KEY, Authorization: authorization },
  });
  if (!response.ok) return null;
  const user = await response.json();
  const meta = user.app_metadata ?? {};
  return meta.role === "admin" || (Array.isArray(meta.roles) && meta.roles.includes("admin")) ? user : null;
}

async function rest(path: string, init: RequestInit = {}) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  const raw = await response.text();
  let data: any = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = { message: raw }; }
  if (!response.ok) throw new Error(data?.message ?? data?.hint ?? `Database HTTP ${response.status}`);
  return { data, response };
}

function validHttps(value: unknown) {
  try { const url = new URL(String(value ?? "")); return url.protocol === "https:" && !!url.hostname; }
  catch { return false; }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (!SUPABASE_URL || !SERVICE_KEY || !ANON_KEY) return json({ error: "Supabase function secrets are incomplete." }, 503);
  const user = await requireAdmin(req);
  if (!user) return json({ error: "Đăng nhập bằng tài khoản HXX có app_metadata.role=admin." }, 403);

  try {
    if (req.method === "GET") {
      const url = new URL(req.url);
      const offset = Math.max(0, Math.min(100000, Number(url.searchParams.get("offset") ?? 0) || 0));
      const limit = 50;
      const result = await rest(
        `hxx_source_catalog?select=id,title,description,category,duration_seconds,poster_url,rights_holder,license_reference,rights_evidence_url,rights_expires_at,performer_age_verified,performer_consent_verified,created_at&source_id=eq.telegram-hub&rights_status=eq.pending_review&order=created_at.desc&limit=${limit}`,
        { headers: { Prefer: "count=exact", Range: `${offset}-${offset + limit - 1}` } },
      );
      const range = result.response.headers.get("content-range") ?? "";
      const total = Number(range.match(/\/(\d+)$/)?.[1] ?? result.data?.length ?? 0);
      return json({ items: result.data ?? [], offset, limit, total, has_more: offset + (result.data ?? []).length < total });
    }

    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
    const body = await req.json().catch(() => ({}));
    const id = String(body.id ?? "");
    const decision = String(body.decision ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "Mã video không hợp lệ." }, 400);

    const found = await rest(`hxx_source_catalog?select=id,metadata&source_id=eq.telegram-hub&id=eq.${encodeURIComponent(id)}&rights_status=eq.pending_review&limit=1`);
    const item = found.data?.[0];
    if (!item) return json({ error: "Video không còn ở hàng chờ hoặc không tồn tại." }, 404);

    const now = new Date().toISOString();
    if (decision === "reject") {
      await rest(`hxx_source_catalog?id=eq.${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({
          rights_status: "rejected", publication_status: "hidden", playback_url: null,
          reviewed_at: now, reviewed_by: user.id, updated_at: now,
        }),
      });
      return json({ ok: true, id, decision });
    }

    if (decision !== "metadata" && decision !== "stream") return json({ error: "Quyết định không hợp lệ." }, 400);
    const rightsHolder = String(body.rights_holder ?? "").trim().slice(0, 240);
    const licenseReference = String(body.license_reference ?? "").trim().slice(0, 240);
    const evidenceUrl = String(body.rights_evidence_url ?? "").trim();
    if (!rightsHolder || !licenseReference || !validHttps(evidenceUrl) ||
        body.performer_age_verified !== true || body.performer_consent_verified !== true) {
      return json({ error: "Cần chủ sở hữu quyền, giấy phép, bằng chứng HTTPS và xác minh tuổi/đồng thuận trước khi xuất bản." }, 400);
    }

    let expiresAt: string | null = null;
    if (body.rights_expires_at) {
      const expiry = new Date(String(body.rights_expires_at));
      if (!Number.isFinite(expiry.getTime()) || expiry.getTime() <= Date.now()) {
        return json({ error: "Ngày hết hạn quyền không hợp lệ hoặc đã qua." }, 400);
      }
      expiresAt = expiry.toISOString();
    }
    const fileId = String(item.metadata?.telegram_file_id ?? "");
    if (decision === "stream" && !fileId) return json({ error: "Không có Telegram file ID để tạo nguồn phát." }, 400);

    const patch: Record<string, unknown> = {
      rights_status: decision === "stream" ? "approved_stream" : "approved_metadata",
      publication_status: "published",
      playback_url: decision === "stream" ? `${SUPABASE_URL}/functions/v1/hxx-playback?id=${encodeURIComponent(id)}` : null,
      rights_holder: rightsHolder,
      license_reference: licenseReference,
      rights_evidence_url: evidenceUrl,
      rights_expires_at: expiresAt,
      performer_age_verified: true,
      performer_consent_verified: true,
      reviewed_at: now,
      reviewed_by: user.id,
      updated_at: now,
    };
    if (body.title !== undefined) patch.title = String(body.title).trim().slice(0, 500);
    if (body.description !== undefined) patch.description = String(body.description).trim().slice(0, 10000);
    if (body.category !== undefined) patch.category = String(body.category).trim().slice(0, 120) || "Khác";

    await rest(`hxx_source_catalog?id=eq.${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(patch),
    });
    return json({ ok: true, id, decision });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Lỗi máy chủ." }, 500);
  }
});
