import test from "node:test";
import assert from "node:assert/strict";
import { slugifyVi, postPath, idFromPostSlug } from "./postUrl.js";

const id = "59eb3351-966a-413b-8006-188a26bd7e78";

test("slug tiếng Việt không dấu, gọn", () => {
  assert.equal(slugifyVi("Phát động toàn dân tập luyện bơi – Đội 67K1!"), "phat-dong-toan-dan-tap-luyen-boi-doi-67k1");
  assert.equal(slugifyVi("   "), "");
  assert.ok(slugifyVi("a ".repeat(100)).length <= 70);
});

test("đường dẫn bài: slug + uuid, đọc ngược ra id", () => {
  const p = postPath({ id, title: "Tạm ngưng cấp điện ấp Phú Hữu" });
  assert.equal(p, `/tin-tuc/tam-ngung-cap-dien-ap-phu-huu-${id}`);
  assert.equal(idFromPostSlug(p.split("/").pop()), id);
  assert.equal(postPath({ id, title: "" }), `/tin-tuc/${id}`);
  assert.equal(idFromPostSlug(id), id);
});

test("id lạ hoặc slug hỏng: không đoán bừa", () => {
  assert.equal(postPath({ id: "abc", title: "x" }), "/post-detail/abc");
  assert.equal(idFromPostSlug("ten-bai-khong-co-id"), null);
  assert.equal(postPath(null), "/news");
});
