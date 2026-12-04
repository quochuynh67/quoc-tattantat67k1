// Tải chỉ mục tìm kiếm (#40) từ các bảng CÔNG KHAI. RLS của anon đã chỉ trả dòng đã đăng;
// truy vấn vẫn lọc thêm is_published / hide / published cho chắc. Chỉ chọn cột cần để tìm, KHÔNG chọn phone/zalo/contact_person/uploader_phone.
// Dữ liệu nhỏ (vài trăm dòng) nên tải một lần, tìm ngay trên máy (không cần extension unaccent hay migration).
import supabase, { isSupabaseConfigured } from "../../lib/supabaseClient";
import { docFromContentItem, docFromDirectory, docFromPlace } from "./searchLogic";

const must = ({ data, error }) => {
  if (error) throw error;
  return data || [];
};

/** Thêm nguồn mới (vd. thủ tục hành chính #13): thêm một mục ở đây + mapper trong searchLogic.js. */
const SOURCES = [
  {
    key: "content",
    label: "bài viết",
    load: async () => must(await supabase.from("content_items")
      .select("id, section_slug, title, excerpt, description, content, category, address, image_url, published_date, is_published, hide")
      .eq("is_published", true).neq("hide", true).limit(2000)).map(docFromContentItem),
  },
  {
    key: "places",
    label: "địa điểm du lịch",
    load: async () => must(await supabase.from("places")
      .select("id, slug, kind, name, summary, description, address, image_url, is_published")
      .eq("is_published", true).limit(1000)).map(docFromPlace),
  },
  {
    key: "directory",
    label: "danh bạ",
    load: async () => must(await supabase.from("directory")
      .select("id, category, name, hamlet, address, published")
      .eq("published", true).limit(2000)).map(docFromDirectory),
  },
];

const TTL = 5 * 60 * 1000;
let cache = null; // { at, docs, failed }

/** @returns {Promise<{ docs: object[], failed: string[] }>} failed = nhãn các nguồn tải lỗi (kết quả vẫn trả từ nguồn còn lại) */
export async function loadSearchIndex({ force = false } = {}) {
  if (!force && cache && Date.now() - cache.at < TTL && cache.failed.length === 0) return cache;
  if (!isSupabaseConfigured) return { docs: [], failed: [] };
  const settled = await Promise.allSettled(SOURCES.map((s) => s.load()));
  const docs = [];
  const failed = [];
  settled.forEach((r, i) => {
    if (r.status === "fulfilled") docs.push(...r.value.filter(Boolean));
    else { console.error(`search: ${SOURCES[i].key}`, r.reason); failed.push(SOURCES[i].label); }
  });
  cache = { at: Date.now(), docs, failed };
  return cache;
}
