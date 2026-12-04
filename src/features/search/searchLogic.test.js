// Chạy: node --test src/features/search/searchLogic.test.js
import test from "node:test";
import assert from "node:assert/strict";
import { docFromContentItem, docFromPlace, docFromDirectory, searchDocs, tokenize } from "./searchLogic.js";

const docs = [
  docFromContentItem({ id: 1, section_slug: "food", title: "Phở bò cô Ba", excerpt: "Quán phở ngon gần chợ", published_date: "2026-11-01" }),
  docFromContentItem({ id: 2, section_slug: "news", title: "Họp dân ấp Phú Hữu", content: "<p>Bàn về <b>đường</b> giao thông, có phở miễn phí</p>", published_date: "2026-12-01" }),
  docFromContentItem({ id: 3, section_slug: "news", title: "Bài nháp", is_published: false }),
  docFromContentItem({ id: 4, section_slug: "news", title: "Bài ẩn phở", hide: true }),
  docFromContentItem({ id: 5, section_slug: "admin-only", title: "Phở" }),
  docFromPlace({ id: 9, slug: "cho-noi", kind: "sight", name: "Chợ nổi Phú Tân", summary: "Đi đò sáng sớm", phone: "0912345678" }),
  docFromPlace({ id: 10, slug: "ca-phe", kind: "drink", name: "Cà phê Đồng Quê", summary: "Bên sông" }),
  docFromDirectory({ id: 7, category: "health", name: "Trạm Y tế xã Phú Tân", hamlet: "Phú Hữu", phone: "0296123456", zalo: "0912000111", contact_person: "Nguyễn Văn A" }),
].filter(Boolean);

test("chỉ nội dung đã xuất bản, không ẩn, đúng mục công khai", () => {
  assert.equal(docs.length, 5);
  assert.ok(!docs.some((d) => /nháp|ẩn/i.test(d.title)));
});

test("tìm không dấu ra kết quả có dấu: pho → phở", () => {
  const g = searchDocs(docs, "pho");
  assert.deepEqual(g.map((x) => x.type), ["news", "food"]);
  assert.equal(g.find((x) => x.type === "food").items[0].title, "Phở bò cô Ba");
});

test("đ ↔ d, nhiều từ (AND), xếp tiêu đề lên trước", () => {
  assert.equal(searchDocs(docs, "dong que")[0].items[0].title, "Cà phê Đồng Quê");
  assert.equal(searchDocs(docs, "duong giao thong")[0].items[0].to, "/post-detail/2");
  const phoBa = searchDocs(docs, "pho ba");
  assert.equal(phoBa.find((g) => g.type === "food").items[0].title, "Phở bò cô Ba");
  assert.equal(searchDocs(docs, "uan").length, 0); // không khớp giữa từ ("quán")
  assert.deepEqual(searchDocs(docs, "phu tan").map((g) => g.type), ["place", "directory"]);
});

test("danh bạ: không lộ SĐT / Zalo / người liên hệ", () => {
  const d = docs.find((x) => x.type === "directory");
  assert.equal(JSON.stringify(d).includes("0296123456"), false);
  assert.equal(JSON.stringify(d).includes("0912000111"), false);
  assert.equal(d.haystack.includes("nguyen van a"), false);
  assert.equal(searchDocs(docs, "0296123456").length, 0);
  assert.equal(d.to, "/danh-ba?q=Tr%E1%BA%A1m%20Y%20t%E1%BA%BF%20x%C3%A3%20Ph%C3%BA%20T%C3%A2n");
  // SĐT kinh doanh của địa điểm cũng không nằm trong chỉ mục
  assert.equal(searchDocs(docs, "0912345678").length, 0);
});

test("từ khóa rỗng / chỉ khoảng trắng", () => {
  assert.deepEqual(searchDocs(docs, "   "), []);
  assert.deepEqual(tokenize("Phở  a  Bò"), ["pho", "bo"]);
});
