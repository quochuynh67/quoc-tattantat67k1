import { test } from "node:test";
import assert from "node:assert/strict";
import { fitWithin, webpName, shouldConvert, imageToWebp } from "./imageToWebp.js";

test("fitWithin keeps small images and scales the longest side down", () => {
  assert.deepEqual(fitWithin(800, 600, 1600), { width: 800, height: 600 });
  assert.deepEqual(fitWithin(4000, 3000, 1600), { width: 1600, height: 1200 });
  assert.deepEqual(fitWithin(3000, 4000, 1600), { width: 1200, height: 1600 });
  assert.deepEqual(fitWithin(0, 100, 1600), { width: 0, height: 0 });
});

test("webpName swaps the extension", () => {
  assert.equal(webpName("Ảnh chụp.JPG"), "Ảnh chụp.webp");
  assert.equal(webpName("no-ext"), "no-ext.webp");
  assert.equal(webpName(".jpg"), "image.webp");
});

test("shouldConvert skips GIF, SVG, WebP and non-images", () => {
  assert.equal(shouldConvert({ type: "image/jpeg" }), true);
  assert.equal(shouldConvert({ type: "image/png" }), true);
  assert.equal(shouldConvert({ type: "image/gif" }), false);
  assert.equal(shouldConvert({ type: "image/webp" }), false);
  assert.equal(shouldConvert({ type: "video/mp4" }), false);
  assert.equal(shouldConvert(null), false);
});

test("imageToWebp returns the original file when the browser APIs are missing", async () => {
  const file = { name: "a.jpg", type: "image/jpeg", size: 10 };
  assert.equal(await imageToWebp(file), file);
});
