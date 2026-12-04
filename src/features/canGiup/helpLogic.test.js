import test from "node:test";
import assert from "node:assert/strict";
import { normalizeHelp, sortHelp, validateVolunteer, validateVerify, SUPPORT_TYPES } from "./helpLogic.js";

const base = { id: 1, title: "Nhà bị sập mái sau lốc", urgency: "urgent", public_summary: "Gia đình 4 người ở ấp Phú Hòa cần lợp lại mái tôn.", public_area: "Ấp Phú Hòa", public_images: ["https://x.test/a.jpg", "javascript:x"], status: "pending", volunteers_count: 2, verified_at: "2026-12-01T00:00:00Z", created_at: "2026-12-01T00:00:00Z" };

test("chỉ hiện hồ sơ đã xác minh và có tóm tắt công khai; ảnh chỉ https", () => {
  const r = normalizeHelp(base);
  assert.deepEqual(r.images, ["https://x.test/a.jpg"]);
  assert.equal(normalizeHelp({ ...base, verified_at: null }), null);
  assert.equal(normalizeHelp({ ...base, public_summary: " " }), null);
  assert.ok(!("contact_phone" in normalizeHelp({ ...base, contact_phone: "0912345678" })));
});

test("sắp xếp: đang cần + khẩn cấp trước, ẩn hồ sơ đã đóng", () => {
  const list = [
    normalizeHelp({ ...base, id: 2, urgency: "normal" }),
    normalizeHelp({ ...base, id: 3, status: "completed" }),
    normalizeHelp(base),
    normalizeHelp({ ...base, id: 4, status: "closed" }),
  ];
  assert.deepEqual(sortHelp(list).map((r) => r.id), [1, 2, 3]);
  assert.deepEqual(sortHelp(list, { urgency: "normal" }).map((r) => r.id), [2]);
});

test("form đăng ký giúp: không nhận tiền, SĐT VN hợp lệ", () => {
  assert.ok(!SUPPORT_TYPES.some((t) => t.key === "money"));
  assert.ok(validateVolunteer({ name: "An", phone: "0912 345 678", support_type: "money", description: "Góp tiền" }, 1).errors.support_type);
  const ok = validateVolunteer({ name: "Nguyễn An", phone: "0912.345.678", support_type: "labor", description: "Phụ lợp mái chủ nhật" }, 1);
  assert.deepEqual(ok.errors, {});
  assert.equal(ok.payload.phone, "0912345678");
  assert.ok(validateVolunteer({ name: "An", phone: "12345", support_type: "time", description: "giúp" }, 1).errors.phone);
});

test("xác minh: cần tóm tắt không chứa SĐT và người xác minh", () => {
  assert.ok(validateVerify({ public_summary: "ngắn" }).verified_by);
  assert.ok(validateVerify({ public_summary: "Liên hệ chị Ba 0912 345 678 để giúp đỡ gia đình", verified_by: "A" }).public_summary);
  assert.deepEqual(validateVerify({ public_summary: "Gia đình 4 người cần lợp lại mái tôn sau lốc.", verified_by: "Mặt trận xã" }), {});
});
