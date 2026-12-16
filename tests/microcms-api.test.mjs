import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { registerHooks } from "node:module";
import { Readable } from "node:stream";
import test from "node:test";

// CI loads these handlers without installing the Vercel SDK. Replace just that
// import and exercise the real handlers with local requests and responses.
const sdkUrl = "data:text/javascript," + encodeURIComponent(`
  export const sdk = { getCache() {}, invalidateByTag() {} };
  export const getCache = (...args) => sdk.getCache(...args);
  export const invalidateByTag = (...args) => sdk.invalidateByTag(...args);
`);
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "@vercel/functions") return { url: sdkUrl, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});
const { sdk } = await import(sdkUrl);
let proxy, webhook, webhookConfig;
try {
  ({ default: proxy } = await import("../api/microcms.js"));
  ({ default: webhook, config: webhookConfig } = await import("../api/microcms-webhook.js"));
} finally {
  hooks.deregister();
}

const tag = "hxx-microcms-content";
const apiKey = "test-only-api-key";
const secret = "test-only-webhook-secret";
const origin = "https://editorial.microcms.io";

function response() {
  return {
    headers: {},
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

function setEnv(t, values) {
  const previous = Object.fromEntries(Object.keys(values).map(key => [key, process.env[key]]));
  function apply(entries) {
    for (const [key, value] of Object.entries(entries)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
  t.after(() => apply(previous));
  apply(values);
}

function setupProxy(t, impl = {}) {
  setEnv(t, { MICROCMS_SERVICE_DOMAIN: " HTTPS://editorial.microcms.io/ ", MICROCMS_API_KEY: apiKey });
  const cache = { get: t.mock.fn(impl.get), set: t.mock.fn(impl.set) };
  const getCache = t.mock.method(sdk, "getCache", () => cache);
  const fetch = t.mock.method(globalThis, "fetch", impl.fetch ?? (() => {
    throw new Error("Unexpected upstream request");
  }));
  async function request(query = { endpoint: "banners" }, method = "GET") {
    return proxy({ method, query }, response());
  }
  return { request, fetch, cache, getCache };
}

function assertError(res, status) {
  assert.equal(res.statusCode, status);
  assert.equal(res.headers["cache-control"], "no-store");
  assert.equal(res.headers["vercel-cdn-cache-control"], undefined);
  assert.equal(typeof res.body.error, "string");
}

function assertCacheResponse(res, source, payload) {
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, payload);
  assert.equal(res.headers["x-hxx-content-cache"], source);
  assert.equal(res.headers["vercel-cache-tag"], tag);
  assert.equal(res.headers["vercel-cdn-cache-control"], "public, s-maxage=30, stale-while-revalidate=60");
}

test("proxy rejects disallowed methods, endpoints and configurations before cache or network access", async t => {
  const { request, getCache, fetch } = setupProxy(t);
  const denied = await request(undefined, "POST");
  assertError(denied, 405);
  assert.equal(denied.headers.allow, "GET");
  for (const query of [{}, { endpoint: "unknown" }, { endpoint: "banners/extra" }]) {
    assertError(await request(query), 400);
  }
  for (const domain of ["", "editorial.example", "editorial.microcms.io/extra"]) {
    process.env.MICROCMS_SERVICE_DOMAIN = domain;
    assertError(await request(), 503);
  }
  process.env.MICROCMS_SERVICE_DOMAIN = "editorial.microcms.io";
  delete process.env.MICROCMS_API_KEY;
  assertError(await request(), 503);
  assert.equal(getCache.mock.callCount(), 0);
  assert.equal(fetch.mock.callCount(), 0);
});

test("proxy forwards only bounded, allowlisted query parameters and caches a successful response", async t => {
  const payload = { contents: [{ title: "Editorial feature" }] };
  const { request, fetch, cache, getCache } = setupProxy(t, { fetch: () => Response.json(payload) });
  const q = "x".repeat(500);
  const filters = "title[equals]A & B";
  const res = await request({
    endpoint: "banners", limit: "51", offset: "-2", orders: "-priority",
    q, filters, fields: ["title", "description"], depth: "x".repeat(501), draftKey: "ignored",
  });
  assertCacheResponse(res, "MISS", payload);
  assert.equal(fetch.mock.callCount(), 1);
  const [url, options] = fetch.mock.calls[0].arguments;
  const upstream = new URL(url);
  assert.equal(upstream.origin, origin);
  assert.equal(upstream.pathname, "/api/v1/banners");
  assert.deepEqual(Object.fromEntries(upstream.searchParams), {
    limit: "50", offset: "0", orders: "-priority", q, filters,
  });
  assert.equal(options.method, "GET");
  assert.deepEqual(options.headers, { "X-MICROCMS-API-KEY": apiKey, Accept: "application/json" });
  assert.deepEqual(getCache.mock.calls[0].arguments, [{ namespace: "hxx-microcms" }]);
  assert.deepEqual(cache.get.mock.calls.map(call => call.arguments), [[url]]);
  assert.deepEqual(cache.set.mock.calls.map(call => call.arguments), [[url, payload, { ttl: 30, tags: [tag] }]]);
});

test("proxy serves cache hits without fetching or rewriting the entry", async t => {
  const payload = { contents: [] };
  const { request, cache, fetch } = setupProxy(t, { get: async () => payload });
  assertCacheResponse(await request({ endpoint: "site-settings", limit: "12", offset: "3", q: "unused" }), "HIT", payload);
  assertCacheResponse(await request(), "HIT", payload);
  assert.deepEqual(cache.get.mock.calls.map(call => call.arguments[0]), [
    origin + "/api/v1/site-settings",
    origin + "/api/v1/banners?limit=20&offset=0",
  ]);
  assert.equal(cache.set.mock.callCount(), 0);
  assert.equal(fetch.mock.callCount(), 0);
});

test("proxy accepts the other editorial endpoints and normalizes list pagination", async t => {
  const { request, fetch } = setupProxy(t, { fetch: () => Response.json({ contents: [] }) });
  const cases = [
    ["categories", { limit: "-1", offset: "7", depth: "2" }, { limit: "1", offset: "7", depth: "2" }],
    ["editorial-pages", { limit: "not-a-number", offset: "invalid", fields: "title,slug" },
      { limit: "20", offset: "0", fields: "title,slug" }],
    ["featured-sections", { limit: "50" }, { limit: "50", offset: "0" }],
  ];
  for (const [endpoint, input, expected] of cases) {
    assert.equal((await request({ endpoint, ...input })).statusCode, 200);
    const url = new URL(fetch.mock.calls.at(-1).arguments[0]);
    assert.equal(url.pathname, "/api/v1/" + endpoint);
    assert.deepEqual(Object.fromEntries(url.searchParams), expected);
  }
});

test("proxy fetches fresh content on every runtime cache miss during a cache outage", async t => {
  const unavailable = async () => { throw new Error("Cache unavailable"); };
  const payloads = [{ contents: [{ title: "Before update" }] }, { contents: [{ title: "After update" }] }];
  const upstream = payloads.values();
  const { request, fetch, cache } = setupProxy(t, {
    get: unavailable, set: unavailable, fetch: () => Response.json(upstream.next().value),
  });
  for (const payload of payloads) assertCacheResponse(await request(), "MISS", payload);
  assert.equal(fetch.mock.callCount(), 2);
  assert.equal(cache.get.mock.callCount(), 2);
  assert.equal(cache.set.mock.callCount(), 2);
});

test("proxy returns uncached errors for malformed upstream data, upstream errors and network failures", async t => {
  const cases = [
    [() => new Response("not JSON"), 502],
    [() => Response.json({ message: "Content unavailable" }, { status: 404 }), 404, "Content unavailable"],
    [() => Response.json({}, { status: 503 }), 502],
    [async () => { throw new Error("Network unavailable"); }, 502],
  ];
  const upstream = cases.values();
  const { request, cache } = setupProxy(t, { fetch: () => upstream.next().value[0]() });
  for (const [, status, message] of cases) {
    const res = await request();
    assertError(res, status);
    if (message) assert.equal(res.body.error, message);
  }
  assert.equal(cache.set.mock.callCount(), 0);
});

function setupWebhook(t, invalidate = async () => {}) {
  setEnv(t, { MICROCMS_WEBHOOK_SECRET: secret });
  const invalidateByTag = t.mock.method(sdk, "invalidateByTag", invalidate);
  function sign(body) {
    return createHmac("sha256", secret).update(body).digest("hex");
  }
  function request(chunks, signature, method = "POST") {
    const req = Object.assign(Readable.from(chunks), {
      method,
      headers: signature === undefined ? {} : { "x-microcms-signature": signature },
    });
    return webhook(req, response());
  }
  return { request, sign, invalidateByTag };
}

test("webhook verifies the original bytes across stream chunks and invalidates the shared tag", async t => {
  const { request, sign, invalidateByTag } = setupWebhook(t);
  const body = Buffer.from('{ "api": "banners", "id": "é", "status": "updated" }\n');
  const split = body.indexOf(Buffer.from("é")) + 1;
  assert.equal(webhookConfig.api.bodyParser, false);
  const res = await request([body.subarray(0, split), body.subarray(split)], sign(body));
  assert.equal(res.statusCode, 202);
  assert.equal(res.headers["cache-control"], "no-store");
  assert.deepEqual(
    { accepted: res.body.accepted, api: res.body.api, contentId: res.body.contentId },
    { accepted: true, api: "banners", contentId: "é" },
  );
  assert.deepEqual(invalidateByTag.mock.calls.map(call => call.arguments), [[tag]]);
});

test("webhook rejects unsupported methods and missing configuration without invalidating", async t => {
  const { request, invalidateByTag } = setupWebhook(t);
  const denied = await request([], undefined, "GET");
  assert.equal(denied.statusCode, 405);
  assert.equal(denied.headers.allow, "POST");
  delete process.env.MICROCMS_WEBHOOK_SECRET;
  assert.equal((await request([])).statusCode, 503);
  assert.equal(invalidateByTag.mock.callCount(), 0);
});

test("webhook rejects missing, malformed and mismatched signatures and signed invalid JSON", async t => {
  const { request, sign, invalidateByTag } = setupWebhook(t);
  const body = Buffer.from('{"api":"banners"}');
  for (const signature of [undefined, "short", sign(Buffer.concat([body, Buffer.from("\n")]))]) {
    assert.equal((await request([body], signature)).statusCode, 401);
  }
  const invalid = Buffer.from("{");
  assert.equal((await request([invalid], sign(invalid))).statusCode, 400);
  assert.equal(invalidateByTag.mock.callCount(), 0);
});

test("webhook accepts a signed body at the size limit and rejects one byte over across chunks", async t => {
  const { request, sign, invalidateByTag } = setupWebhook(t);
  const body = Buffer.alloc(256 * 1024, " ");
  body.write('{"api":42,"id":false}');
  const signature = sign(body);
  const res = await request([body], signature);
  assert.equal(res.statusCode, 202);
  assert.equal(res.body.api, null);
  assert.equal(res.body.contentId, null);
  const extra = Buffer.from(" ");
  assert.equal((await request([body, extra], sign(Buffer.concat([body, extra])))).statusCode, 413);
  assert.equal(invalidateByTag.mock.callCount(), 1);
});

test("webhook reports a retryable error when cache invalidation fails", async t => {
  const { request, sign, invalidateByTag } = setupWebhook(t, async () => {
    throw new Error("Cache unavailable");
  });
  const body = Buffer.from('{"api":"banners"}');
  const res = await request([body], sign(body));
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.accepted, undefined);
  assert.deepEqual(invalidateByTag.mock.calls.map(call => call.arguments), [[tag]]);
});
