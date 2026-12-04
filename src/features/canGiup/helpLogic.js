// Cần giúp đỡ (#19): logic thuần, test bằng node --test.

export const URGENCY = {
  urgent: { label: "Khẩn cấp", color: "error", rank: 0 },
  medium: { label: "Cần sớm", color: "warning", rank: 1 },
  normal: { label: "Bình thường", color: "default", rank: 2 },
};
export const STATUS = {
  pending: "Đang cần giúp",
  in_progress: "Đang được hỗ trợ",
  completed: "Đã hoàn thành",
  closed: "Đã đóng",
};
// Tiền chưa nhận qua web (chờ UBND/Mặt trận đồng ý): không có lựa chọn "money" ở form công khai
export const SUPPORT_TYPES = [
  { key: "labor", label: "Công sức" },
  { key: "time", label: "Thời gian" },
  { key: "goods", label: "Hàng hóa, vật dụng" },
];

const httpsOnly = (list) => (Array.isArray(list) ? list : []).filter((u) => /^https:\/\/[^\s<>"]+$/i.test(String(u || "")));

/** Bản ghi view requests_public → dạng hiển thị; bản chưa xác minh hoặc thiếu tóm tắt → null. */
export function normalizeHelp(row) {
  if (!row || typeof row !== "object" || !row.verified_at || !String(row.public_summary || "").trim()) return null;
  return {
    id: row.id,
    title: String(row.title || "").trim(),
    urgency: URGENCY[row.urgency] ? row.urgency : "normal",
    category: row.category || "",
    summary: String(row.public_summary).trim(),
    area: String(row.public_area || "").trim(),
    images: httpsOnly(row.public_images).slice(0, 6),
    status: STATUS[row.status] ? row.status : "pending",
    volunteers: Math.max(0, Number(row.volunteers_count) || 0),
    created_at: row.created_at,
  };
}

/** Đang cần (khẩn cấp trước), rồi đang hỗ trợ, cuối cùng đã xong; cùng nhóm thì mới trước. */
export function sortHelp(list, { urgency = "" } = {}) {
  const order = { pending: 0, in_progress: 1, completed: 2, closed: 3 };
  return list
    .filter((r) => r && r.status !== "closed" && (!urgency || r.urgency === urgency))
    .sort((a, b) => order[a.status] - order[b.status] || URGENCY[a.urgency].rank - URGENCY[b.urgency].rank
      || String(b.created_at || "").localeCompare(String(a.created_at || "")));
}

const PHONE_RE = /^(?:\+?84|0)(?:3|5|7|8|9)\d{8}$/;
/** Form "Đăng ký giúp" → { payload, errors }. */
export function validateVolunteer(form, requestId) {
  const errors = {};
  const name = String(form.name || "").trim();
  const phone = String(form.phone || "").replace(/[\s.-]/g, "");
  const description = String(form.description || "").trim();
  if (name.length < 2) errors.name = "Bà con ghi họ tên giúp nha.";
  if (!PHONE_RE.test(phone)) errors.phone = "Số điện thoại di động gồm 10 số, ví dụ 0912 345 678.";
  if (!SUPPORT_TYPES.some((t) => t.key === form.support_type)) errors.support_type = "Chọn cách bà con muốn giúp.";
  if (description.length < 5) errors.description = "Ghi ngắn bà con giúp được gì (ít nhất 5 ký tự).";
  if (description.length > 500) errors.description = "Tối đa 500 ký tự.";
  if (!Number.isInteger(Number(requestId)) || Number(requestId) <= 0) errors.request = "Không xác định được hồ sơ.";
  return { payload: { request_id: Number(requestId), name, phone, support_type: form.support_type, description }, errors };
}

/** Kiểm admin khi xác minh hồ sơ: cần tóm tắt công khai đã bỏ thông tin nhạy cảm + người xác minh. */
export function validateVerify(form) {
  const errors = {};
  const summary = String(form.public_summary || "").trim();
  if (summary.length < 20) errors.public_summary = "Viết tóm tắt công khai ít nhất 20 ký tự (không ghi họ tên, SĐT, số nhà).";
  if (PHONE_RE.test(summary.replace(/[\s.-]/g, "")) || /(?:\+?84|0)[35789](?:[\s.-]?\d){8}/.test(summary)) errors.public_summary = "Tóm tắt công khai đang có số điện thoại, hãy bỏ ra.";
  if (!String(form.verified_by || "").trim()) errors.verified_by = "Ghi người xác minh (họ tên, đơn vị).";
  return errors;
}
