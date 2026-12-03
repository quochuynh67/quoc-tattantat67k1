// Chạy: node --test src/features/posts/postLogic.test.js
import test from "node:test";
import assert from "node:assert/strict";
import {
  filterByDateRange, sortItems, sortOptionsFor, pickRelated, shareUrlFrom, formatPostDate,
} from "./postLogic.js";

const NOW = Date.parse("2026-12-03T05:00:00Z"); // 12:00 giờ VN
const items = [
  { id: "a", date: "2026-12-01", isFeatured: false, rating: 4 },
  { id: "b", date: "2026-11-10", isFeatured: true, rating: 5 },
  { id: "c", date: "2025-06-01", isFeatured: false, severity: "urgent" },
  { id: "d", date: null, isFeatured: false },
];
const ids = (list) => list.map((x) => x.id);

test("lọc theo khoảng ngày", () => {
  assert.deepEqual(ids(filterByDateRange(items, "all", NOW)), ["a", "b", "c", "d"]);
  assert.deepEqual(ids(filterByDateRange(items, "7d", NOW)), ["a"]);
  assert.deepEqual(ids(filterByDateRange(items, "30d", NOW)), ["a", "b"]);
  assert.deepEqual(ids(filterByDateRange(items, "year", NOW)), ["a", "b"]);
});

test("sắp xếp theo ngày, bài không có ngày luôn ở cuối, không đổi mảng gốc", () => {
  assert.deepEqual(ids(sortItems(items, "newest")), ["a", "b", "c", "d"]);
  assert.deepEqual(ids(sortItems(items, "oldest")), ["c", "b", "a", "d"]);
  assert.deepEqual(ids(items), ["a", "b", "c", "d"]);
});

test("nổi bật / đánh giá / khẩn cấp", () => {
  assert.deepEqual(ids(sortItems(items, "featured_first")), ["b", "a", "c", "d"]);
  assert.deepEqual(ids(sortItems(items, "rating_desc")), ["b", "a", "c", "d"]);
  assert.equal(sortItems(items, "severity_desc")[0].id, "c");
});

test("lựa chọn sắp xếp theo mục", () => {
  assert.deepEqual(sortOptionsFor("news").map((o) => o.value), ["newest", "oldest", "featured_first"]);
  assert.ok(sortOptionsFor("food").some((o) => o.value === "rating_desc"));
  assert.ok(sortOptionsFor("health").some((o) => o.value === "severity_desc"));
});

test("bài liên quan bỏ bài đang xem", () => {
  assert.deepEqual(ids(pickRelated(items, "a", 2)), ["b", "c"]);
  assert.deepEqual(pickRelated(null, "a"), []);
});

test("link chia sẻ bỏ hash và utm", () => {
  assert.equal(shareUrlFrom("https://x.vn/post-detail/1?utm_source=zalo&p=2#top"), "https://x.vn/post-detail/1?p=2");
  assert.equal(shareUrlFrom("không phải url"), "không phải url");
});

test("định dạng ngày theo giờ VN", () => {
  assert.equal(formatPostDate("2026-12-02T20:00:00Z"), "03/12/2026");
  assert.equal(formatPostDate(null), "");
  assert.equal(formatPostDate("rác"), "");
});
