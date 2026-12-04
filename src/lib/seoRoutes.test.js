import test from "node:test";
import assert from "node:assert/strict";
import { ROUTE_META, canonicalPath, absoluteUrl, plainExcerpt } from "./seoRoutes.js";

test("mỗi trang có tiêu đề và mô tả vừa độ dài", () => {
  for (const [path, m] of Object.entries(ROUTE_META)) {
    assert.ok(m.title.length >= 10 && m.title.length <= 70, `${path} title ${m.title.length}`);
    assert.ok(m.description.length >= 50 && m.description.length <= 170, `${path} description ${m.description.length}`);
  }
});

test("canonical bỏ query và dấu / cuối", () => {
  assert.equal(canonicalPath("/news/?utm=x"), "/news");
  assert.equal(canonicalPath("/"), "/");
  assert.equal(absoluteUrl("/"), "https://tattantat67k1.web.app/");
  assert.equal(absoluteUrl("/news"), "https://tattantat67k1.web.app/news");
});

test("mô tả từ HTML: bỏ thẻ, cắt theo từ", () => {
  assert.equal(plainExcerpt("<p>Xin&nbsp;chào <b>Phú Tân</b></p>"), "Xin chào Phú Tân");
  const long = plainExcerpt("chữ ".repeat(100), 50);
  assert.ok(long.length <= 50 && long.endsWith("…"));
});
