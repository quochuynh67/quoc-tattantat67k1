// Thủ tục hành chính (#13): logic thuần, test bằng node --test. Không import gì của trình duyệt.
import { fold } from "../danhBa/directoryLogic.js";

export const CATEGORIES = [
  { key: "ho-tich", label: "Hộ tịch", icon: "👶" },
  { key: "cu-tru", label: "Cư trú", icon: "🏠" },
  { key: "chung-thuc", label: "Chứng thực", icon: "📝" },
  { key: "dat-dai", label: "Đất đai", icon: "🌾" },
  { key: "xay-dung", label: "Xây dựng", icon: "🏗️" },
  { key: "bao-hiem", label: "BHYT, BHXH", icon: "🩺" },
  { key: "xa-hoi", label: "Chính sách xã hội", icon: "🤝" },
  { key: "kinh-doanh", label: "Hộ kinh doanh", icon: "🏪" },
  { key: "khac", label: "Khác", icon: "📂" },
];
export const CATEGORY_BY_KEY = Object.fromEntries(CATEGORIES.map((c) => [c.key, c]));

/** Cổng nộp hồ sơ trực tuyến chính thức (đã kiểm HTTP 200 ngày 04/12/2026). */
export const OFFICIAL_PORTALS = [
  { name: "Cổng Dịch vụ công quốc gia", url: "https://dichvucong.gov.vn" },
  { name: "Cổng Dịch vụ công tỉnh An Giang", url: "https://dichvucong.angiang.gov.vn" },
];

export const DISCLAIMER = "Thông tin chỉ để tham khảo. Bà con xác nhận lại tại bộ phận Một cửa UBND xã trước khi nộp hồ sơ.";
export const REVIEW_MAX_DAYS = 183; // ~6 tháng

