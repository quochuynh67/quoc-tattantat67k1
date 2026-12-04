import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeProcedure, isPublic, reviewState, validateProcedure, filterProcedures, knowledgeFor, withDisclaimer, slugify, DISCLAIMER,
} from "./procedureLogic.js";

const now = new Date("2026-12-04T00:00:00Z");
const birth = normalizeProcedure({
  id: 1, slug: "dang-ky-khai-sinh", title: "Đăng ký khai sinh", category: "ho-tich", status: "published",
  documents: ["Tờ khai đăng ký khai sinh", "Giấy chứng sinh"], steps: "1. Nộp hồ sơ\n2. Nhận kết quả",
  fee: "Miễn lệ phí nếu đăng ký đúng hạn", place: "Bộ phận Một cửa UBND xã",
  forms: [{ name: "Tờ khai", url: "https://x.test/a.pdf" }, { name: "Độc", url: "javascript:alert(1)" }],
  verified_by: "Nguyễn Văn A – Công chức Tư pháp", verified_at: "2026-11-01T00:00:00Z",
});
const land = normalizeProcedure({ id: 2, slug: "cap-so-do", title: "Cấp giấy chứng nhận quyền sử dụng đất lần đầu", category: "dat-dai", status: "published", documents: ["Đơn đăng ký"], steps: [], verified_by: "B", verified_at: "2026-01-01T00:00:00Z" });

test("chuẩn hóa: bước tách dòng, bỏ số thứ tự; URL biểu mẫu chỉ https", () => {
  assert.deepEqual(birth.steps, ["Nộp hồ sơ", "Nhận kết quả"]);
  assert.deepEqual(birth.forms, [{ name: "Tờ khai", url: "https://x.test/a.pdf" }]);
  assert.equal(normalizeProcedure(null), null);
  assert.equal(normalizeProcedure({ category: "la" }).category, "khac");
});

test("chỉ công khai khi đã xuất bản VÀ có cán bộ xác nhận", () => {
  assert.equal(isPublic(birth), true);
  assert.equal(isPublic({ ...birth, verified_by: null }), false);
  assert.equal(isPublic({ ...birth, status: "draft" }), false);
});

test("cảnh báo rà soát quá 6 tháng", () => {
  assert.equal(reviewState(birth, now).state, "ok");
  assert.equal(reviewState(land, now).state, "stale");
  assert.equal(reviewState({}, now).state, "never");
});

test("xuất bản bắt buộc cán bộ xác nhận + nguồn chính thức; nháp thì không", () => {
  const draft = validateProcedure({ title: "Đăng ký kết hôn", status: "draft" }, now);
  assert.deepEqual(draft.errors, {});
  assert.equal(draft.row.slug, "dang-ky-ket-hon");
  assert.equal(draft.row.verified_at, null);
  const pub = validateProcedure({ title: "Đăng ký kết hôn", status: "published" }, now);
  assert.ok(pub.errors.verified_by && pub.errors.source_url && pub.errors.documents && pub.errors.steps);
  const ok = validateProcedure({ title: "Đăng ký kết hôn", status: "published", verified_by: "C", documents: "Tờ khai", steps: "Nộp", source_url: "https://dichvucong.gov.vn" }, now);
  assert.deepEqual(ok.errors, {});
  assert.equal(ok.row.verified_at, now.toISOString());
  assert.ok(validateProcedure({ title: "Thủ tục X", online_url: "http://a" }).errors.online_url);
});

test("giữ ngày xác nhận cũ khi người xác nhận không đổi", () => {
  const { row } = validateProcedure({ title: "Đăng ký kết hôn", verified_by: "C", verified_by_original: "C", verified_at: "2026-01-01T00:00:00Z", reviewed_at: "2026-02-01T00:00:00Z" }, now);
  assert.equal(row.verified_at, "2026-01-01T00:00:00Z");
  assert.equal(row.reviewed_at, "2026-02-01T00:00:00Z");
});

test("tìm không dấu theo từ, lọc nhóm", () => {
  assert.deepEqual(filterProcedures([birth, land], { q: "khai sinh" }).map((p) => p.id), [1]);
  assert.deepEqual(filterProcedures([birth, land], { q: "giay chung" }).map((p) => p.id), [2, 1]);
  assert.deepEqual(filterProcedures([birth, land], { category: "dat-dai" }).map((p) => p.id), [2]);
  assert.equal(slugify("Đăng ký  khai sinh!"), "dang-ky-khai-sinh");
});

test("trợ lý: chỉ đưa thủ tục khớp câu hỏi, gọn trong giới hạn", () => {
  const k = knowledgeFor([birth, land], "làm giấy khai sinh cho con cần gì?");
  assert.match(k, /### Đăng ký khai sinh/);
  assert.match(k, /Giấy chứng sinh/);
  assert.doesNotMatch(k, /quyền sử dụng đất/);
  assert.equal(knowledgeFor([birth], "thời tiết hôm nay"), "");
  assert.ok(knowledgeFor([birth, land], "khai sinh đất", 120).length <= 120);
});

test("câu trả lời luôn có lời nhắc xác nhận tại UBND", () => {
  assert.ok(withDisclaimer("Cần tờ khai.").endsWith(DISCLAIMER));
  assert.equal(withDisclaimer(`Cần tờ khai. ${DISCLAIMER}`), `Cần tờ khai. ${DISCLAIMER}`);
  assert.equal(withDisclaimer(""), "");
});
