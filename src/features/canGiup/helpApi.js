// Supabase cho "Cần giúp đỡ" (#19). Khách chỉ đọc view requests_public (supabase/help_requests_public_migration.sql).
import { supabase } from "../../lib/supabaseClient";
import { createVolunteer } from "../../lib/phuTanApi";
import { isNotReady } from "../thuTuc/procedureApi";
import { normalizeHelp } from "./helpLogic.js";

export { isNotReady };
const must = ({ data, error }) => { if (error) throw error; return data; };

/** Hồ sơ đã xác minh. View chưa tạo → [] (chưa chạy migration). */
export async function loadPublicHelp() {
  try {
    const rows = must(await supabase.from("requests_public").select("*").order("created_at", { ascending: false }).limit(200)) || [];
    return rows.map(normalizeHelp).filter(Boolean);
  } catch (err) {
    if (isNotReady(err)) return [];
    throw err;
  }
}

/** Nút "Đăng ký giúp" chỉ bật khi bảng volunteers đã được khóa (view volunteers_public tồn tại, yêu cầu security #29). */
export async function volunteerFormReady() {
  const { error } = await supabase.from("volunteers_public").select("id", { head: true, count: "exact" }).limit(1);
  return !error;
}

export async function registerVolunteer(payload, token) {
  const { error } = await createVolunteer(payload, token);
  if (error) throw error;
}

// ── Admin ──
const ADMIN_COLS = "id, title, urgency, category, description, location, contact_name, contact_phone, images, status, volunteers_count, public_summary, public_area, public_images, verified_by, verified_at, created_at";
export const listRequestsAdmin = async () => must(await supabase.from("requests").select(ADMIN_COLS).order("created_at", { ascending: false }).limit(500)) || [];
export const listVolunteersAdmin = async (requestId) => must(await supabase.from("volunteers").select("id, name, phone, support_type, description, created_at").eq("request_id", requestId).order("created_at")) || [];
export const updateRequestAdmin = async (id, patch) => must(await supabase.from("requests").update(patch).eq("id", id).select(ADMIN_COLS).single());

export function friendlyHelpError(err) {
  const msg = `${err?.code || ""} ${err?.message || err || ""}`;
  if (isNotReady(err) || /column .* does not exist|42703/i.test(msg)) return "Máy chủ chưa sẵn sàng (chưa chạy help_requests_public_migration.sql).";
  if (/requests_verified_needs_summary/i.test(msg)) return "Cần tóm tắt công khai và người xác minh trước khi hiện.";
  if (/rate|too many|429/i.test(msg)) return "Bà con gửi nhiều quá, đợi vài phút rồi thử lại nha.";
  if (/captcha|turnstile/i.test(msg)) return "Chưa xác minh được bà con không phải máy, thử lại nha.";
  if (/JWT|permission denied|row-level security|42501/i.test(msg)) return "Không có quyền thực hiện.";
  if (/Failed to fetch|network/i.test(msg)) return "Mất kết nối mạng, vui lòng thử lại.";
  return "Chưa gửi được, vui lòng thử lại sau.";
}
