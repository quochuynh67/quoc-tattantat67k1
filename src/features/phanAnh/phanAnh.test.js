// Chạy: node --test src/features/phanAnh/
import test from "node:test";
import assert from "node:assert/strict";
import {
  generateCode, normalizeCode, isValidCode, normalizePhone, validateReport, checkPhoto, safeFileName,
  computeStats, formatDuration, reportsToCsv, filterReports, friendlyReportError,
} from "./reportLogic.js";

test("mã tra cứu: đúng định dạng, đủ ngẫu nhiên, chuẩn hóa khi gõ", () => {
  const code = generateCode(() => new Uint8Array([0, 1, 31, 32, 255, 100, 7, 8]));
  assert.equal(code, "PA-23Z2Z69A");
  assert.ok(isValidCode(code));
  const many = new Set(Array.from({ length: 2000 }, () => generateCode()));
  assert.equal(many.size, 2000);
  for (const c of many) assert.ok(isValidCode(c), c);
  assert.equal(normalizeCode(" pa-23z2 zn9a "), "PA-23Z2ZN9A");
  assert.equal(normalizeCode("23Z2ZN9A"), "PA-23Z2ZN9A");
  assert.equal(normalizeCode("PA23Z2ZN9A"), "PA-23Z2ZN9A");
  assert.equal(normalizeCode("pa23z2zn"), "PA-PA23Z2ZN");
  assert.ok(!isValidCode("PA-0OI1ABCD"));
  assert.ok(!isValidCode("PA-ABC"));
});

test("SĐT: tùy chọn, chuẩn hóa +84", () => {
  assert.equal(normalizePhone(""), null);
  assert.equal(normalizePhone("+84 912.345.678"), "0912345678");
  assert.equal(normalizePhone("0912 345 678"), "0912345678");
  assert.equal(normalizePhone("12345"), undefined);
});

test("kiểm form: cần loại, mô tả, vị trí hoặc địa điểm", () => {
  const empty = validateReport({});
  assert.deepEqual(Object.keys(empty.errors).sort(), ["category", "description", "locationText"]);
  const ok = validateReport({ category: "road", description: "  Ổ gà lớn trước cổng chợ  ", position: { lat: 10.6512345678, lng: 105.3 }, phone: "" });
  assert.deepEqual(ok.errors, {});
  assert.deepEqual(ok.payload, {
    category: "road", description: "Ổ gà lớn trước cổng chợ", location_text: null, hamlet: null,
    latitude: 10.651235, longitude: 105.3, contact_phone: null,
  });
  const textOnly = validateReport({ category: "trash", description: "Rác đổ ven kênh nhiều ngày", locationText: "Cầu Phú Hòa", phone: "091234" });
  assert.equal(textOnly.errors.phone, "Số điện thoại chưa đúng (10 số, bắt đầu bằng 0)");
  assert.equal(validateReport({ category: "x", description: "Rác đổ ven kênh nhiều ngày", position: { lat: 50, lng: 2 } }).errors.position, "Vị trí nằm ngoài Việt Nam");
});

test("ảnh: loại và dung lượng, tên file an toàn", () => {
  assert.equal(checkPhoto({ type: "image/svg+xml", size: 10 }), "Chỉ nhận ảnh JPG, PNG, WEBP, HEIC");
  assert.equal(checkPhoto({ type: "image/jpeg", size: 6 * 1024 * 1024 }), "Ảnh lớn hơn 5 MB");
  assert.equal(checkPhoto({ type: "image/jpeg", size: 1000 }), null);
  assert.equal(safeFileName("Đường ổ gà (1).HEIC", 2), "2_Duong_o_ga_1_.jpg");
  assert.match(safeFileName("../../etc/passwd", 0), /^0_[A-Za-z0-9_-]+\.jpg$/);
});

const rows = [
  { code: "PA-A", status: "done", category: "road", hamlet: "Ấp 1", created_at: "2026-12-01T00:00:00Z", received_at: "2026-12-01T02:00:00Z", done_at: "2026-12-02T00:00:00Z", assigned_to: "u1", description: "a", contact_phone: "0912345678" },
  { code: "PA-B", status: "done", category: "road", hamlet: "Ấp 1", created_at: "2026-12-01T00:00:00Z", received_at: "2026-12-01T04:00:00Z", done_at: "2026-12-03T00:00:00Z", description: "=HYPERLINK(\"x\")" },
  { code: "PA-C", status: "new", category: "trash", hamlet: null, created_at: "2026-11-25T00:00:00Z", description: "rác" },
  { code: "PA-D", status: "processing", category: "power", hamlet: "Ấp 2", created_at: "2026-12-02T00:00:00Z", received_at: "2026-12-02T01:00:00Z", description: "đèn" },
];

