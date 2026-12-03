// Logic thuần cho trang danh sách / chi tiết bài viết (không phụ thuộc React, có test).

/** Thời điểm đăng (ms) của một bài; NaN khi không có ngày hợp lệ. */
export function itemTime(item) {
  if (!item?.date) return NaN;
  return new Date(item.date).getTime();
}

/** "03/12/2026" hoặc "" khi không có ngày. */
export function formatPostDate(date) {
  if (!date) return "";
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Ho_Chi_Minh" });
}

export const DATE_RANGES = [
  { value: "all", label: "Mọi lúc" },
  { value: "7d", label: "7 ngày qua" },
  { value: "30d", label: "30 ngày qua" },
  { value: "year", label: "Năm nay" },
];

const DAY = 24 * 60 * 60 * 1000;

/** Lọc theo khoảng ngày đăng. Bài không có ngày chỉ hiện ở "Mọi lúc". */
export function filterByDateRange(items, range, now = Date.now()) {
  if (!range || range === "all") return items;
  let from;
  if (range === "7d") from = now - 7 * DAY;
  else if (range === "30d") from = now - 30 * DAY;
  else if (range === "year") from = Date.UTC(new Date(now).getUTCFullYear(), 0, 1) - 7 * 60 * 60 * 1000; // 1/1 giờ VN
  else return items;
  return items.filter((item) => {
    const t = itemTime(item);
    return !Number.isNaN(t) && t >= from && t <= now + DAY;
  });
}

const SORT_LABELS = {
  newest: "Mới nhất",
  oldest: "Cũ nhất",
  featured_first: "Nổi bật trước",
  rating_desc: "Đánh giá cao",
  severity_desc: "Mức độ khẩn cấp",
};

/** Các cách sắp xếp hợp với từng mục (không đưa "đánh giá" vào mục tin tức…). */
export function sortOptionsFor(kind) {
  const keys = ["newest", "oldest", "featured_first"];
  if (kind === "food" || kind === "beautyHealth" || kind === "places") keys.push("rating_desc");
  if (kind === "health") keys.push("severity_desc");
  return keys.map((value) => ({ value, label: SORT_LABELS[value] }));
}

const byNewest = (a, b) => {
  const ta = itemTime(a), tb = itemTime(b);
  // Bài không có ngày luôn nằm cuối
  if (Number.isNaN(ta) && Number.isNaN(tb)) return 0;
  if (Number.isNaN(ta)) return 1;
  if (Number.isNaN(tb)) return -1;
  return tb - ta;
};
const SEVERITY = { urgent: 3, warning: 2, normal: 1 };

/** Trả về mảng mới đã sắp xếp; không đổi mảng gốc. */
export function sortItems(items, sortBy = "newest") {
  const list = [...items];
  switch (sortBy) {
    case "oldest":
      return list.sort((a, b) => {
        const ta = itemTime(a), tb = itemTime(b);
        if (Number.isNaN(ta) && Number.isNaN(tb)) return 0;
        if (Number.isNaN(ta)) return 1;
        if (Number.isNaN(tb)) return -1;
        return ta - tb;
      });
    case "featured_first":
      return list.sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0) || byNewest(a, b));
    case "rating_desc":
      return list.sort((a, b) => (b.rating || 0) - (a.rating || 0) || byNewest(a, b));
    case "severity_desc":
      return list.sort((a, b) => (SEVERITY[b.severity] || 0) - (SEVERITY[a.severity] || 0) || byNewest(a, b));
    case "newest":
    default:
      return list.sort(byNewest);
  }
}

/** Bài liên quan: cùng mục, bỏ bài đang xem, mới nhất trước. */
export function pickRelated(items, currentId, limit = 3) {
  return sortItems((items || []).filter((item) => String(item.id) !== String(currentId)), "newest").slice(0, limit);
}

/** Link để chia sẻ: bỏ phần #… và tham số theo dõi utm_*. */
export function shareUrlFrom(href) {
  try {
    const url = new URL(href);
    url.hash = "";
    [...url.searchParams.keys()].filter((k) => k.startsWith("utm_")).forEach((k) => url.searchParams.delete(k));
    return url.toString();
  } catch {
    return href;
  }
}
