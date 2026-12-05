// Supabase cho "Phú Tân hôm nay". RLS (supabase/phu_tan_today_migration.sql):
// khách chỉ đọc bản đã đăng còn hiệu lực; chỉ admin ghi.
// supabase-js is loaded on first call, not at startup (#20)
import { getSupabase } from "../../lib/lazySupabase";
import { addDaysIso, todayVn } from "./todayLogic.js";

const PRICE_COLS = "id, commodity, name, unit, price, price_max, market, price_date, source, is_sample";
const NOTICE_COLS = "id, category, title, body, area, issuer, pinned, valid_from, valid_to, published, is_sample, created_at";
const EVENT_COLS = "id, title, description, location, category, starts_at, ends_at, all_day, published, is_sample";

const must = ({ data, error }) => {
  if (error) throw error;
  return data;
};

/** Giá 30 ngày gần nhất (đủ cho bảng giá hôm nay + biểu đồ lịch sử). */
export const listPrices = async (days = 30) =>
  must(await (await getSupabase()).from("commodity_prices").select(PRICE_COLS)
    .gte("price_date", addDaysIso(todayVn(), -(days - 1)))
    .order("price_date", { ascending: false }).limit(2000));

export const savePrice = async ({ id, ...row }) =>
  id
    ? must(await (await getSupabase()).from("commodity_prices").update(row).eq("id", id).select(PRICE_COLS).single())
    : must(await (await getSupabase()).from("commodity_prices").upsert(row, { onConflict: "commodity,market,price_date" }).select(PRICE_COLS).single());

export const deletePrice = async (id) => must(await (await getSupabase()).from("commodity_prices").delete().eq("id", id));

/** Khách: RLS chỉ trả bản đăng còn hiệu lực. Admin: thấy cả nháp/hết hạn → lọc lại ở giao diện. */
export const listNotices = async () =>
  must(await (await getSupabase()).from("gov_notices").select(NOTICE_COLS)
    .order("pinned", { ascending: false }).order("valid_from", { ascending: false }).limit(100));

export const saveNotice = async ({ id, ...row }) =>
  id
    ? must(await (await getSupabase()).from("gov_notices").update(row).eq("id", id).select(NOTICE_COLS).single())
    : must(await (await getSupabase()).from("gov_notices").insert(row).select(NOTICE_COLS).single());

export const deleteNotice = async (id) => must(await (await getSupabase()).from("gov_notices").delete().eq("id", id));

/** Sự kiện từ hôm qua trở đi (sự kiện cả ngày hôm nay vẫn hiện). */
export const listEvents = async ({ includePast = false } = {}) => {
  let q = (await getSupabase()).from("local_events").select(EVENT_COLS).order("starts_at", { ascending: true }).limit(200);
  if (!includePast) q = q.gte("starts_at", `${addDaysIso(todayVn(), -30)}T00:00:00+07:00`);
  return must(await q);
};

export const saveEvent = async ({ id, ...row }) =>
  id
    ? must(await (await getSupabase()).from("local_events").update(row).eq("id", id).select(EVENT_COLS).single())
    : must(await (await getSupabase()).from("local_events").insert(row).select(EVENT_COLS).single());

export const deleteEvent = async (id) => must(await (await getSupabase()).from("local_events").delete().eq("id", id));

/** Lỗi Supabase → câu dễ hiểu. */
export function friendlyError(err) {
  const msg = String(err?.message || err || "");
  if (/relation .* does not exist|schema cache|Could not find the table/i.test(msg)) return "Máy chủ chưa sẵn sàng (chưa chạy migration phu_tan_today_migration.sql).";
  if (/JWT|not authenticated|permission denied|row-level security/i.test(msg)) return "Không có quyền thực hiện. Đăng nhập lại bằng tài khoản admin.";
  if (/duplicate key|unique/i.test(msg)) return "Đã có giá của mặt hàng này cho ngày và chợ đó.";
  if (/Failed to fetch|NetworkError|network|abort/i.test(msg)) return "Mất kết nối mạng, thử lại sau nha.";
  return msg || "Có lỗi xảy ra, thử lại sau nha.";
}
