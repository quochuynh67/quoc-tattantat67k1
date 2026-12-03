// Chạy: node --test src/features/duLich/places.test.js
import test from "node:test";
import assert from "node:assert/strict";
import {
  directionsUrl, telUrl, filterPlaces, slugify, validateReview, validateSubmission, parseLatLng,
  resolveItinerary, itineraryText, placeName, hasCoords, ITINERARY,
} from "./places.js";

const places = [
  { slug: "an-hoa-tu", kind: "sight", name: "An Hòa Tự", name_en: "An Hoa Pagoda", address: "Phú Mỹ", latitude: 10.6, longitude: 105.2 },
  { slug: "quan-ba-ba", kind: "food", name: "Quán Đặng Bà Ba", address: "Chợ Phú Mỹ", latitude: null, longitude: null },
];

test("chỉ đường theo tọa độ, hoặc theo tên + địa chỉ", () => {
  assert.equal(directionsUrl(places[0]), "https://www.google.com/maps/dir/?api=1&destination=10.6%2C105.2");
  assert.match(directionsUrl(places[1]), /destination=Qu%C3%A1n.*Ph%C3%BA%20T%C3%A2n/);
  assert.equal(hasCoords(places[1]), false);
});

test("số điện thoại", () => {
  assert.equal(telUrl("0912 345 678"), "tel:0912345678");
  assert.equal(telUrl("abc"), null);
});

test("lọc theo loại và tìm không dấu", () => {
  assert.deepEqual(filterPlaces(places, { kind: "food" }).map((p) => p.slug), ["quan-ba-ba"]);
  assert.deepEqual(filterPlaces(places, { q: "dang ba" }).map((p) => p.slug), ["quan-ba-ba"]);
  assert.deepEqual(filterPlaces(places, { q: "pagoda" }).map((p) => p.slug), ["an-hoa-tu"]);
  assert.equal(filterPlaces(places).length, 2);
});

test("slug tiếng Việt", () => {
  assert.equal(slugify("Chùa Giồng Thành – Đình Phú Lâm!"), "chua-giong-thanh-dinh-phu-lam");
  assert.match(slugify("x".repeat(120)), /^x{80}$/);
});

test("kiểm tra form đánh giá và đăng ký", () => {
  assert.equal(validateReview({ rating: 5, author_name: "Út", comment: "" }), null);
  assert.ok(validateReview({ rating: 0, author_name: "Út" }));
  assert.ok(validateReview({ rating: 4, author_name: "  " }));
  const ok = { kind: "stay", name: "Homestay Cồn", address: "Phú Mỹ", contact_name: "A", contact_phone: "0901 234 567", latitude: "", longitude: "" };
  assert.equal(validateSubmission(ok), null);
  assert.ok(validateSubmission({ ...ok, kind: "x" }));
  assert.ok(validateSubmission({ ...ok, contact_phone: "123" }));
  assert.ok(validateSubmission({ ...ok, latitude: 10.6 }));
});

test("đọc tọa độ từ chữ hoặc link Google Maps", () => {
  assert.deepEqual(parseLatLng("10.6385, 105.2343"), { latitude: 10.6385, longitude: 105.2343 });
  assert.deepEqual(parseLatLng("https://www.google.com/maps/@10.63,105.23,15z"), { latitude: 10.63, longitude: 105.23 });
  assert.equal(parseLatLng("không có"), null);
});

test("lộ trình gắn địa điểm có thật, thiếu thì để trống", () => {
  const stops = resolveItinerary(places, "en");
  assert.equal(stops.length, ITINERARY.length);
  assert.equal(stops.find((s) => s.placeSlug === "an-hoa-tu").place.slug, "an-hoa-tu");
  assert.equal(stops.find((s) => s.placeSlug === "chua-giong-thanh").place, null);
  const text = itineraryText(stops, "en", "https://x.test/en/travel");
  assert.match(text, /^One day in Phu Tan/);
  assert.match(text, /08:00 – Visit An Hoa Pagoda \(An Hoa Pagoda\)/);
  assert.equal(placeName(places[1], "en"), "Quán Đặng Bà Ba");
});
