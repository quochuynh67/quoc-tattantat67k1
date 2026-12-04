// Supabase cho Thủ tục hành chính (#13). RLS (supabase/procedures_migration.sql):
// khách chỉ đọc thủ tục đã xuất bản VÀ có cán bộ xác nhận; admin đọc/ghi tất cả.
import { supabase } from "../../lib/supabaseClient";
import { normalizeProcedure } from "./procedureLogic.js";

const COLS = "id, slug, title, category, summary, documents, steps, fee, duration, place, who, legal_basis, online_url, source_url, forms, status, verified_by, verified_at, reviewed_at, sort_order, updated_at";
const BUCKET = "procedure-forms";

const must = ({ data, error }) => {
  if (error) throw error;
  return data;
};

/** Bảng chưa tạo (chưa chạy migration) → coi như chưa có nội dung, không phải lỗi. */
export const isNotReady = (err) => /PGRST205|42P01|does not exist|Could not find the table|schema cache/i.test(`${err?.code} ${err?.message}`);

export async function listProcedures() {
  const rows = must(await supabase.from("procedures").select(COLS).order("category").order("sort_order").order("title").limit(500)) || [];
  return rows.map(normalizeProcedure);
}

// Bản công khai: tải một lần mỗi phiên (dùng chung cho trang, tìm kiếm, trợ lý AI)
let cache = null;
export const invalidateProcedureCache = () => { cache = null; };
export function loadPublicProcedures() {
  if (!cache) {
    cache = listProcedures().catch((err) => {
      cache = null;
      if (isNotReady(err)) return [];
      throw err;
    });
  }
  return cache;
}

export async function getProcedure(slug) {
  const row = must(await supabase.from("procedures").select(COLS).eq("slug", slug).maybeSingle());
  return normalizeProcedure(row);
}

export const saveProcedure = async ({ id, ...row }) => {
  invalidateProcedureCache();
  return normalizeProcedure(id
    ? must(await supabase.from("procedures").update(row).eq("id", id).select(COLS).single())
    : must(await supabase.from("procedures").insert(row).select(COLS).single()));
};

export const markReviewed = async (id) => {
  invalidateProcedureCache();
  return normalizeProcedure(must(await supabase.from("procedures").update({ reviewed_at: new Date().toISOString() }).eq("id", id).select(COLS).single()));
};

export const deleteProcedure = async (id) => {
  invalidateProcedureCache();
  return must(await supabase.from("procedures").delete().eq("id", id));
};

const FORM_TYPES = {
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
};
export const FORM_MAX_BYTES = 10 * 1024 * 1024;

/** Admin tải biểu mẫu (PDF/DOC/DOCX ≤ 10 MB) → URL công khai. */
export async function uploadForm(file, slug) {
  const ext = FORM_TYPES[file.type];
  if (!ext) throw new Error("Chỉ nhận file PDF, DOC hoặc DOCX.");
  if (file.size > FORM_MAX_BYTES) throw new Error("File lớn hơn 10 MB.");
  const path = `${slug || "chung"}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  must(await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false }));
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

export function friendlyProcedureError(err) {
  const msg = `${err?.code || ""} ${err?.message || err || ""}`;
  if (isNotReady(err)) return "Máy chủ chưa sẵn sàng (chưa chạy migration procedures_migration.sql).";
  if (/procedures_publish_needs_verify/i.test(msg)) return "Chưa xuất bản được: cần cán bộ xác nhận.";
  if (/procedures_slug_key|duplicate key/i.test(msg)) return "Đường dẫn đã có thủ tục khác dùng.";
  if (/JWT|permission denied|row-level security|42501/i.test(msg)) return "Không có quyền. Đăng nhập lại bằng tài khoản admin.";
  if (/Bucket not found/i.test(msg)) return "Chưa có kho biểu mẫu (chưa chạy migration).";
  if (/Failed to fetch|network/i.test(msg)) return "Mất kết nối mạng, vui lòng thử lại.";
  return String(err?.message || "Chưa thực hiện được, vui lòng thử lại.").slice(0, 160);
}
