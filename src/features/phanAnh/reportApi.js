// Truy cập Supabase cho Phản ánh – kiến nghị (supabase/citizen_reports_migration.sql).
// Khách: gửi (INSERT, không đọc lại), tra cứu theo mã và bản đồ qua RPC. Cán bộ/admin: đọc và xử lý (RLS).
import { supabase } from "../../lib/supabaseClient";
import { submitPublicForm } from "../../lib/publicForms";
import { generateCode, safeFileName, checkPhoto, MAX_PHOTOS } from "./reportLogic.js";

const BUCKET = "report-photos";
const REPORT_COLS = "id, code, category, description, location_text, hamlet, latitude, longitude, photos, contact_phone, status, is_public, assigned_to, internal_note, result_note, result_photos, received_at, processing_at, done_at, created_at, updated_at";

const must = ({ data, error }) => {
  if (error) throw error;
  return data;
};

/** Thu nhỏ ảnh (cạnh dài ≤ 1600px) và xóa EXIF (có thể chứa GPS nhà người gửi).
 * Không giải mã được (vd. HEIC trên Chrome) thì từ chối, không gửi file gốc còn EXIF. */
export async function compressImage(file, maxSide = 1600, quality = 0.82) {
  const fail = () => { throw new Error(`${file.name}: máy chưa đọc được ảnh này, bà con chọn ảnh JPG/PNG hoặc chụp lại nha`); };
  let out = null;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob) out = new File([blob], file.name.replace(/\.[^.]*$/, "") + ".jpg", { type: "image/jpeg" });
  } catch { /* xử lý bên dưới */ }
  return out || fail();
}

/** Upload ảnh vào reports/<uuid>/ (khách) hoặc results/<uuid>/ (cán bộ). Trả đường dẫn trong bucket. */
export async function uploadPhotos(files, prefix = "reports") {
  const folder = crypto.randomUUID();
  const paths = [];
  for (const [i, original] of files.slice(0, MAX_PHOTOS).entries()) {
    const file = await compressImage(original);
    const problem = checkPhoto(file);
    if (problem) throw new Error(`${original.name}: ${problem}`);
    const ext = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
    const path = `${prefix}/${folder}/${safeFileName(original.name, i, ext)}`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
    if (error) throw error;
    paths.push(path);
  }
  return paths;
}

/** Gửi phản ánh; trả mã tra cứu. Mã trùng (rất hiếm) thì sinh mã khác và gửi lại một lần. */
export async function submitReport(payload, files = [], token = "") {
  const photos = files.length ? await uploadPhotos(files, "reports") : [];
  let code = generateCode();
  let { error } = await submitPublicForm("citizen_report", { ...payload, code, photos }, token);
  if (error?.code === "23505") {
    code = generateCode();
    ({ error } = await submitPublicForm("citizen_report", { ...payload, code, photos }, token));
  }
  if (error) throw error;
  return code;
}

/** Tra cứu theo mã; null nếu không có. */
export async function lookupReport(code) {
  return must(await supabase.rpc("get_citizen_report", { p_code: code }));
}

/** Phản ánh đã duyệt cho bản đồ công khai (tọa độ làm tròn, không SĐT). */
export async function listPublicReports() {
  return must(await supabase.rpc("list_public_citizen_reports")) || [];
}

/** URL tạm (1 giờ) cho ảnh trong bucket private; ảnh không được phép xem thì bỏ qua. */
export async function signPhotoUrls(paths) {
  if (!paths?.length) return {};
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600);
  if (error) return {};
  return Object.fromEntries((data || []).filter((d) => d.signedUrl && !d.error).map((d) => [d.path, d.signedUrl]));
}

// ---- Cán bộ / admin ----

export const REPORT_LIST_LIMIT = 2000;
export const listReports = async (limit = REPORT_LIST_LIMIT) =>
  must(await supabase.from("citizen_reports").select(REPORT_COLS).order("created_at", { ascending: false }).limit(limit));

export const listReportEvents = async (reportId) =>
  must(await supabase.from("citizen_report_events").select("id, status, note, note_public, actor, created_at")
    .eq("report_id", reportId).order("created_at", { ascending: true }));

/** Sửa thông tin phân loại/phân công/duyệt (cột được phép theo migration). */
export const updateReport = async (id, patch) =>
  must(await supabase.from("citizen_reports").update(patch).eq("id", id).select(REPORT_COLS).single());

/** Đổi trạng thái kèm ghi chú (bắt buộc khi Đã xong/Không xử lý) và ảnh kết quả; ghi lịch sử. */
export async function setReportStatus(id, status, note = "", notePublic = true, resultPhotos = null) {
  must(await supabase.rpc("set_citizen_report_status", {
    p_id: id, p_status: status, p_note: note || null, p_note_public: notePublic, p_result_photos: resultPhotos,
  }));
}

export const deleteReport = async (id) => must(await supabase.from("citizen_reports").delete().eq("id", id));

export const listStaff = async () => must(await supabase.rpc("list_report_staff")) || [];
