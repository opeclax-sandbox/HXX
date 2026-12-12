import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");

test("HXX homepage reads the approved Supabase catalog", () => {
  assert.match(html, /hxx_search_catalog/);
  assert.match(html, /hxx_catalog_categories/);
  assert.doesNotMatch(html, /fetch\(["']\/api\/videos\?/);
});

test("catalog uses bounded pages and server-side search", () => {
  assert.match(html, /CATALOG_PAGE_SIZE\s*=\s*24/);
  assert.match(html, /p_query:\s*catalogQuery/);
  assert.match(html, /p_category:\s*catalogCategory/);
  assert.match(html, /p_offset:\s*catalogPage\s*\*\s*CATALOG_PAGE_SIZE/);
  assert.match(html, /function renderPagination\(\)/);
});

test("playback is only wired when the approved RPC returns an HTTPS URL", () => {
  assert.match(html, /playback\.startsWith\(["']https:\/\/["']\)/);
  assert.match(html, /v\.video_sources\.length\)playSource/);
  assert.match(html, /Nguồn phát chưa được duyệt hoặc chưa cấu hình/);
});
