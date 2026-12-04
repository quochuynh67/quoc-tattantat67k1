// Logic thuần của Danh bạ xã (không import Supabase để test bằng node --test).
// Ràng buộc phải khớp supabase/directory_migration.sql.

export const CATEGORIES = [
  { key: "emergency", label: "Khẩn cấp", icon: "🆘", color: "#c62828" },
  { key: "hotline", label: "Đường dây nóng", icon: "☎️", color: "#6a1b9a" },
  { key: "government", label: "UBND & cơ quan xã", icon: "🏛️", color: "#1565c0" },
  { key: "health", label: "Y tế", icon: "🏥", color: "#2e7d32" },
  { key: "school", label: "Trường học", icon: "🏫", color: "#ef6c00" },
  { key: "hamlet", label: "Ấp / khóm", icon: "🏘️", color: "#5d4037" },
  { key: "utility", label: "Điện, nước, dịch vụ", icon: "💡", color: "#00838f" },
  { key: "other", label: "Khác", icon: "📌", color: "#546e7a" },
];
export const CATEGORY_BY_KEY = Object.fromEntries(CATEGORIES.map((c) => [c.key, c]));

// Nhãn tiếng Việt gõ trong CSV → khóa nhóm
const CATEGORY_ALIASES = {
  "khan cap": "emergency", "cap cuu": "emergency",
  "duong day nong": "hotline", "tong dai": "hotline", "hotline": "hotline",
  "ubnd": "government", "ubnd & co quan xa": "government", "co quan": "government", "chinh quyen": "government", "co quan xa": "government",
  "y te": "health", "tram y te": "health",
  "truong hoc": "school", "truong": "school",
  "ap": "hamlet", "khom": "hamlet", "ap / khom": "hamlet", "ap/khom": "hamlet",
  "dien, nuoc, dich vu": "utility", "dich vu": "utility", "dien nuoc": "utility",
  "khac": "other",
};

// Danh bạ dự phòng khi chưa tải được từ server (mất mạng, chưa chạy migration). Khớp dữ liệu ban đầu trong migration.
export const FALLBACK_ENTRIES = [
  { id: "fb-113", category: "emergency", name: "Công an", phone: "113", note: "An ninh, trật tự", working_hours: "24/7", sort_order: 1 },
  { id: "fb-114", category: "emergency", name: "Cứu hỏa, cứu nạn cứu hộ", phone: "114", note: "Cháy nổ, cứu hộ", working_hours: "24/7", sort_order: 2 },
  { id: "fb-115", category: "emergency", name: "Cấp cứu y tế", phone: "115", note: "Hỗ trợ y tế khẩn cấp", working_hours: "24/7", sort_order: 3 },
  { id: "fb-111", category: "hotline", name: "Tổng đài bảo vệ trẻ em", phone: "111", note: "Miễn phí", working_hours: "24/7", sort_order: 10 },
  { id: "fb-1022", category: "hotline", name: "Tổng đài dịch vụ công", phone: "1022", note: "Hỏi thủ tục hành chính", sort_order: 11 },
  { id: "fb-evn", category: "utility", name: "Điện lực miền Nam (CSKH)", phone: "19001006", note: "Báo mất điện, sự cố điện", working_hours: "24/7", sort_order: 20 },
];

// Tâm bản đồ: Phú Tân, An Giang (cùng điểm với Phản ánh)
export const MAP_CENTER = [10.655, 105.285];

/** Bỏ dấu tiếng Việt, chữ thường, gộp khoảng trắng: "Trạm Y tế" → "tram y te". */
export function fold(s) {
  return String(s ?? "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d").replace(/Đ/g, "D")
    .toLowerCase().replace(/\s+/g, " ").trim();
}

const searchText = (e) => fold([
  e.name, e.address, e.hamlet, e.note, e.contact_person, e.working_hours,
  CATEGORY_BY_KEY[e.category]?.label, e.phone, e.zalo,
].filter(Boolean).join(" "));

