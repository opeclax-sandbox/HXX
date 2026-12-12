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

test("preserves the signed query and label when the HTTPS scheme is uppercase", () => {
  const url = "HTTPS://cdn.example/video.m3u8?signature=abc$def$ghi&expires=123";
  const [line] = parsePlayUrls(`Finale$${url}`);
  assert.deepEqual(line.episodes, [{ index: 0, name: "Finale", url }]);
});

test("prefers the final separator when both splits yield an HTTPS URL", () => {
  const name = "Trailer$https://preview.example/trailer.mp4";
  const url = "https://cdn.example/full.m3u8";
  const [line] = parsePlayUrls(`${name}$${url}`);
  assert.deepEqual(line.episodes, [{ index: 0, name, url }]);
});

test("keeps the default episode label when a signed URL ends with a dollar sign", () => {
  const url = "https://cdn.example/video.m3u8?signature=abc$";
  const [line] = parsePlayUrls(`$${url}`);
  assert.deepEqual(line.episodes, [{ index: 0, name: "第 1 集", url }]);
});

test("rejects signed media over HTTP even when trying the first separator", () => {
  assert.deepEqual(parsePlayUrls("Episode$http://cdn.example/video.m3u8?signature=abc$def"), []);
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
