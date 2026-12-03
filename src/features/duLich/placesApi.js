// Truy cập Supabase cho mục Du lịch & ẩm thực (bảng places, place_reviews, place_submissions).
import { supabase } from "../../lib/supabaseClient";
import { submitPublicForm } from "../../lib/publicForms";

const PLACE_COLUMNS = "id, slug, kind, name, name_en, summary, summary_en, description, address, phone, website, latitude, longitude, opening_hours, price_range, image_url, gallery, is_business, is_featured, is_published, rating_avg, rating_count, display_order";
const REVIEW_COLUMNS = "id, place_id, rating, author_name, comment, created_at";

const unwrap = ({ data, error }) => {
  if (error) throw error;
  return data;
};

const toNum = (v) => (v === null || v === undefined || v === "" ? null : Number(v));
const normalize = (p) => ({ ...p, latitude: toNum(p.latitude), longitude: toNum(p.longitude), rating_avg: toNum(p.rating_avg) });

export async function listPlaces() {
  const rows = unwrap(await supabase.from("places").select(PLACE_COLUMNS).eq("is_published", true)
    .order("is_featured", { ascending: false }).order("display_order").order("name"));
  return rows.map(normalize);
}

export async function getPlace(slug) {
  const row = unwrap(await supabase.from("places").select(PLACE_COLUMNS).eq("slug", slug).maybeSingle());
  return row ? normalize(row) : null;
}

export async function listReviews(placeId) {
  return unwrap(await supabase.from("place_reviews").select(REVIEW_COLUMNS).eq("place_id", placeId)
    .eq("status", "approved").order("created_at", { ascending: false }).limit(50));
}

export const submitReview = (review, token) => submitPublicForm("place_review", review, token);
export const submitBusiness = (form, token) => submitPublicForm("place_submission", form, token);

// ── Admin ────────────────────────────────────────────────────────────
export async function adminListPlaces() {
  return unwrap(await supabase.from("places").select(PLACE_COLUMNS).order("display_order").order("name")).map(normalize);
}

export async function savePlace(place) {
  const { id, rating_avg: _a, rating_count: _c, ...fields } = place;
  const q = id ? supabase.from("places").update(fields).eq("id", id) : supabase.from("places").insert(fields);
  return normalize(unwrap(await q.select(PLACE_COLUMNS).single()));
}

export async function deletePlace(id) {
  unwrap(await supabase.from("places").delete().eq("id", id));
}

export async function listSubmissions(status = "pending") {
  return unwrap(await supabase.from("place_submissions").select("*").eq("status", status).order("created_at", { ascending: false }).limit(100));
}

export async function setSubmission(id, patch) {
  unwrap(await supabase.from("place_submissions").update(patch).eq("id", id));
}

export async function listPendingReviews() {
  return unwrap(await supabase.from("place_reviews").select(`${REVIEW_COLUMNS}, status, places(name, slug)`)
    .eq("status", "pending").order("created_at").limit(100));
}

export async function setReviewStatus(id, status) {
  unwrap(await supabase.from("place_reviews").update({ status }).eq("id", id));
}

export async function deleteReview(id) {
  unwrap(await supabase.from("place_reviews").delete().eq("id", id));
}

export function friendlyError(err) {
  const msg = err?.message || "";
  if (/duplicate key|23505/.test(msg) || err?.code === "23505") return "Đường dẫn (slug) này đã có, hãy đổi slug khác.";
  if (/violates check constraint/.test(msg)) return "Dữ liệu chưa hợp lệ (độ dài, tọa độ hoặc link web phải bắt đầu bằng http).";
  if (/permission|row-level security|42501/.test(msg)) return "Bạn không có quyền thực hiện thao tác này.";
  if (/Failed to fetch|NetworkError/.test(msg)) return "Mất kết nối mạng, thử lại sau.";
  return msg || "Có lỗi xảy ra, thử lại sau.";
}