/** Lọc theo nhóm, ấp và từ khóa (không dấu, mọi từ đều phải khớp; gõ số thì khớp SĐT bỏ khoảng trắng). */
export function filterEntries(entries, { query = "", category = "", hamlet = "" } = {}) {
  const tokens = fold(query).split(" ").filter(Boolean);
  return entries.filter((e) => {
    if (category && e.category !== category) return false;
    if (hamlet && fold(e.hamlet) !== fold(hamlet)) return false;
    if (!tokens.length) return true;
    const text = searchText(e);
    return tokens.every((t) => text.includes(/^[0-9.\s-]+$/.test(t) ? t.replace(/[.\s-]/g, "") : t));
  });
}

/** Sắp xếp: theo thứ tự nhóm, rồi sort_order, rồi tên (theo tiếng Việt). */
export function sortEntries(entries) {
  const rank = Object.fromEntries(CATEGORIES.map((c, i) => [c.key, i]));
  return [...entries].sort((a, b) =>
    (rank[a.category] ?? 99) - (rank[b.category] ?? 99)
    || (a.sort_order ?? 100) - (b.sort_order ?? 100)
    || String(a.name).localeCompare(String(b.name), "vi"));
}

/** Gom theo nhóm (giữ thứ tự CATEGORIES), bỏ nhóm rỗng. */
export function groupEntries(entries) {
  const sorted = sortEntries(entries);
  return CATEGORIES.map((c) => ({ ...c, items: sorted.filter((e) => e.category === c.key) })).filter((g) => g.items.length);
}

