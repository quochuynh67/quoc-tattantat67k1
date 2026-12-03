// Truy cập Supabase cho Sổ mùa vụ. RLS đảm bảo mỗi người chỉ đọc/ghi dữ liệu của mình
// (supabase/farm_diary_migration.sql); user_id do DB tự điền bằng auth.uid().
// supabase-js is loaded on first call, not at startup (#20)
import { getSupabase } from "../../lib/lazySupabase";

const SEASON_COLS = "id, name, crop_key, area, area_unit, start_date, end_date, notes, done_tasks, created_at";
const ENTRY_COLS = "id, season_id, kind, entry_date, category, description, amount, quantity, unit, created_at";
const ALERT_COLS = "id, kind, severity, title, body, crops, area, valid_from, valid_to, published, created_at";

const must = ({ data, error }) => {
  if (error) throw error;
  return data;
};

export const listSeasons = async () =>
  must(await (await getSupabase()).from("farm_seasons").select(SEASON_COLS).order("start_date", { ascending: false }));

export const createSeason = async (season) =>
  must(await (await getSupabase()).from("farm_seasons").insert(season).select(SEASON_COLS).single());

export const updateSeason = async (id, patch) =>
  must(await (await getSupabase()).from("farm_seasons").update(patch).eq("id", id).select(SEASON_COLS).single());

export const deleteSeason = async (id) => must(await (await getSupabase()).from("farm_seasons").delete().eq("id", id));

export const listEntries = async () =>
  must(await (await getSupabase()).from("farm_entries").select(ENTRY_COLS)
    .order("entry_date", { ascending: false }).order("created_at", { ascending: false }).limit(5000));

export const createEntry = async (entry) =>
  must(await (await getSupabase()).from("farm_entries").insert(entry).select(ENTRY_COLS).single());

export const deleteEntry = async (id) => must(await (await getSupabase()).from("farm_entries").delete().eq("id", id));

// Cảnh báo: khách chỉ thấy bản đã đăng còn hiệu lực (RLS); admin/khuyến nông thấy tất cả.
export const listLiveAlerts = async () =>
  must(await (await getSupabase()).from("agri_alerts").select(ALERT_COLS)
    .eq("published", true).order("valid_from", { ascending: false }).limit(50));

export const listAllAlerts = async () =>
  must(await (await getSupabase()).from("agri_alerts").select(ALERT_COLS).order("created_at", { ascending: false }).limit(200));

export const saveAlert = async ({ id, ...alert }) =>
  id
    ? must(await (await getSupabase()).from("agri_alerts").update(alert).eq("id", id).select(ALERT_COLS).single())
    : must(await (await getSupabase()).from("agri_alerts").insert(alert).select(ALERT_COLS).single());

export const deleteAlert = async (id) => must(await (await getSupabase()).from("agri_alerts").delete().eq("id", id));

/** SĐT Việt Nam "0912 345 678" / "+84912345678" → "+84912345678", sai định dạng → null. */
export function toE164(phone) {
  const digits = String(phone || "").replace(/[^\d+]/g, "");
  const local = digits.startsWith("+84") ? `0${digits.slice(3)}` : digits.startsWith("84") && digits.length === 11 ? `0${digits.slice(2)}` : digits;
  return /^0[35789]\d{8}$/.test(local) ? `+84${local.slice(1)}` : null;
}

/** Lỗi Supabase → câu dễ hiểu cho bà con. */
export function friendlyError(err) {
  const msg = String(err?.message || err || "");
  if (/phone provider|sms.*(disabled|not enabled)|Unsupported phone/i.test(msg)) return "Đăng nhập bằng SMS chưa được bật. Bà con dùng Google tạm thời nha.";
  if (/provider is not enabled|Unsupported provider/i.test(msg)) return "Cách đăng nhập này chưa được bật.";
  if (/expired|invalid.*(otp|token)|Token has expired/i.test(msg)) return "Mã OTP sai hoặc đã hết hạn. Bấm gửi lại mã nha.";
  if (/rate limit|too many|security purposes/i.test(msg)) return "Gửi mã quá nhiều lần, đợi ít phút rồi thử lại nha.";
  if (/relation .* does not exist|schema cache/i.test(msg)) return "Máy chủ chưa sẵn sàng cho Sổ mùa vụ (chưa chạy migration).";
  if (/JWT|not authenticated|permission denied|row-level security/i.test(msg)) return "Phiên đăng nhập hết hạn hoặc không có quyền. Đăng nhập lại nha.";
  if (/Failed to fetch|NetworkError|network/i.test(msg)) return "Mất kết nối mạng, thử lại sau nha.";
  return msg || "Có lỗi xảy ra, thử lại sau nha.";
}
