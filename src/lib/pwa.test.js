import test from "node:test";
import assert from "node:assert/strict";
import { inAppBrowser, isIos } from "./pwa.js";

test("nhận ra trình duyệt trong Zalo / Facebook", () => {
  assert.equal(inAppBrowser("Mozilla/5.0 (Linux; Android 13) Chrome/120 Mobile Safari/537.36 Zalo android/12345"), "zalo");
  assert.equal(inAppBrowser("Mozilla/5.0 (iPhone) Mobile/15E148 [FBAN/FBIOS;FBAV/450.0]"), "facebook");
  assert.equal(inAppBrowser("Mozilla/5.0 (Linux; Android 13) Chrome/120 Mobile Safari/537.36"), null);
});

test("nhận ra iPhone/iPad, kể cả iPad báo là Macintosh", () => {
  assert.equal(isIos("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", 5), true);
  assert.equal(isIos("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5), true);
  assert.equal(isIos("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0), false);
  assert.equal(isIos("Mozilla/5.0 (Linux; Android 13)", 5), false);
});
