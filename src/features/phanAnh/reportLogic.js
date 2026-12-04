// Logic thuần của Phản ánh – kiến nghị (không import Supabase để test bằng node --test).
// Ràng buộc phải khớp supabase/citizen_reports_migration.sql.

export const CATEGORIES = [
  { key: "road", label: "Đường sá, cầu cống", icon: "🛣️" },
  { key: "trash", label: "Rác thải", icon: "🗑️" },
  { key: "power", label: "Điện, đèn đường", icon: "💡" },
  { key: "water", label: "Nước sạch, ngập úng", icon: "💧" },
  { key: "security", label: "An ninh, trật tự", icon: "🛡️" },
  { key: "environment", label: "Môi trường, ô nhiễm", icon: "🌿" },
  { key: "lost", label: "Thất lạc giấy tờ, đồ đạc", icon: "🔎" },
  { key: "other", label: "Khác", icon: "📌" },
];
export const CATEGORY_BY_KEY = Object.fromEntries(CATEGORIES.map((c) => [c.key, c]));

export const STATUSES = [
  { key: "new", label: "Mới", color: "default" },
  { key: "received", label: "Đã tiếp nhận", color: "info" },
  { key: "processing", label: "Đang xử lý", color: "warning" },
  { key: "done", label: "Đã xong", color: "success" },
  { key: "rejected", label: "Không xử lý", color: "error" },
];
export const STATUS_BY_KEY = Object.fromEntries(STATUSES.map((s) => [s.key, s]));
/** Các bước hiển thị cho người dân (không gồm "Không xử lý"). */
export const PROGRESS_STEPS = ["new", "received", "processing", "done"];

export const MAX_PHOTOS = 4;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
export const DESCRIPTION_MIN = 10;
export const DESCRIPTION_MAX = 2000;

// Tâm bản đồ: Phú Tân, An Giang
export const MAP_CENTER = [10.655, 105.285];

const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // 32 ký tự, bỏ 0/O/1/I dễ nhầm
const CODE_RE = /^PA-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/;

/** Mã tra cứu ngẫu nhiên "PA-XXXXXXXX" (40 bit). randomBytes(n) trả Uint8Array. */
export function generateCode(randomBytes = (n) => crypto.getRandomValues(new Uint8Array(n))) {
  const bytes = randomBytes(8);
  // 256 chia hết cho 32 nên lấy 5 bit thấp không lệch phân phối
  return "PA-" + Array.from(bytes, (b) => CODE_ALPHABET[b & 31]).join("");
}

/** Chuẩn hóa mã người dân gõ: chữ thường, khoảng trắng, thiếu "PA-". */
export function normalizeCode(input) {
  const s = String(input || "").toUpperCase().replace(/[\s_.]/g, "");
  // Chỉ bỏ tiền tố khi còn đủ 8 ký tự: mã "PA23Z2ZN" (8 ký tự, bắt đầu bằng PA) vẫn giữ nguyên
  const body = /^PA-/.test(s) ? s.slice(3) : /^PA.{8}$/.test(s) ? s.slice(2) : s;
  return `PA-${body}`;
}
export const isValidCode = (code) => CODE_RE.test(code);

export const NOT_FOUND_MESSAGE = "Không tìm thấy phản ánh với mã này. Bà con kiểm tra lại mã trong tin nhắn/ảnh chụp lúc gửi nha.";

/** Lời nhắc khi mã sai định dạng (#41): chỉ ra lỗi hay gặp thay vì chỉ nói "sai". */
export function codeFormatMessage(raw) {
  const body = normalizeCode(raw).slice(3);
  if (!body) return "Bà con nhập mã tra cứu dạng PA-XXXXXXXX nha.";
  if (/[01OI]/.test(body)) return "Mã tra cứu không dùng số 0, số 1, chữ O và chữ I (dễ nhầm). Bà con xem lại mã nha.";
  if (body.length !== 8) return `Mã tra cứu có 8 ký tự sau "PA-" (bà con đang nhập ${body.length} ký tự).`;
  return "Mã tra cứu có dạng PA-XXXXXXXX, chỉ gồm chữ in hoa và số.";
}

/**
 * Kết quả tra cứu (#41). RPC get_citizen_report trả null khi không có mã → "notFound" (không phải lỗi).
 * Bản ghi thiếu mảng (events, result_photos) được bù rỗng để giao diện không vỡ.
 */
export function lookupOutcome(report) {
  if (!report || typeof report !== "object" || Array.isArray(report) || !report.code) return { kind: "notFound", report: null };
  return {
    kind: "found",
    report: {
      ...report,
      events: Array.isArray(report.events) ? report.events : [],
      result_photos: Array.isArray(report.result_photos) ? report.result_photos : [],
    },
  };
}

