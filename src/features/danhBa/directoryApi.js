// Supabase cho Danh bạ xã. RLS (supabase/directory_migration.sql):
// khách chỉ đọc dòng đã đăng; admin đọc tất cả và ghi.
import { supabase } from "../../lib/supabaseClient";

const COLS = "id, category, name, phone, zalo, contact_person, address, hamlet, working_hours, latitude, longitude, note, sort_order, published, is_sample, updated_at";

const must = ({ data, error }) => {
  if (error) throw error;
  return data;
};

/** Khách: RLS chỉ trả dòng đã đăng. Admin: thấy cả dòng ẩn. */
export const listDirectory = async () =>
  must(await supabase.from("directory").select(COLS).order("category").order("sort_order").order("name").limit(2000)) || [];

// Bản công khai tải một lần mỗi phiên (chuyển tab qua lại không gọi lại server); admin ghi xong thì xóa.
let cache = null;
export const getCachedDirectory = () => cache;
export const invalidateDirectoryCache = () => { cache = null; };
export const loadPublicDirectory = async () => (cache = await listDirectory());

export const saveEntry = async ({ id, ...row }) =>
  id
    ? must(await supabase.from("directory").update(row).eq("id", id).select(COLS).single())
    : must(await supabase.from("directory").insert(row).select(COLS).single());

export const deleteEntry = async (id) => must(await supabase.from("directory").delete().eq("id", id));

/** Nhập CSV: thêm mới hoặc cập nhật theo (nhóm, tên), từng lô 200 dòng. Trả số dòng đã ghi. */
export async function importEntries(rows, onProgress) {
  let done = 0;
  for (let i = 0; i < rows.length; i += 200) {
    const chunk = rows.slice(i, i + 200).map((r) => ({ ...r, is_sample: false }));
    must(await supabase.from("directory").upsert(chunk, { onConflict: "category,name" }).select("id"));
    done += chunk.length;
    onProgress?.(done);
  }
  return done;
}
