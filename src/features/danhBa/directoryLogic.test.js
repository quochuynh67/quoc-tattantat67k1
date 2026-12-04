// Chạy: node --test src/features/danhBa/directoryLogic.test.js
import test from "node:test";
import assert from "node:assert/strict";
import {
  fold, filterEntries, groupEntries, listHamlets, normalizePhone, isMobile, formatPhone, zaloHref, directionsHref,
  parseCsv, parseCategory, validateEntry, csvToEntries, entriesToCsv, CSV_TEMPLATE, friendlyDirectoryError,
} from "./directoryLogic.js";

const DATA = [
  { id: 1, category: "health", name: "Trạm Y tế xã Phú Tân", phone: "02963123456", address: "Ấp Phú Hữu", hamlet: "Phú Hữu", sort_order: 1 },
  { id: 2, category: "school", name: "Trường Tiểu học Phú Tân A", phone: "0912345678", hamlet: "Phú Đông", sort_order: 1 },
  { id: 3, category: "emergency", name: "Cấp cứu y tế", phone: "115", sort_order: 3 },
  { id: 4, category: "hamlet", name: "Trưởng ấp Phú Hữu", phone: "0987654321", zalo: "0987654321", hamlet: "Phú Hữu", latitude: 10.6, longitude: 105.3 },
  { id: 5, category: "emergency", name: "Công an", phone: "113", sort_order: 1 },
];

test("tìm không dấu, nhiều từ, theo SĐT", () => {
  assert.equal(fold("  Trạm  Y tế ĐỒNG "), "tram y te dong");
  assert.deepEqual(filterEntries(DATA, { query: "tram y te" }).map((e) => e.id), [1]);
  assert.deepEqual(filterEntries(DATA, { query: "PHU HUU" }).map((e) => e.id), [1, 4]);
  assert.deepEqual(filterEntries(DATA, { query: "truong phu" }).map((e) => e.id), [2, 4]);
  assert.deepEqual(filterEntries(DATA, { query: "0912 345" }).map((e) => e.id), [2]);
  assert.deepEqual(filterEntries(DATA, { query: "khẩn cấp" }).map((e) => e.id), [3, 5]); // khớp nhãn nhóm
  assert.equal(filterEntries(DATA, { query: "xyz" }).length, 0);
});

test("lọc theo nhóm và ấp; gom nhóm theo thứ tự", () => {
  assert.deepEqual(filterEntries(DATA, { category: "emergency" }).map((e) => e.id), [3, 5]);
  assert.deepEqual(filterEntries(DATA, { hamlet: "phu huu" }).map((e) => e.id), [1, 4]);
  const groups = groupEntries(DATA);
  assert.deepEqual(groups.map((g) => g.key), ["emergency", "health", "school", "hamlet"]);
  assert.deepEqual(groups[0].items.map((e) => e.id), [5, 3]);
  assert.deepEqual(listHamlets(DATA), ["Phú Đông", "Phú Hữu"]);
});

test("SĐT: chuẩn hóa, định dạng, Zalo chỉ cho di động", () => {
  assert.equal(normalizePhone(""), null);
  assert.equal(normalizePhone("+84 912.345.678"), "0912345678");
  assert.equal(normalizePhone("84912345678"), "0912345678");
  assert.equal(normalizePhone("(0296) 3 123 456"), "02963123456");
  assert.equal(normalizePhone("113"), "113");
  assert.equal(normalizePhone("1900 1006"), "19001006");
  assert.equal(normalizePhone("12"), undefined);
  assert.equal(normalizePhone("09abc"), undefined);
  assert.ok(isMobile("0912345678"));
  assert.ok(!isMobile("02963123456"));
  assert.equal(formatPhone("0912345678"), "0912 345 678");
  assert.equal(formatPhone("02963123456"), "0296 3123 456");
  assert.equal(formatPhone("19001006"), "1900 1006");
  assert.equal(formatPhone("115"), "115");
  assert.equal(zaloHref(DATA[1]), "https://zalo.me/0912345678");
  assert.equal(zaloHref(DATA[0]), null);
  assert.equal(zaloHref({ phone: "02963123456", zalo: "0911111111" }), "https://zalo.me/0911111111");
});

test("chỉ đường: tọa độ trước, rồi địa chỉ, không có thì null", () => {
  assert.equal(directionsHref(DATA[3]), "https://www.google.com/maps/dir/?api=1&destination=10.6,105.3");
  assert.match(directionsHref(DATA[0]), /destination=%E1%BA%A4p%20Ph%C3%BA%20H%E1%BB%AFu%2C%20Ph%C3%BA%20T%C3%A2n%2C%20An%20Giang$/);
  assert.equal(directionsHref(DATA[2]), null);
});

