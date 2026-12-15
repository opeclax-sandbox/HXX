import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
// Exercise the shipped inline function without starting the Supabase catalog UI.
const loader = html.match(/^async function loadEditorialContent\(\)\s*\{[\s\S]*?^\}/m)?.[0];
const now = Date.parse("2026-08-01T12:00:00Z");
const at = offset => new Date(now + offset).toISOString();

function element(tag) {
  return {
    tagName: tag.toUpperCase(),
    children: [],
    append(...children) { this.children.push(...children); },
    replaceChildren(...children) { this.children = children; },
  };
}

function setupBanners(t, fetchImpl) {
  assert.ok(loader, "Homepage editorial loader must exist");
  const root = element("section");
  root.hidden = true;
  const fetch = t.mock.fn(fetchImpl);
  const load = runInNewContext(loader + "\nloadEditorialContent;", {
    document: { createElement: element },
    el(id) {
      assert.equal(id, "editorialBanners");
      return root;
    },
    Date: class extends Date {
      static now() { return now; }
    },
    fetch,
  });
  return { root, load, fetch };
}

function banner(title, fields = {}) {
  return { title, isActive: true, ...fields };
}

function titles(root) {
  return root.children.map(card => card.children.at(-1).children[0].textContent);
}

test("homepage starts with its editorial region hidden", () => {
  assert.match(html, /<section\b(?=[^>]*\bid="editorialBanners")(?=[^>]*\s+hidden(?=\s|>))[^>]*>/);
});

test("homepage renders at most three active banners by priority and includes exact schedule boundaries", async t => {
  const contents = [
    banner("No priority"),
    banner("Third", { priority: 2 }),
    banner("Future", { priority: 100, startsAt: at(1) }),
    banner("Ended", { priority: 100, endsAt: at(-1) }),
    banner("Inactive", { priority: 100, isActive: false }),
    banner("String flag", { priority: 100, isActive: "true" }),
    banner("Starts now", { priority: 10, startsAt: at(0) }),
    banner("Ends now", { priority: 5, endsAt: at(0) }),
  ];
  const { root, load, fetch } = setupBanners(t, () => Response.json({ contents }));
  await load();

  assert.equal(fetch.mock.callCount(), 1);
  const [path, options] = fetch.mock.calls[0].arguments;
  const url = new URL(path, "https://hxx.example");
  assert.ok(path.startsWith("/api/microcms?"));
  assert.deepEqual(Object.fromEntries(url.searchParams), { endpoint: "banners", limit: "12", orders: "-priority" });
  assert.equal(options.headers.Accept, "application/json");
  assert.equal(root.hidden, false);
  assert.deepEqual(titles(root), ["Starts now", "Ends now", "Third"]);
});

test("homepage renders external HTTPS and local banner links with the proper attributes", async t => {
  const title = "<strong>Featured</strong>";
  const description = "Editorial & community news";
  const { root, load } = setupBanners(t, () => Response.json({ contents: [
    banner(title, {
      priority: 2,
      link: "  HTTPS://editorial.example/story  ",
      image: { url: "https://assets.example/cover.png" },
      description,
    }),
    banner("Local", { link: "/stories/feature", image: "https://assets.example/local.png" }),
  ] }));
  await load();

  const [external, local] = root.children;
  assert.equal(external.tagName, "A");
  assert.equal(external.href, "HTTPS://editorial.example/story");
  assert.equal(external.target, "_blank");
  assert.deepEqual(external.rel.split(/\s+/).sort(), ["noopener", "noreferrer"]);
  const [image, copy] = external.children;
  assert.equal(image.tagName, "IMG");
  assert.equal(image.src, "https://assets.example/cover.png");
  assert.equal(image.alt, "");
  assert.equal(image.loading, "lazy");
  assert.deepEqual(copy.children.map(child => [child.tagName, child.textContent]), [
    ["STRONG", title], ["SPAN", description],
  ]);
  assert.equal(local.tagName, "A");
  assert.equal(local.href, "/stories/feature");
  assert.equal(local.target, undefined);
  assert.equal(local.children[0].src, "https://assets.example/local.png");
  assert.equal(local.children[1].children.length, 1);
});

test("homepage displays banner text when links and images are absent or disallowed", async t => {
  const { root, load } = setupBanners(t, () => Response.json({ contents: [
    banner("Plain HTTP", { link: "http://editorial.example", image: "http://assets.example/img.png" }),
    banner("Protocol relative", { link: "//editorial.example", image: { url: "/cover.png" } }),
    banner("Blank link", { link: "   ", startsAt: "not-a-date", endsAt: "not-a-date" }),
  ] }));
  await load();

  assert.deepEqual(titles(root), ["Plain HTTP", "Protocol relative", "Blank link"]);
  for (const card of root.children) {
    assert.equal(card.tagName, "DIV");
    assert.equal(card.href, undefined);
    assert.deepEqual(card.children.map(child => child.tagName), ["DIV"]);
  }
});

test("homepage clears and hides previously rendered banners after empty or failed responses", async t => {
  const unavailableResponses = [
    () => Response.json({ contents: [banner("Inactive", { isActive: false })] }),
    () => Response.json({ contents: {} }),
    () => new Response("Unavailable", { status: 503 }),
    () => new Response("not JSON"),
    async () => { throw new Error("Network unavailable"); },
  ];
  for (const unavailable of unavailableResponses) {
    const replies = [() => Response.json({ contents: [banner("Previously visible")] }), unavailable].values();
    const { root, load } = setupBanners(t, () => replies.next().value());
    await load();
    assert.deepEqual(titles(root), ["Previously visible"]);
    assert.equal(root.hidden, false);
    await load();
    assert.deepEqual(titles(root), []);
    assert.equal(root.hidden, true);
  }
});
