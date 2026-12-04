// Supabase cho Tin tức chính quyền (#15). RLS: supabase/gov_posts_migration.sql.
import { supabase } from "../../lib/supabaseClient";
import { normalizeGovPost } from "./govPostLogic.js";
import { isNotReady } from "../thuTuc/procedureApi";

export { isNotReady };
const COLS = "id, slug, kind, title, summary, body, cover_url, attachment_url, doc_number, issuer, source_url, status, confirmed_by, confirmed_at, published_at, updated_at";
const BUCKET = "gov-docs";
const must = ({ data, error }) => { if (error) throw error; return data; };

export async function listGovPosts() {
  return (must(await supabase.from("gov_posts").select(COLS).order("published_at", { ascending: false, nullsFirst: true }).limit(500)) || []).map(normalizeGovPost);
}

/** Danh sách công khai: bảng chưa tạo → rỗng (không phải lỗi). */
export const loadPublicGovPosts = () => listGovPosts().catch((err) => { if (isNotReady(err)) return []; throw err; });

export async function getGovPost(slug) {
  return normalizeGovPost(must(await supabase.from("gov_posts").select(COLS).eq("slug", slug).maybeSingle()));
}

export const saveGovPost = async ({ id, ...row }) => normalizeGovPost(id
  ? must(await supabase.from("gov_posts").update(row).eq("id", id).select(COLS).single())
  : must(await supabase.from("gov_posts").insert(row).select(COLS).single()));

export const deleteGovPost = async (id) => must(await supabase.from("gov_posts").delete().eq("id", id));

const TYPES = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
/** Admin tải PDF văn bản hoặc ảnh xem trước (≤ 15 MB) → URL công khai. */
export async function uploadGovFile(file, slug) {
  const ext = TYPES[file.type];
  if (!ext) throw new Error("Chỉ nhận PDF hoặc ảnh JPG/PNG/WebP.");
  if (file.size > 15 * 1024 * 1024) throw new Error("File lớn hơn 15 MB.");
  const path = `${slug || "chung"}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  must(await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false }));
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

export function friendlyGovError(err) {
  const msg = `${err?.code || ""} ${err?.message || err || ""}`;
  if (isNotReady(err)) return "Máy chủ chưa sẵn sàng (chưa chạy migration gov_posts_migration.sql).";
  if (/gov_posts_publish_needs_confirm/i.test(msg)) return "Chưa xuất bản được: cần cán bộ UBND xác nhận và ghi nguồn.";
  if (/gov_posts_doc_needs_file/i.test(msg)) return "Văn bản cần file PDF đính kèm.";
  if (/duplicate key/i.test(msg)) return "Đường dẫn đã có bài khác dùng.";
  if (/JWT|permission denied|row-level security|42501/i.test(msg)) return "Không có quyền. Đăng nhập lại bằng tài khoản admin.";
  if (/Failed to fetch|network/i.test(msg)) return "Mất kết nối mạng, vui lòng thử lại.";
  return String(err?.message || "Chưa thực hiện được, vui lòng thử lại.").slice(0, 160);
}
