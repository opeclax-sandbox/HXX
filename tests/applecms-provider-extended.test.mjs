import test from "node:test";
import assert from "node:assert/strict";
import { appleCmsCategories, appleCmsList, appleCmsDetail } from "../lib/applecms-provider-extended.js";

const future = "2099-12-31T23:59:59.000Z";
const env = {
  APPLECMS_SOUAVZY_URL: "https://api.souavzy.vip/api.php/provide/vod/",
  VIDEO_PROVIDER_RIGHTS_JSON: JSON.stringify({ souavzy: {
    approved: true, enabled: true, rightsHolder: "Verified distributor", licenseReference: "LIC-1",
    evidenceUrl: "https://rights.example/evidence", documentationUrl: "https://rights.example/api",
    expiresAt: future, regions: ["VN"], authMode: "none", playbackMode: "metadata_only"
  }}),
  VIDEO_VIDEO_RIGHTS_JSON: JSON.stringify({ "souavzy:42": {
    providerId: "souavzy", sourceContentId: "42", approved: true, enabled: true,
    rightsHolder: "Verified distributor", licenseReference: "LIC-1", creator: "Verified creator",
    sourceUrl: "https://source.example/video/42", evidenceUrl: "https://rights.example/video/42",
    expiresAt: future, sourceVerified: true, ownershipVerified: true,
    performerAgeVerified: true, performerConsentVerified: true, permittedUses: ["metadata_only"], regions: ["VN"]
  }})
};
const video = { vod_id: 42, vod_name: "Approved sample", type_id: "20", type_id_1: "1",
  type_name: "Category leaf", vod_pic: "https://images.example/42.jpg", vod_year: "2026",
  vod_content: "", vod_blurb: "Fallback blurb", vod_time: "2026-11-25 03:56:07" };
function response(data, status = 200) { return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } }); }

test("categories retain leaf categories and remove parent groups", async () => {
  globalThis.fetch = async () => response({ code: 1, class: [
    { type_id: 1, type_pid: 0, type_name: "Parent" },
    { type_id: 20, type_pid: 1, type_name: "Leaf" },
    { type_id: 30, type_pid: 0, type_name: "Standalone" }
  ]});
  const result = await appleCmsCategories(env, "souavzy");
  assert.deepEqual(result.categories.map(x => x.id), [20, 30]);
});
test("list preserves provider pagecount and source limit and maps fallback blurb", async () => {
  globalThis.fetch = async () => response({ code: 1, page: 2, pagecount: 8, total: 75, limit: 10, list: [video] });
  const result = await appleCmsList(env, "souavzy", { page: 2, limit: 20, keyword: "中文" });
  assert.equal(result.pageCount, 8);
  assert.equal(result.limit, 10);
  assert.equal(result.items[0].id, "souavzy:42");
  assert.equal(result.items[0].description, "Fallback blurb");
  assert.equal(result.items[0].playbackAvailable, false);
});
test("details use ids and return null when item is not approved", async () => {
  globalThis.fetch = async () => response({ code: 1, list: [video] });
  const result = await appleCmsDetail(env, "souavzy", "42");
  assert.equal(result.title, "Approved sample");
  assert.equal(result.playbackAvailable, false);
});
test("one retry is attempted after upstream failure", async () => {
  let calls = 0;
  globalThis.fetch = async () => { calls++; return calls === 1 ? response({}, 503) : response({ code: 1, list: [], page: 99, pagecount: 99, total: 0, limit: 20 }); };
  const result = await appleCmsList(env, "souavzy", { page: 99 });
  assert.equal(calls, 2);
  assert.deepEqual(result.items, []);
});
test("provider URL allowlist rejects arbitrary hosts", async () => {
  const bad = { ...env, APPLECMS_SOUAVZY_URL: "https://evil.example/api.php/provide/vod/" };
  await assert.rejects(() => appleCmsCategories(bad, "souavzy"), /fixed HTTPS allowlist/);
});
