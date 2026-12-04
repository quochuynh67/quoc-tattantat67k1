import test from "node:test";
import assert from "node:assert/strict";
import { formatPrice, daysLeft, isLive, contactLinks, filterListings, hamletsOf, sellerStalls, validateListing } from "./marketLogic.js";

const now = new Date("2026-12-04T00:00:00Z");
const mk = (o) => ({ id: Math.random(), kind: "ban", category: "nong-san", title: "Bán xoài cát", hamlet: "Ấp Phú Hòa", price: 25000, price_unit: "kg", seller_name: "Cô Ba", phone: "0912345678", zalo: true, status: "approved", created_at: "2026-12-01T00:00:00Z", expires_at: "2026-12-31T00:00:00Z", ...o });

test("giá: thỏa thuận, có đơn vị, cho tặng", () => {
  assert.equal(formatPrice(mk({})), "25.000đ/kg");
  assert.equal(formatPrice(mk({ price: null })), "Thỏa thuận");
  assert.equal(formatPrice(mk({ kind: "tang" })), "Cho tặng");
});

test("hạn tin: chỉ hiện tin đã duyệt còn hạn", () => {
  assert.equal(daysLeft(mk({}), now), 27);
  assert.equal(isLive(mk({ expires_at: "2026-12-03T00:00:00Z" }), now), false);
  assert.equal(isLive(mk({ status: "pending" }), now), false);
});

test("liên hệ: gọi + Zalo khi SĐT hợp lệ", () => {
  assert.deepEqual(contactLinks(mk({ phone: "+84 912 345 678" })), { tel: "tel:0912345678", zalo: "https://zalo.me/0912345678" });
  assert.equal(contactLinks(mk({ zalo: false })).zalo, null);
  assert.deepEqual(contactLinks(mk({ phone: "123" })), {});
});

test("lọc theo loại, ấp, giá, từ khóa không dấu", () => {
  const list = [mk({ id: 1 }), mk({ id: 2, kind: "thue", title: "Cần thuê máy cày", price: null, hamlet: "Ấp Hòa Bình" }), mk({ id: 3, price: 90000, title: "Mắm cá linh", category: "dac-san" }), mk({ id: 4, status: "pending" })];
  assert.deepEqual(filterListings(list, {}, now).map((l) => l.id).sort(), [1, 2, 3]);
  assert.deepEqual(filterListings(list, { kind: "thue" }, now).map((l) => l.id), [2]);
  assert.deepEqual(filterListings(list, { hamlet: "ap hoa binh" }, now).map((l) => l.id), [2]);
  assert.deepEqual(filterListings(list, { maxPrice: "50000" }, now).map((l) => l.id), [1]);
  assert.deepEqual(filterListings(list, { q: "mam ca" }, now).map((l) => l.id), [3]);
  assert.deepEqual(hamletsOf(list), ["Ấp Hòa Bình", "Ấp Phú Hòa"]);
});

test("gian hàng đặc sản gom theo người bán", () => {
  const list = [mk({ category: "dac-san" }), mk({ category: "dac-san", title: "Bánh phồng" }), mk({ category: "dac-san", phone: "0987654321", seller_name: "Chú Tư" }), mk({ category: "nong-san" })];
  const stalls = sellerStalls(list, now);
  assert.equal(stalls.length, 2);
  assert.equal(stalls[0].listings.length, 2);
});

test("form đăng tin: không gửi status/hạn; kiểm SĐT, giá", () => {
  const ok = validateListing({ kind: "ban", title: "Bán 50kg xoài", hamlet: "Ấp Phú Hòa", seller_name: "Cô Ba", phone: "0912.345.678", price: "25.000", price_unit: "kg" });
  assert.deepEqual(ok.errors, {});
  assert.equal(ok.payload.price, 25000);
  assert.ok(!("status" in ok.payload) && !("expires_at" in ok.payload));
  const bad = validateListing({ kind: "x", title: "abc", phone: "123", price: "abc" });
  assert.ok(bad.errors.kind && bad.errors.title && bad.errors.phone && bad.errors.price && bad.errors.hamlet);
  assert.equal(validateListing({ kind: "tang", title: "Cho tặng cây giống", hamlet: "Ấp A", seller_name: "An", phone: "0912345678", price: "5000" }).payload.price, null);
});