const httpsOrNull = (u) => {
  const s = String(u || "").trim();
  return /^https:\/\/[^\s<>"]+$/i.test(s) ? s : null;
};
const textList = (v) => (Array.isArray(v) ? v : String(v || "").split(/\r?\n/))
  .map((x) => String(x ?? "").replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim()).filter(Boolean);

export function slugify(text) {
  return fold(text).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");
}

/** Bản ghi từ DB → dạng hiển thị an toàn (mảng luôn là mảng, URL chỉ https). */
export function normalizeProcedure(row) {
  if (!row || typeof row !== "object") return null;
  return {
    ...row,
    category: CATEGORY_BY_KEY[row.category] ? row.category : "khac",
    documents: textList(row.documents),
    steps: textList(row.steps),
    forms: (Array.isArray(row.forms) ? row.forms : [])
      .map((f) => ({ name: String(f?.name || "").trim(), url: httpsOrNull(f?.url) }))
      .filter((f) => f.name && f.url),
    online_url: httpsOrNull(row.online_url),
    source_url: httpsOrNull(row.source_url),
  };
}

/** Công khai được khi: đã xuất bản và có cán bộ xác nhận (RLS cũng chặn, đây là lớp thứ hai). */
export const isPublic = (p) => p?.status === "published" && !!p.verified_by && !!p.verified_at;

/** Tình trạng rà soát cho admin: "never" | "stale" (quá 6 tháng) | "ok". */
export function reviewState(p, now = new Date()) {
  const last = p?.reviewed_at || p?.verified_at;
  if (!last) return { state: "never", days: null };
  const days = Math.floor((now - new Date(last)) / 86_400_000);
  return { state: days > REVIEW_MAX_DAYS ? "stale" : "ok", days };
}

/** Kiểm form admin. Trả { row, errors } — row là dữ liệu sạch để ghi DB. */
export function validateProcedure(form, now = new Date()) {
  const errors = {};
  const title = String(form.title || "").trim();
  if (title.length < 5) errors.title = "Tên thủ tục ít nhất 5 ký tự.";
  const slug = slugify(form.slug || title);
  if (!slug) errors.slug = "Cần đường dẫn (tự tạo từ tên).";
  const documents = textList(form.documents);
  const steps = textList(form.steps);
  const forms = (form.forms || []).map((f) => ({ name: String(f.name || "").trim(), url: String(f.url || "").trim() })).filter((f) => f.name || f.url);
  if (forms.some((f) => !f.name || !httpsOrNull(f.url))) errors.forms = "Mỗi biểu mẫu cần tên và đường dẫn https.";
  for (const k of ["online_url", "source_url"]) if (form[k] && !httpsOrNull(form[k])) errors[k] = "Đường dẫn phải bắt đầu bằng https://";
  const status = form.status === "published" ? "published" : "draft";
  const verifiedBy = String(form.verified_by || "").trim();
  if (status === "published") {
    if (!verifiedBy) errors.verified_by = "Cần họ tên, chức vụ cán bộ xác nhận trước khi xuất bản.";
    if (!documents.length) errors.documents = "Cần ít nhất một giấy tờ.";
    if (!steps.length) errors.steps = "Cần ít nhất một bước.";
    if (!form.source_url) errors.source_url = "Cần nguồn chính thức đã đối chiếu.";
  }
  const row = {
    slug, title, category: CATEGORY_BY_KEY[form.category] ? form.category : "khac",
    summary: String(form.summary || "").trim() || null,
    documents, steps, forms,
    fee: String(form.fee || "").trim() || null,
    duration: String(form.duration || "").trim() || null,
    place: String(form.place || "").trim() || null,
    who: String(form.who || "").trim() || null,
    legal_basis: String(form.legal_basis || "").trim() || null,
    online_url: httpsOrNull(form.online_url), source_url: httpsOrNull(form.source_url),
    status, verified_by: verifiedBy || null,
    // Xác nhận mới (hoặc đổi người xác nhận) → đóng dấu thời gian xác nhận + rà soát
    verified_at: verifiedBy ? (form.verified_by_original === verifiedBy && form.verified_at ? form.verified_at : now.toISOString()) : null,
    reviewed_at: verifiedBy ? (form.verified_by_original === verifiedBy && form.reviewed_at ? form.reviewed_at : now.toISOString()) : form.reviewed_at || null,
    sort_order: Number.isFinite(Number(form.sort_order)) ? Number(form.sort_order) : 100,
  };
  return { row, errors };
}

const haystack = (p) => fold([p.title, p.summary, CATEGORY_BY_KEY[p.category]?.label, ...(p.documents || []), p.place].join(" "));

/** Lọc danh sách công khai: tìm không dấu theo từ + nhóm. */
export function filterProcedures(list, { q = "", category = "" } = {}) {
  const words = fold(q).split(/\s+/).filter(Boolean);
  return list
    .filter((p) => !category || p.category === category)
    .filter((p) => { const h = haystack(p); return words.every((w) => h.includes(w)); })
    .sort((a, b) => (a.sort_order ?? 100) - (b.sort_order ?? 100) || a.title.localeCompare(b.title, "vi"));
}

/** Điểm liên quan cho trợ lý AI: số từ của câu hỏi xuất hiện, tên thủ tục nặng hơn. */
function score(p, words) {
  const t = fold(p.title);
  const h = haystack(p);
  return words.reduce((s, w) => s + (t.includes(w) ? 3 : 0) + (h.includes(w) ? 1 : 0), 0);
}

const STOP = new Set(["toi", "muon", "can", "lam", "gi", "the", "nao", "o", "dau", "bao", "nhieu", "co", "khong", "duoc", "cho", "va", "la", "thi", "nha", "a", "u", "de", "di", "ve", "can", "nhung", "giay", "to"]);

/**
 * Tài liệu cho trợ lý (RAG đơn giản): 1–3 thủ tục khớp nhất với câu hỏi, gói gọn ≤ maxChars
 * để vừa giới hạn proxy (6.000 ký tự / phần). Không có thủ tục khớp → chuỗi rỗng.
 */
export function knowledgeFor(list, question, maxChars = 3600) {
  const words = fold(question).split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOP.has(w));
  if (!words.length) return "";
  const ranked = list.map((p) => ({ p, s: score(p, words) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 3);
  let out = "";
  for (const { p } of ranked) {
    const block = [
      `### ${p.title}`,
      p.who && `Đối tượng: ${p.who}`,
      p.documents?.length && `Hồ sơ: ${p.documents.join("; ")}`,
      p.fee && `Lệ phí: ${p.fee}`,
      p.duration && `Thời hạn: ${p.duration}`,
      p.place && `Nơi nộp: ${p.place}`,
      p.steps?.length && `Các bước: ${p.steps.map((s, i) => `${i + 1}) ${s}`).join(" ")}`,
      p.online_url && `Nộp trực tuyến: ${p.online_url}`,
      p.verified_at && `Cán bộ xác nhận ngày ${String(p.verified_at).slice(0, 10)}`,
    ].filter(Boolean).join("\n");
    if (out.length + block.length + 2 > maxChars) {
      if (!out) out = block.slice(0, maxChars);
      break;
    }
    out += (out ? "\n\n" : "") + block;
  }
  return out;
}

/** Câu trả lời của trợ lý thủ tục luôn kết bằng lời nhắc xác nhận tại UBND. */
export function withDisclaimer(answer) {
  const s = String(answer || "").trimEnd();
  if (!s || /xác nhận (lại )?tại (bộ phận Một cửa )?UBND/i.test(s)) return s;
  return `${s}\n\n${DISCLAIMER}`;
}

/** "2026-11-01T…" → "01/11/2026" (giờ VN) */
export function plainDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" });
}
