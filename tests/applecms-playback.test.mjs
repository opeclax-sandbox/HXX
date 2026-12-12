import test from "node:test";
import assert from "node:assert/strict";
import { parsePlayUrls, isHlsUrl } from "../lib/applecms-playback.js";

test("parses multiple lines and episodes and preserves dollar signs in signed URLs", () => {
  const raw = "第1集$https://cdn.example/a$token.m3u8#第2集$https://cdn.example/b.m3u8$$$HD$https://backup.example/c.m3u8";
  const lines = parsePlayUrls(raw, "主线$$$备用线");
  assert.equal(lines.length, 2);
  assert.equal(lines[0].lineName, "主线");
  assert.equal(lines[0].episodes[0].url, "https://cdn.example/a$token.m3u8");
  assert.equal(lines[0].episodes[1].name, "第2集");
  assert.equal(lines[1].lineName, "备用线");
});

test("uses last separator for episode labels containing dollar signs", () => {
  const lines = parsePlayUrls("第$一集$https://cdn.example/a.m3u8");
  assert.equal(lines[0].episodes[0].name, "第$一集");
  assert.equal(lines[0].episodes[0].url, "https://cdn.example/a.m3u8");
});

test("uses fallback episode labels and rejects non-HTTPS media", () => {
  const lines = parsePlayUrls("$https://cdn.example/a.m3u8#Bad$http://bad.example/b.m3u8");
  assert.equal(lines[0].episodes.length, 1);
  assert.equal(lines[0].episodes[0].name, "第 1 集");
});
test("detects HLS with query strings", () => {
  assert.equal(isHlsUrl("https://cdn.example/video.m3u8?token=x"), true);
  assert.equal(isHlsUrl("https://cdn.example/video.mp4"), false);
});
