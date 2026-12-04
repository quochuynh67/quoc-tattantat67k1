// Tin tức chính quyền (#15): logic thuần, test bằng node --test.
import { fold } from "../danhBa/directoryLogic.js";
import { slugify } from "../thuTuc/procedureLogic.js";

export const KINDS = [
  { key: "thong-bao", label: "Thông báo", icon: "📢" },
  { key: "tin-hoat-dong", label: "Tin hoạt động", icon: "🏛️" },
  { key: "van-ban", label: "Văn bản", icon: "📄" },
  { key: "ban-tin-tuan", label: "Bản tin tuần", icon: "🗞️" },
];
export const KIND_BY_KEY = Object.fromEntries(KINDS.map((k) => [k.key, k]));

const httpsOrNull = (u) => {
  const s = String(u || "").trim();
  return /^https:\/\/[^\s<>"]+$/i.test(s) ? s : null;
};
const str = (v) => String(v ?? "").trim();

export function normalizeGovPost(row) {
  if (!row || typeof row !== "object") return null;
  return {
    ...row,
    kind: KIND_BY_KEY[row.kind] ? row.kind : "thong-bao",
    body: String(row.body || ""),
    cover_url: httpsOrNull(row.cover_url),
    attachment_url: httpsOrNull(row.attachment_url),
    source_url: httpsOrNull(row.source_url),
  };
}

/** Công khai khi: đã xuất bản, có cán bộ UBND xác nhận và đã đến ngày đăng (RLS cũng chặn). */
export const isPublicPost = (p, now = new Date()) =>
  p?.status === "published" && !!p.confirmed_by && !!p.confirmed_at && !!p.published_at && new Date(p.published_at) <= now;

/** Kiểm form admin → { row, errors }. */
export function validateGovPost(form, now = new Date()) {
  const errors = {};
  const title = str(form.title);
  if (title.length < 5) errors.title = "Tiêu đề ít nhất 5 ký tự.";
  const kind = KIND_BY_KEY[form.kind] ? form.kind : "thong-bao";
  const slug = slugify(form.slug || title).slice(0, 100);
  if (!slug) errors.slug = "Cần đường dẫn (tự tạo từ tiêu đề).";
  for (const k of ["cover_url", "attachment_url", "source_url"]) if (str(form[k]) && !httpsOrNull(form[k])) errors[k] = "Đường dẫn phải bắt đầu bằng https://";
  const status = form.status === "published" ? "published" : "draft";
  const confirmedBy = str(form.confirmed_by);
  const issuer = str(form.issuer);
  if (status === "published") {
    if (!confirmedBy) errors.confirmed_by = "Cần cán bộ UBND xác nhận trước khi xuất bản.";
    if (!issuer) errors.issuer = "Cần ghi nguồn / cơ quan ban hành.";
    if (kind === "van-ban" && !httpsOrNull(form.attachment_url)) errors.attachment_url = "Văn bản cần file PDF đính kèm.";
    if (!str(form.body) && !httpsOrNull(form.attachment_url)) errors.body = "Cần nội dung hoặc file đính kèm.";
  }
  const keepConfirm = confirmedBy && form.confirmed_by_original === confirmedBy && form.confirmed_at;
  const row = {
    slug, kind, title,
    summary: str(form.summary) || null,
    body: String(form.body || "").trim(),
    cover_url: httpsOrNull(form.cover_url), attachment_url: httpsOrNull(form.attachment_url),
    doc_number: str(form.doc_number) || null, issuer: issuer || null, source_url: httpsOrNull(form.source_url),
    status, confirmed_by: confirmedBy || null,
    confirmed_at: confirmedBy ? (keepConfirm ? form.confirmed_at : now.toISOString()) : null,
    published_at: status === "published" ? (form.published_at || now.toISOString()) : form.published_at || null,
  };
  return { row, errors };
}

export function filterGovPosts(list, { q = "", kind = "" } = {}) {
  const words = fold(q).split(/\s+/).filter(Boolean);
  return list
    .filter((p) => !kind || p.kind === kind)
    .filter((p) => { const h = fold([p.title, p.summary, p.doc_number, p.issuer, p.body].join(" ")); return words.every((w) => h.includes(w)); })
    .sort((a, b) => String(b.published_at || "").localeCompare(String(a.published_at || "")));
}

/** Mô tả cho thẻ chia sẻ (OG): tóm tắt hoặc đoạn đầu nội dung, ≤ 160 ký tự. */
export function shareDescription(p) {
  const s = str(p?.summary) || str(p?.body).replace(/\s+/g, " ");
  return s.length > 160 ? `${s.slice(0, 157).replace(/\s+\S*$/, "")}…` : s;
}
