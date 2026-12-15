import test from "node:test";
import assert from "node:assert/strict";
import { getHxxSourceRegistry, HXX_SOURCE_COUNT } from "../lib/hxx-source-registry.js";

test("registry contains every registered source and keeps metadata and playback disabled", async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url: String(url), options });
    return new Response(null, { status: 200 });
  };
  try {
    const sources = await getHxxSourceRegistry({}, { checkConnections: true });
    assert.equal(HXX_SOURCE_COUNT, 18);
    assert.equal(sources.length, 18);
    assert.equal(requests.length, 18);
    assert.ok(requests.every(item => item.options.method === "HEAD"));
    assert.ok(sources.every(item => item.metadataEnabled === false && item.playbackEnabled === false));
    assert.ok(sources.every(item => item.connection === "REACHABLE"));
    assert.equal(sources.filter(item => item.type === "applecms_api").length, 5);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("registry can be listed without issuing network requests", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error("network must not be called"); };
  try {
    const sources = await getHxxSourceRegistry({}, { checkConnections: false });
    assert.equal(sources.length, 18);
    assert.ok(sources.every(item => item.connection === "NOT_CHECKED"));
  } finally {
    globalThis.fetch = originalFetch;
  }
});