test("CSV: ngoặc kép, xuống dòng trong ô, chấm phẩy, BOM", () => {
  assert.deepEqual(parseCsv('\uFEFFa,b\r\n"x, ""y""","dòng 1\ndòng 2"\n\n'), [["a", "b"], ['x, "y"', "dòng 1\ndòng 2"]]);
  assert.deepEqual(parseCsv("a;b\n1,5;2"), [["a", "b"], ["1,5", "2"]]);
});

test("nhóm nhận khóa hoặc nhãn tiếng Việt", () => {
  assert.equal(parseCategory("health"), "health");
  assert.equal(parseCategory("Trạm y tế"), "health");
  assert.equal(parseCategory("UBND"), "government");
  assert.equal(parseCategory("Ấp / khóm"), "hamlet");
  assert.equal(parseCategory("Đường dây nóng"), "hotline");
  assert.equal(parseCategory("abc"), undefined);
});

test("kiểm một dòng", () => {
  assert.match(validateEntry({ category: "x", name: "A" }).error, /nhóm/);
  assert.match(validateEntry({ category: "health", name: "" }).error, /tên/);
  assert.match(validateEntry({ category: "health", name: "Trạm" }).error, /ít nhất/);
  assert.match(validateEntry({ category: "health", name: "Trạm", phone: "12" }).error, /SĐT/);
  assert.match(validateEntry({ category: "health", name: "Trạm", phone: "115", zalo: "02963123456" }).error, /Zalo/);
  assert.match(validateEntry({ category: "health", name: "Trạm", phone: "115", latitude: "10.6" }).error, /cả vĩ độ/);
  assert.match(validateEntry({ category: "health", name: "Trạm", phone: "115", latitude: "abc", longitude: "1" }).error, /số/);
  const { row } = validateEntry({ category: "Y tế", name: "  Trạm   y tế ", phone: "0296 3123 456", latitude: "10,65", longitude: "105.28", published: "không" });
  assert.equal(row.category, "health");
  assert.equal(row.name, "Trạm y tế");
  assert.equal(row.phone, "02963123456");
  assert.equal(row.latitude, 10.65);
  assert.equal(row.published, false);
  assert.equal(row.sort_order, 100);
  assert.equal(validateEntry({ category: "health", name: "Trạm", address: "Ấp 1" }).row.published, true);
});

test("CSV → dòng hợp lệ + lỗi theo số dòng; xuất rồi nhập lại giữ nguyên", () => {
  const csv = "Nhóm,Tên,Số điện thoại,Địa chỉ\nY tế,Trạm y tế,0296 3123 456,Ấp 1\nabc,Sai nhóm,115,\nY tế,Trạm y tế,0296 3123 999,Ấp 1\n";
  const { rows, errors } = csvToEntries(csv);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].phone, "02963123999"); // trùng tên trong file: lấy dòng sau
  assert.deepEqual(errors, ['Dòng 3: nhóm "abc" không hợp lệ']);
  assert.match(csvToEntries("Tên\nA").errors[0], /Thiếu cột: Nhóm/);

  const back = csvToEntries(entriesToCsv(DATA.map((e) => ({ ...e, note: 'Có "ngoặc", phẩy\nvà dòng mới', published: e.id !== 2 }))));
  assert.deepEqual(back.errors, []);
  assert.equal(back.rows.length, DATA.length);
  const tram = back.rows.find((r) => r.name === "Trạm Y tế xã Phú Tân");
  assert.equal(tram.note, 'Có "ngoặc", phẩy và dòng mới');
  assert.equal(back.rows.find((r) => r.name.startsWith("Trường")).published, false);
  assert.equal(back.rows.find((r) => r.name === "Trưởng ấp Phú Hữu").latitude, 10.6);
});

test("CSV xuất chặn công thức Excel; file mẫu đọc được tiêu đề", () => {
  const csv = entriesToCsv([{ category: "other", name: "=HYPERLINK(\"x\")", phone: "115" }]);
  assert.match(csv, /'=HYPERLINK/);
  const { errors } = csvToEntries(CSV_TEMPLATE);
  assert.ok(errors.every((e) => /^Dòng \d+:/.test(e)));
});

test("lỗi thân thiện", () => {
  assert.match(friendlyDirectoryError({ message: 'relation "public.directory" does not exist' }), /migration/);
  assert.match(friendlyDirectoryError({ message: "duplicate key value violates unique constraint \"directory_category_name_key\"" }), /cùng tên/);
});

test("CSV thiếu cột: chỉ ghi cột có trong file, không xóa địa chỉ/tọa độ, không bật hiển thị (rủi ro QA 03/12)", () => {
  const { rows, errors, columns } = csvToEntries("Nhóm,Tên,SĐT\ngovernment,UBND xã Phú Tân,0296 3123 456\n");
  assert.deepEqual(errors, []);
  assert.deepEqual(columns.sort(), ["category", "name", "phone"]);
  assert.deepEqual(Object.keys(rows[0]).sort(), ["category", "name", "phone"]);
  for (const k of ["address", "latitude", "longitude", "published", "sort_order", "note"]) assert.ok(!(k in rows[0]), k);
});
