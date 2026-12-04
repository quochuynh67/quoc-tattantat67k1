import test from "node:test";
import assert from "node:assert/strict";
import { normalizeGovPost, isPublicPost, validateGovPost, filterGovPosts, shareDescription } from "./govPostLogic.js";

const now = new Date("2026-12-04T00:00:00Z");
const notice = normalizeGovPost({ id: 1, kind: "thong-bao", title: "Lịch cắt điện ấp Phú Hòa", status: "published", body: "Cắt điện từ 7h đến 11h.", issuer: "UBND xã", confirmed_by: "A", confirmed_at: "2026-12-01T00:00:00Z", published_at: "2026-12-01T00:00:00Z", cover_url: "javascript:x" });
const doc = normalizeGovPost({ id: 2, kind: "van-ban", title: "Quyết định số 12 về phòng chống lũ", status: "published", body: "", attachment_url: "https://x.test/qd.pdf", doc_number: "12/QĐ-UBND", issuer: "UBND xã", confirmed_by: "B", confirmed_at: "2026-11-01T00:00:00Z", published_at: "2026-11-02T00:00:00Z" });

test("chuẩn hóa: URL chỉ https", () => {
  assert.equal(notice.cover_url, null);
  assert.equal(doc.attachment_url, "https://x.test/qd.pdf");
  assert.equal(normalizeGovPost({ kind: "la" }).kind, "thong-bao");
});

test("chỉ công khai khi đã xuất bản, có cán bộ xác nhận, đến ngày đăng", () => {
  assert.equal(isPublicPost(notice, now), true);
  assert.equal(isPublicPost({ ...notice, confirmed_by: null }, now), false);
  assert.equal(isPublicPost({ ...notice, published_at: "2027-01-01T00:00:00Z" }, now), false);
  assert.equal(isPublicPost({ ...notice, status: "draft" }, now), false);
});

test("xuất bản cần xác nhận + nguồn; văn bản cần PDF", () => {
  assert.deepEqual(validateGovPost({ title: "Thông báo họp dân", status: "draft" }, now).errors, {});
  const e = validateGovPost({ title: "Quyết định số 13", kind: "van-ban", status: "published" }, now).errors;
  assert.ok(e.confirmed_by && e.issuer && e.attachment_url);
  const ok = validateGovPost({ title: "Thông báo họp dân", status: "published", confirmed_by: "C", issuer: "UBND xã", body: "Họp lúc 8h" }, now);
  assert.deepEqual(ok.errors, {});
  assert.equal(ok.row.published_at, now.toISOString());
  assert.equal(ok.row.slug, "thong-bao-hop-dan");
});

test("lọc theo loại, tìm không dấu, mới nhất trước", () => {
  assert.deepEqual(filterGovPosts([doc, notice]).map((p) => p.id), [1, 2]);
  assert.deepEqual(filterGovPosts([doc, notice], { kind: "van-ban" }).map((p) => p.id), [2]);
  assert.deepEqual(filterGovPosts([doc, notice], { q: "cat dien" }).map((p) => p.id), [1]);
});

test("mô tả chia sẻ ≤ 160 ký tự", () => {
  assert.equal(shareDescription(notice), "Cắt điện từ 7h đến 11h.");
  assert.ok(shareDescription({ body: "chữ ".repeat(100) }).length <= 160);
});