test("thống kê: thời gian tiếp nhận/xử lý, quá hạn", () => {
  const s = computeStats(rows, new Date("2026-12-03T00:00:00Z"));
  assert.equal(s.total, 4);
  assert.equal(s.byStatus.done, 2);
  assert.equal(s.byStatus.new, 1);
  assert.equal(s.resolveAvgHours, 36);
  assert.equal(s.resolveMedianHours, 36);
  assert.equal(s.receiveMedianHours, 2);
  assert.equal(s.overdue, 1);
  assert.deepEqual({ ...s.byHamlet["Ấp 1"] }, { total: 2, open: 0, done: 2 });
  assert.deepEqual(s.byHamlet["Chưa rõ ấp"], { total: 1, open: 1, done: 0 });
  assert.equal(computeStats([]).resolveAvgHours, null);
  assert.equal(formatDuration(null), "—");
  assert.equal(formatDuration(0.25), "15 phút");
  assert.equal(formatDuration(3.5), "3,5 giờ");
  assert.equal(formatDuration(60), "2,5 ngày");
});

test("xuất CSV: BOM, tên người xử lý, chặn công thức Excel", () => {
  const csv = reportsToCsv(rows, { u1: "Anh Ba" });
  assert.ok(csv.startsWith("﻿Mã,Ngày gửi"));
  const lines = csv.slice(1).split("\r\n");
  assert.equal(lines.length, 5);
  assert.match(lines[1], /Anh Ba/);
  assert.match(lines[1], /,24,/);
  assert.match(lines[2], /"'=HYPERLINK\(""x""\)"/);
});

test("lọc hàng đợi", () => {
  assert.deepEqual(filterReports(rows, { status: "open" }).map((r) => r.code), ["PA-C", "PA-D"]);
  assert.deepEqual(filterReports(rows, { hamlet: "__none" }).map((r) => r.code), ["PA-C"]);
  assert.deepEqual(filterReports(rows, { assignee: "u1" }).map((r) => r.code), ["PA-A"]);
  assert.deepEqual(filterReports(rows, { q: "0912" }).map((r) => r.code), ["PA-A"]);
  assert.deepEqual(filterReports(rows, { category: "road", status: "done" }).length, 2);
});

test("thông báo lỗi dễ hiểu", () => {
  assert.match(friendlyReportError({ code: "PGRST202", message: "Could not find the function" }), /đang được kích hoạt/);
  assert.match(friendlyReportError({ code: "RATE_LIMIT" }), /quá nhiều lần/);
  assert.match(friendlyReportError({ message: "result note required" }), /kết quả xử lý/);
});

// ── #41: tra cứu mã không tồn tại / sai định dạng ─────────────────────────
import { lookupOutcome, codeFormatMessage, NOT_FOUND_MESSAGE } from "./reportLogic.js";

test("#41 mã không tồn tại: RPC trả null/rỗng → notFound, không ném lỗi", () => {
  for (const v of [null, undefined, {}, [], "", 0]) assert.deepEqual(lookupOutcome(v), { kind: "notFound", report: null });
  assert.match(NOT_FOUND_MESSAGE, /Không tìm thấy phản ánh với mã này/);
});

test("#41 bản ghi thiếu mảng: bù rỗng để giao diện không vỡ", () => {
  const { kind, report } = lookupOutcome({ code: "PA-23456789", status: "new", events: null });
  assert.equal(kind, "found");
  assert.deepEqual(report.events, []);
  assert.deepEqual(report.result_photos, []);
  assert.equal(report.result_photos.length, 0);
});

test("#41 sai định dạng: lời nhắc cụ thể", () => {
  assert.match(codeFormatMessage("PA-00000000"), /không dùng số 0/);
  assert.match(codeFormatMessage("PA-ZZZZ"), /8 ký tự.*4 ký tự/);
  assert.match(codeFormatMessage(""), /PA-XXXXXXXX/);
  assert.equal(isValidCode(normalizeCode("pa 2345 6789")), true);
});

test("#41 lỗi lập trình không lộ nguyên văn cho người dân", () => {
  let err;
  try { null.result_photos; } catch (e) { err = e; }
  assert.equal(friendlyReportError(err), "Chưa thực hiện được, vui lòng thử lại sau.");
  assert.doesNotMatch(friendlyReportError(err), /Cannot read/);
});