/** SĐT Việt Nam → "0xxxxxxxxx"; rỗng → null; sai → undefined. */
export function normalizePhone(input) {
  const raw = String(input || "").trim();
  if (!raw) return null;
  const digits = raw.replace(/[\s.()-]/g, "").replace(/^\+?84/, "0");
  return /^0[0-9]{9}$/.test(digits) ? digits : undefined;
}

/** Kiểm tra form gửi phản ánh; trả { errors, payload }. */
export function validateReport(form) {
  const errors = {};
  const category = CATEGORY_BY_KEY[form.category] ? form.category : null;
  if (!category) errors.category = "Chọn loại phản ánh";
  const description = String(form.description || "").trim();
  if (description.length < DESCRIPTION_MIN) errors.description = `Mô tả ít nhất ${DESCRIPTION_MIN} ký tự`;
  if (description.length > DESCRIPTION_MAX) errors.description = `Mô tả tối đa ${DESCRIPTION_MAX} ký tự`;
  const phone = normalizePhone(form.phone);
  if (phone === undefined) errors.phone = "Số điện thoại chưa đúng (10 số, bắt đầu bằng 0)";
  const locationText = String(form.locationText || "").trim().slice(0, 200) || null;
  const hamlet = String(form.hamlet || "").trim().slice(0, 80) || null;
  const pos = form.position;
  const hasPos = pos && Number.isFinite(pos.lat) && Number.isFinite(pos.lng);
  if (hasPos && (pos.lat < 8 || pos.lat > 24 || pos.lng < 102 || pos.lng > 110)) errors.position = "Vị trí nằm ngoài Việt Nam";
  if (!hasPos && !locationText) errors.locationText = "Ghim vị trí trên bản đồ hoặc ghi địa điểm";
  return {
    errors,
    payload: {
      category, description, location_text: locationText, hamlet,
      latitude: hasPos ? round6(pos.lat) : null, longitude: hasPos ? round6(pos.lng) : null,
      contact_phone: phone || null,
    },
  };
}
const round6 = (n) => Math.round(n * 1e6) / 1e6;

/** Kiểm ảnh trước khi upload (sau khi đã nén). */
export function checkPhoto(file) {
  if (!PHOTO_TYPES.includes(file.type)) return "Chỉ nhận ảnh JPG, PNG, WEBP, HEIC";
  if (file.size > MAX_PHOTO_BYTES) return "Ảnh lớn hơn 5 MB";
  return null;
}

/** Tên file an toàn cho đường dẫn storage (khớp regex trong migration). */
export function safeFileName(name, index, ext = "jpg") {
  const base = String(name || "anh").replace(/\.[^.]*$/, "").normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d").replace(/Đ/g, "D").replace(/[^A-Za-z0-9_-]+/g, "_").slice(0, 60) || "anh";
  return `${index}_${base}.${ext}`;
}

const HOUR = 3600 * 1000;
const hoursBetween = (a, b) => (a && b ? (new Date(b) - new Date(a)) / HOUR : null);
const median = (arr) => {
  if (!arr.length) return null;
  const s = [...arr].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Thống kê hàng đợi: số theo trạng thái/loại/ấp, thời gian tiếp nhận và xử lý (giờ). */
export function computeStats(rows, now = new Date()) {
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s.key, 0]));
  const byCategory = Object.create(null);
  const byHamlet = Object.create(null);
  const receive = [];
  const resolve = [];
  let overdue = 0;
  for (const r of rows) {
    byStatus[r.status] = (byStatus[r.status] || 0) + 1;
    byCategory[r.category] = (byCategory[r.category] || 0) + 1;
    const h = r.hamlet || "Chưa rõ ấp";
    byHamlet[h] ||= { total: 0, open: 0, done: 0 };
    byHamlet[h].total += 1;
    if (r.status === "done") byHamlet[h].done += 1;
    if (!["done", "rejected"].includes(r.status)) byHamlet[h].open += 1;
    const rec = hoursBetween(r.created_at, r.received_at);
    if (rec != null && rec >= 0) receive.push(rec);
    if (r.status === "done") {
      const res = hoursBetween(r.created_at, r.done_at);
      if (res != null && res >= 0) resolve.push(res);
    }
    // Quá 48 giờ vẫn chưa tiếp nhận
    if (r.status === "new" && hoursBetween(r.created_at, now) > 48) overdue += 1;
  }
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  return {
    total: rows.length, byStatus, byCategory, byHamlet, overdue,
    receiveAvgHours: avg(receive), receiveMedianHours: median(receive),
    resolveAvgHours: avg(resolve), resolveMedianHours: median(resolve), resolvedCount: resolve.length,
  };
}

