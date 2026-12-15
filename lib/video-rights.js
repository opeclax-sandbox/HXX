const PROVIDERS = {
  souavzy: { name: "Souavzy", envKey: "APPLECMS_SOUAVZY_URL", host: "api.souavzy.vip" },
  apiyutu: { name: "ApiYutu", envKey: "APPLECMS_APIYUTU_URL", host: "apiyutu.com" },
  lbapi9: { name: "LBApi9", envKey: "APPLECMS_LBAPI9_URL", host: "lbapi9.com" },
  slapibf: { name: "Slapibf", envKey: "APPLECMS_SLAPIBF_URL", host: "slapibf.com" },
  jipinvip1: { name: "JipinVIP1", envKey: "APPLECMS_JIPINVIP1_URL", host: "jipinvip1.com" }
};
const object = raw => { try { const value = JSON.parse(raw || "{}"); return value && typeof value === "object" && !Array.isArray(value) ? value : {}; } catch { return {}; } };
const text = (v, max = 500) => typeof v === "string" ? v.trim().slice(0, max) : "";
export function safeHttpsUrl(value) {
  try {
    const u = new URL(String(value || ""));
    return u.protocol === "https:" && !u.username && !u.password && !u.port && !u.hash &&
      u.hostname.includes(".") && u.hostname !== "localhost" && !u.hostname.endsWith(".local") &&
      !/^\d{1,3}(\.\d{1,3}){3}$/.test(u.hostname);
  } catch { return false; }
}
const future = value => Number.isFinite(Date.parse(value || "")) && Date.parse(value) > Date.now();
const regionOk = value => Array.isArray(value) && (value.includes("VN") || value.includes("GLOBAL"));
export function providerRightsStatus(env, id) {
  const spec = PROVIDERS[id];
  if (!spec) return { id, status: "UNKNOWN_PROVIDER", playbackEnabled: false };
  const raw = env[spec.envKey];
  let endpoint;
  try { endpoint = new URL(raw || ""); } catch {}
  const configured = Boolean(endpoint && endpoint.protocol === "https:" && endpoint.hostname === spec.host &&
    endpoint.pathname === "/api.php/provide/vod/" && !endpoint.username && !endpoint.password && !endpoint.port && !endpoint.search && !endpoint.hash);
  const rights = object(env.VIDEO_PROVIDER_RIGHTS_JSON)[id] || {};
  const baseApproved = rights.approved === true && rights.enabled === true && text(rights.rightsHolder) &&
    text(rights.licenseReference) && safeHttpsUrl(rights.evidenceUrl) && safeHttpsUrl(rights.documentationUrl) &&
    future(rights.expiresAt) && regionOk(rights.regions);
  const streamingApproved = baseApproved && rights.streamingApproved === true &&
    text(rights.streamingRightsReference) && safeHttpsUrl(rights.streamingEvidenceUrl) &&
    ["metadata_and_stream", "stream"].includes(rights.playbackMode);
  return { id, name: spec.name, configured, rightsApproved: baseApproved,
    streamingApproved, status: !configured ? "NOT_CONFIGURED" : !baseApproved ? "PENDING_RIGHTS" : streamingApproved ? "STREAM_APPROVED" : "METADATA_ONLY",
    playbackEnabled: false };
}
export function videoRightsApproved(env, providerId, videoId, rights) {
  return rights?.providerId === providerId && String(rights.sourceContentId || "") === String(videoId) &&
    rights.approved === true && rights.enabled === true && text(rights.rightsHolder) &&
    text(rights.licenseReference) && text(rights.creator) && safeHttpsUrl(rights.sourceUrl) &&
    safeHttpsUrl(rights.evidenceUrl) && future(rights.expiresAt) &&
    rights.sourceVerified === true && rights.ownershipVerified === true &&
    rights.performerAgeVerified === true && rights.performerConsentVerified === true &&
    Array.isArray(rights.permittedUses) && rights.permittedUses.includes("metadata_only") &&
    regionOk(rights.regions);
}
export function streamingRightsApproved(env, providerId, videoId) {
  const provider = providerRightsStatus(env, providerId);
  const records = object(env.VIDEO_VIDEO_RIGHTS_JSON);
  const rights = records[providerId + ":" + videoId] || records[videoId];
  return provider.streamingApproved && videoRightsApproved(env, providerId, videoId, rights) &&
    rights.streamingApproved === true && rights.permittedUses.includes("stream") &&
    text(rights.streamingRightsReference) && safeHttpsUrl(rights.streamingEvidenceUrl);
}
export function getProviderSpec(id) { return PROVIDERS[id] || null; }