/** Danh sách ấp có trong dữ liệu, sắp theo tiếng Việt. */
export const listHamlets = (entries) =>
  [...new Set(entries.map((e) => (e.hamlet || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "vi"));

/** SĐT → chỉ chữ số ("+84 912.345.678" → "0912345678"). Rỗng → null; sai → undefined. */
export function normalizePhone(input) {
  const raw = String(input ?? "").trim();
  if (!raw) return null;
  if (/[^0-9+\s.()-]/.test(raw)) return undefined;
  const digits = raw.replace(/[\s.()-]/g, "").replace(/^\+84/, "0").replace(/^84(?=[0-9]{9}$)/, "0");
  return /^[0-9]{3,12}$/.test(digits) ? digits : undefined;
}

/** Số có dùng Zalo được không: di động Việt Nam 10 số. */
export const isMobile = (phone) => /^0[35789][0-9]{8}$/.test(phone || "");

/** Hiển thị dễ đọc: 0912345678 → "0912 345 678"; 02963123456 → "0296 3123 456"; 19001006 → "1900 1006". */
export function formatPhone(phone) {
  const p = String(phone || "");
  if (/^0[0-9]{9}$/.test(p)) return `${p.slice(0, 4)} ${p.slice(4, 7)} ${p.slice(7)}`;
  if (/^0[0-9]{10}$/.test(p)) return `${p.slice(0, 4)} ${p.slice(4, 8)} ${p.slice(8)}`;
  if (/^1[89]00[0-9]{4,6}$/.test(p)) return `${p.slice(0, 4)} ${p.slice(4)}`;
  return p;
}

export const telHref = (phone) => (phone ? `tel:${phone}` : null);

/** Link Zalo: số Zalo riêng nếu có, không thì SĐT nếu là di động. */
export function zaloHref(entry) {
  const n = entry.zalo || (isMobile(entry.phone) ? entry.phone : null);
  return n ? `https://zalo.me/${n}` : null;
}

export const hasCoords = (e) => Number.isFinite(e?.latitude) && Number.isFinite(e?.longitude);

/** Chỉ đường Google Maps: theo tọa độ nếu có, không thì theo địa chỉ (+ "Phú Tân, An Giang"). */
export function directionsHref(entry) {
  if (hasCoords(entry)) return `https://www.google.com/maps/dir/?api=1&destination=${entry.latitude},${entry.longitude}`;
  if (!entry.address) return null;
  const q = /phú tân|phu tan/i.test(entry.address) ? entry.address : `${entry.address}, Phú Tân, An Giang`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`;
}

// ── CSV ──────────────────────────────────────────────────────────────

export const CSV_COLUMNS = [
  ["category", "Nhóm"], ["name", "Tên"], ["phone", "SĐT"], ["zalo", "Zalo"], ["contact_person", "Người liên hệ"],
  ["address", "Địa chỉ"], ["hamlet", "Ấp/khóm"], ["working_hours", "Giờ làm việc"],
  ["latitude", "Vĩ độ"], ["longitude", "Kinh độ"], ["note", "Ghi chú"], ["sort_order", "Thứ tự"], ["published", "Hiển thị"],
];
const HEADER_TO_KEY = Object.fromEntries(CSV_COLUMNS.flatMap(([k, label]) => [[fold(k), k], [fold(label), k]]));
Object.assign(HEADER_TO_KEY, { "so dien thoai": "phone", "dien thoai": "phone", "ten don vi": "name", "lat": "latitude", "lng": "longitude", "lon": "longitude", "gio lam viec": "working_hours" });

/** Đọc CSV (RFC 4180: ngoặc kép, xuống dòng trong ô; tự nhận dấu phẩy, chấm phẩy hoặc tab; bỏ BOM). */
export function parseCsv(text) {
  const src = String(text ?? "").replace(/^\uFEFF/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] || "";
  const count = (ch) => firstLine.split(ch).length - 1;
  const delim = [";", "\t", ","].reduce((best, d) => (count(d) > count(best) ? d : best), ",");
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === delim) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

const parseNumber = (v) => {
  const s = String(v ?? "").trim().replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
};
const parseBool = (v) => {
  const s = fold(v);
  if (!s) return true;
  if (["0", "false", "khong", "an", "no", "n"].includes(s)) return false;
  return true;
};

/** Nhận nhóm theo khóa ("health") hoặc nhãn tiếng Việt ("Trạm y tế"). */
export function parseCategory(v) {
  const s = fold(v);
  if (CATEGORY_BY_KEY[s]) return s;
  if (CATEGORY_ALIASES[s]) return CATEGORY_ALIASES[s];
  const byLabel = CATEGORIES.find((c) => fold(c.label) === s);
  return byLabel?.key;
}

const clean = (v, max) => {
  const s = String(v ?? "").trim().replace(/\s+/g, " ");
  return s ? s.slice(0, max) : null;
};

/** Kiểm một dòng (từ form hoặc CSV) → { row } hoặc { error }. */
export function validateEntry(input) {
  const category = parseCategory(input.category);
  if (!category) return { error: `nhóm "${input.category ?? ""}" không hợp lệ` };
  const name = clean(input.name, 160);
  if (!name || name.length < 2) return { error: "thiếu tên" };
  const phone = normalizePhone(input.phone);
  if (phone === undefined) return { error: `SĐT "${input.phone}" không hợp lệ` };
  let zalo = normalizePhone(input.zalo);
  if (zalo === undefined || (zalo && !isMobile(zalo))) return { error: `số Zalo "${input.zalo}" phải là di động 10 số` };
  const latitude = parseNumber(input.latitude);
  const longitude = parseNumber(input.longitude);
  if (Number.isNaN(latitude) || Number.isNaN(longitude)) return { error: "tọa độ không phải số" };
  if ((latitude === null) !== (longitude === null)) return { error: "cần cả vĩ độ lẫn kinh độ" };
  if (latitude !== null && (Math.abs(latitude) > 90 || Math.abs(longitude) > 180)) return { error: "tọa độ ngoài phạm vi" };
  const address = clean(input.address, 300);
  if (!phone && !zalo && !address) return { error: "cần ít nhất SĐT, Zalo hoặc địa chỉ" };
  const sortRaw = parseNumber(input.sort_order);
  if (Number.isNaN(sortRaw)) return { error: "thứ tự phải là số" };
  return {
    row: {
      category, name, phone, zalo: zalo || null,
      contact_person: clean(input.contact_person, 120), address, hamlet: clean(input.hamlet, 80),
      working_hours: clean(input.working_hours, 200), latitude, longitude, note: clean(input.note, 500),
      sort_order: sortRaw === null ? 100 : Math.round(sortRaw),
      published: typeof input.published === "boolean" ? input.published : parseBool(input.published),
    },
  };
}

/** CSV → { rows, errors } (errors: "Dòng n: …", đánh số theo file, dòng tiêu đề là 1). Tên trùng trong file: lấy dòng sau. */
export function csvToEntries(text) {
  const table = parseCsv(text);
  if (!table.length) return { rows: [], errors: ["File trống."] };
  const header = table[0].map((h) => HEADER_TO_KEY[fold(h)] || null);
  const missing = ["category", "name"].filter((k) => !header.includes(k));
  if (missing.length) return { rows: [], errors: [`Thiếu cột: ${missing.map((k) => CSV_COLUMNS.find(([c]) => c === k)[1]).join(", ")}. Hãy dùng file mẫu.`] };
  // Chỉ ghi các cột CÓ trong file: nhập lại CSV thiếu cột không được xóa địa chỉ/tọa độ hay bật hiển thị
  // mục đang ẩn (rủi ro QA 03/12). Mục mới thiếu cột thì lấy mặc định của DB.
  const columns = [...new Set(header.filter(Boolean))];
  const byKey = new Map();
  const errors = [];
  table.slice(1).forEach((cells, i) => {
    const obj = {};
    header.forEach((k, j) => { if (k) obj[k] = cells[j]; });
    const { row, error } = validateEntry(obj);
    if (error) errors.push(`Dòng ${i + 2}: ${error}`);
    else byKey.set(`${row.category}|${row.name}`, Object.fromEntries(columns.filter((k) => k in row).map((k) => [k, row[k]])));
  });
  return { rows: [...byKey.values()], errors, columns };
}

const csvCell = (v) => {
  const s = v === null || v === undefined ? "" : String(v);
  // Chặn công thức khi mở bằng Excel (CSV injection)
  const safe = /^[=+\-@\t\r]/.test(s) && !/^-?[0-9.]+$/.test(s) ? `'${s}` : s;
  return /[",;\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** Xuất CSV (có BOM để Excel đọc đúng tiếng Việt); nhóm ghi bằng khóa để nhập lại được. */
export function entriesToCsv(entries) {
  const head = CSV_COLUMNS.map(([, label]) => label).join(",");
  const lines = sortEntries(entries).map((e) => CSV_COLUMNS.map(([k]) => csvCell(k === "published" ? (e.published === false ? "0" : "1") : e[k])).join(","));
  return "\uFEFF" + [head, ...lines].join("\r\n") + "\r\n";
}

export const CSV_TEMPLATE = "\uFEFF" + [
  CSV_COLUMNS.map(([, label]) => label).join(","),
  'government,UBND xã Phú Tân,02963xxxxxx,,Văn phòng,"Ấp …, xã Phú Tân",,"T2–T6: 7:00–11:00, 13:00–17:00",10.655,105.285,Tiếp dân sáng thứ Năm,1,1',
  "health,Trạm y tế xã Phú Tân,,,,,,,,,,,0",
  "hamlet,Trưởng ấp …,09xxxxxxxx,09xxxxxxxx,Ông/Bà …,,Ấp …,,,,,,0",
].join("\r\n") + "\r\n";

/** Lỗi Supabase → câu dễ hiểu. */
export function friendlyDirectoryError(err) {
  const msg = String(err?.message || err || "");
  if (/relation .* does not exist|schema cache|Could not find the table/i.test(msg)) return "Máy chủ chưa sẵn sàng (chưa chạy migration directory_migration.sql).";
  if (/JWT|not authenticated|permission denied|row-level security/i.test(msg)) return "Không có quyền thực hiện. Đăng nhập lại bằng tài khoản admin.";
  if (/directory_category_name_key|duplicate key|unique/i.test(msg)) return "Đã có mục cùng tên trong nhóm này.";
  if (/directory_reachable/i.test(msg)) return "Cần ít nhất SĐT, Zalo hoặc địa chỉ.";
  if (/Failed to fetch|NetworkError|network|abort/i.test(msg)) return "Mất kết nối mạng, thử lại sau nha.";
  return msg || "Có lỗi xảy ra, thử lại sau nha.";
}
