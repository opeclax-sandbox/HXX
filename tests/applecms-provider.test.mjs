import test from "node:test";
import assert from "node:assert/strict";
import { listAppleCmsProviderStatuses, listApprovedAppleCmsVideos } from "../lib/applecms-provider.js";

test("AppleCMS providers are disabled when no endpoints or rights records exist", () => {
  const statuses = listAppleCmsProviderStatuses({});
  assert.equal(statuses.length, 5);
  assert.ok(statuses.every(item => item.status === "NOT_CONFIGURED"));
  assert.ok(statuses.every(item => item.playbackEnabled === false));
});

test("unknown provider IDs are rejected", async () => {
  await assert.rejects(
    () => listApprovedAppleCmsVideos({}, "not-a-provider"),
    error => error.status === 404 && error.code === "UNKNOWN_PROVIDER"
  );
});

test("configured provider remains blocked without provider-level rights approval", async () => {
  const env = { APPLECMS_SOUAVZY_URL: "https://api.souavzy.vip/api.php/provide/vod/" };
  await assert.rejects(
    () => listApprovedAppleCmsVideos(env, "souavzy"),
    error => error.status === 403 && error.code === "PROVIDER_RIGHTS_PENDING"
  );
});

test("provider endpoint host and path are fixed and validated", async () => {
  const env = {
    APPLECMS_SOUAVZY_URL: "https://attacker.example/api.php/provide/vod/",
    VIDEO_PROVIDER_RIGHTS_JSON: JSON.stringify({ souavzy: { approved: true, enabled: true } })
  };
  const status = listAppleCmsProviderStatuses(env).find(item => item.id === "souavzy");
  assert.equal(status.configured, false);
  assert.equal(status.status, "NOT_CONFIGURED");
});