/** "3 giờ", "2,5 ngày". */
export function formatDuration(hours) {
  if (hours == null) return "—";
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} phút`;
  if (hours < 48) return `${Math.round(hours * 10) / 10} giờ`.replace(".", ",");
  return `${Math.round((hours / 24) * 10) / 10} ngày`.replace(".", ",");
}

const fmtTime = (iso) => (iso ? new Date(iso).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false }) : "");
const csvCell = (v) => {
  let s = v == null ? "" : String(v);
  // Chặn công thức khi mở bằng Excel (CSV injection)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV UTF-8 có BOM để Excel mở đúng tiếng Việt. staffById: { [uuid]: label }. */
export function reportsToCsv(rows, staffById = {}) {
  const header = ["Mã", "Ngày gửi", "Loại", "Trạng thái", "Ấp", "Địa điểm", "Vĩ độ", "Kinh độ", "Mô tả", "SĐT",
    "Người xử lý", "Tiếp nhận lúc", "Xong lúc", "Thời gian xử lý (giờ)", "Kết quả", "Ghi chú nội bộ", "Công khai"];
  const lines = rows.map((r) => [
    r.code, fmtTime(r.created_at), CATEGORY_BY_KEY[r.category]?.label || r.category, STATUS_BY_KEY[r.status]?.label || r.status,
    r.hamlet, r.location_text, r.latitude, r.longitude, r.description, r.contact_phone,
    r.assigned_to ? staffById[r.assigned_to] || r.assigned_to : "", fmtTime(r.received_at), fmtTime(r.done_at),
    r.done_at ? Math.round(hoursBetween(r.created_at, r.done_at) * 10) / 10 : "", r.result_note, r.internal_note, r.is_public ? "Có" : "Không",
  ].map(csvCell).join(","));
  return "﻿" + [header.map(csvCell).join(","), ...lines].join("\r\n");
}

/** Lọc hàng đợi phía client. */
export function filterReports(rows, { status = "", category = "", hamlet = "", assignee = "", q = "" } = {}) {
  const needle = q.trim().toLowerCase();
  return rows.filter((r) =>
    (!status || (status === "open" ? !["done", "rejected"].includes(r.status) : r.status === status))
    && (!category || r.category === category)
    && (!hamlet || (hamlet === "__none" ? !r.hamlet : r.hamlet === hamlet))
    && (!assignee || (assignee === "__none" ? !r.assigned_to : r.assigned_to === assignee))
    && (!needle || `${r.code} ${r.description} ${r.location_text || ""} ${r.contact_phone || ""}`.toLowerCase().includes(needle)));
}

/** Lỗi Supabase/Edge Function → câu dễ hiểu. */
export function friendlyReportError(err) {
  const code = String(err?.code || "");
  const msg = String(err?.message || err || "");
  if (code === "PGRST202" || code === "PGRST205" || code === "42P01" || /does not exist|Could not find/i.test(msg))
    return "Hệ thống phản ánh đang được kích hoạt, bà con vui lòng thử lại sau. Việc khẩn cấp xin gọi 113/114/115.";
  if (code === "RATE_LIMIT" || code === "PT429" || /rate limit/i.test(msg)) return "Bạn gửi hoặc tra cứu quá nhiều lần, vui lòng thử lại sau ít phút.";
  if (code === "CAPTCHA_FAILED" || /captcha/i.test(msg)) return "Xác minh chống spam chưa thành công, vui lòng thử lại.";
  if (/invalid code/i.test(msg)) return "Mã tra cứu chưa đúng (dạng PA-XXXXXXXX).";
  if (/result note required/i.test(msg)) return "Cần ghi kết quả xử lý trước khi đóng phản ánh.";
  if (/permission denied|42501|row-level security/i.test(msg)) return "Bạn không có quyền thực hiện thao tác này.";
  if (/mime|file size|exceeded the maximum|Payload too large/i.test(msg)) return "Ảnh không hợp lệ hoặc lớn hơn 5 MB.";
  if (/Failed to fetch|NETWORK|network/i.test(msg + code)) return "Mất kết nối mạng, vui lòng thử lại.";
  // Lỗi lập trình (TypeError…) không bao giờ hiện nguyên văn cho người dân (#41)
  if (err instanceof TypeError || err instanceof ReferenceError || err instanceof RangeError) return "Chưa thực hiện được, vui lòng thử lại sau.";
  return msg && msg.length < 160 ? msg : "Chưa thực hiện được, vui lòng thử lại sau.";
}
