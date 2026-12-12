import test, { after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium, devices } from "playwright";

const root = process.cwd();
const server = http.createServer(async (req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  const file = path.resolve(root, "." + pathname);
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  try {
    const body = await fs.readFile(file);
    const ext = path.extname(file);
    res.writeHead(200, { "content-type": ext === ".html" ? "text/html" : ext === ".js" ? "text/javascript" : "application/octet-stream" });
    res.end(body);
  } catch { res.writeHead(404).end("not found"); }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const url = "http://127.0.0.1:" + server.address().port + "/provider-lab.html";
const health = { success: true, providers: [
  { id: "souavzy", configured: true, rightsApproved: true, health: "HEALTHY", status: "METADATA_ONLY" },
  { id: "apiyutu", configured: true, rightsApproved: true, health: "HEALTHY", status: "METADATA_ONLY" }
]};
const records = Array.from({ length: 40 }, (_, i) => ({
  id: "souavzy:" + (i + 1), sourceContentId: String(i + 1), title: "Video " + (i + 1),
  categoryName: i % 2 ? "Leaf B" : "Leaf A", year: "2026", poster: "https://images.example/" + i + ".jpg"
}));
async function mockApis(page) {
  await page.route("**/api/provider-health", route => route.fulfill({ json: health }));
  await page.route("**/api/provider-categories**", route => route.fulfill({ json: { success: true, categories: [
    { id: 20, parentId: 1, name: "Leaf A" }, { id: 21, parentId: 1, name: "Leaf B" }
  ]}}));
  await page.route("**/api/provider-videos**", route => {
    const u = new URL(route.request().url()), q = (u.searchParams.get("keyword") || "").toLowerCase();
    const category = u.searchParams.get("categoryId") || "";
    const filtered = records.filter(v => v.title.toLowerCase().includes(q) && (!category || v.categoryName === (category === "20" ? "Leaf A" : "Leaf B")));
    const p = Number(u.searchParams.get("page") || 1), limit = 20;
    return route.fulfill({ json: { success: true, items: filtered.slice((p - 1) * limit, p * limit), page: p, pageCount: Math.max(1, Math.ceil(filtered.length / limit)), total: filtered.length, limit } });
  });
}
test("provider lab renders and searches in desktop Chromium", async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await mockApis(page); await page.goto(url); await page.locator(".card").first().waitFor();
    assert.equal(await page.locator(".grid").evaluate(el => getComputedStyle(el).gridTemplateColumns.split(" ").length), 4);
    await page.locator("#search").fill("Video 1"); await page.locator("#find").click();
    await page.waitForFunction(() => document.querySelectorAll(".card").length === 11);
    assert.equal(await page.locator(".card").count(), 11);
  } finally { await browser.close(); }
});
test("provider lab uses two columns in iPhone viewport", async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ ...devices["iPhone 13"] });
    await mockApis(page); await page.goto(url); await page.locator(".card").first().waitFor();
    assert.equal(await page.locator(".grid").evaluate(el => getComputedStyle(el).gridTemplateColumns.split(" ").length), 2);
    assert.ok(await page.locator("body").evaluate(el => el.scrollWidth <= window.innerWidth));
  } finally { await browser.close(); }
});
after(() => server.close());
