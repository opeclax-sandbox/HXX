import test from "node:test";
import assert from "node:assert/strict";
import { providerRightsStatus, streamingRightsApproved, safeHttpsUrl } from "../lib/video-rights.js";

const provider = {
  approved: true, enabled: true, rightsHolder: "Rights Holder", licenseReference: "LIC-001",
  evidenceUrl: "https://rights.example/evidence", documentationUrl: "https://rights.example/docs",
  expiresAt: "2099-01-01T00:00:00Z", regions: ["VN"], streamingApproved: true,
  streamingRightsReference: "STREAM-001", streamingEvidenceUrl: "https://rights.example/stream",
  playbackMode: "metadata_and_stream"
};
const video = {
  providerId: "souavzy", sourceContentId: "123", approved: true, enabled: true,
  rightsHolder: "Rights Holder", licenseReference: "LIC-001", creator: "Creator",
  sourceUrl: "https://api.souavzy.vip/video/123", evidenceUrl: "https://rights.example/video/123",
  expiresAt: "2099-01-01T00:00:00Z", sourceVerified: true, ownershipVerified: true,
  performerAgeVerified: true, performerConsentVerified: true, regions: ["VN"],
  permittedUses: ["metadata_only", "stream"], streamingApproved: true,
  streamingRightsReference: "STREAM-VID-123", streamingEvidenceUrl: "https://rights.example/video-stream/123"
};
const env = {
  APPLECMS_SOUAVZY_URL: "https://api.souavzy.vip/api.php/provide/vod/",
  VIDEO_PROVIDER_RIGHTS_JSON: JSON.stringify({ souavzy: provider }),
  VIDEO_VIDEO_RIGHTS_JSON: JSON.stringify({ "souavzy:123": video })
};
test("all five providers remain pending without rights evidence", () => {
  const statuses = ["souavzy","apiyutu","lbapi9","slapibf","jipinvip1"].map(id => providerRightsStatus({}, id));
  assert.ok(statuses.every(s => !s.streamingApproved && !s.playbackEnabled));
});
test("streaming requires both provider and per-video streaming approval", () => {
  assert.equal(streamingRightsApproved(env, "souavzy", "123"), true);
  const metadataOnly = { ...env, VIDEO_VIDEO_RIGHTS_JSON: JSON.stringify({ "souavzy:123": { ...video, permittedUses: ["metadata_only"], streamingApproved: false } }) };
  assert.equal(streamingRightsApproved(metadataOnly, "souavzy", "123"), false);
});
test("rejects unsafe or non-HTTPS media URLs", () => {
  assert.equal(safeHttpsUrl("https://cdn.example/video.mp4"), true);
  assert.equal(safeHttpsUrl("http://cdn.example/video.mp4"), false);
  assert.equal(safeHttpsUrl("https://user:pass@cdn.example/video.mp4"), false);
  assert.equal(safeHttpsUrl("https://127.0.0.1/video.mp4"), false);
});
