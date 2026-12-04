// URL đẹp cho bài viết (#21): /tin-tuc/<tieu-de-khong-dau>-<uuid>.
// Giữ uuid ở cuối để không cần cột slug trong DB; URL cũ /post-detail/:id và /detail/:id vẫn chạy
// (trang tự đổi địa chỉ sang URL đẹp, HTML dựng sẵn có canonical trỏ về URL đẹp).
// Dùng chung cho app và scripts/build/seo-pages.mjs (không import gì của trình duyệt).

const UUID_RE = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

export function slugifyVi(text, max = 70) {
  return String(text || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, max).replace(/-+$/, "");
}

export function postPath(item) {
  if (!item?.id) return "/news";
  if (!UUID_RE.test(String(item.id))) return `/post-detail/${encodeURIComponent(item.id)}`;
  const slug = slugifyVi(item.title);
  return `/tin-tuc/${slug ? `${slug}-` : ""}${String(item.id).toLowerCase()}`;
}

export function idFromPostSlug(slug) {
  const m = String(slug || "").match(UUID_RE);
  return m ? m[1].toLowerCase() : null;
}
