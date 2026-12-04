// Tìm kiếm toàn trang (#40) – logic thuần, có test.
// Mỗi nguồn được chuyển thành "doc" { type, id, title, snippet, to, image?, haystack }.
// Chỉ đưa vào haystack những trường CÔNG KHAI dùng để tìm; không bao giờ có SĐT cá nhân / người liên hệ.
import { fold, CATEGORY_BY_KEY } from "../danhBa/directoryLogic.js";
import { postPath } from "../../lib/postUrl.js";

export { fold };

/** Thứ tự và tên các nhóm kết quả. Thêm nguồn mới (vd. thủ tục #13): thêm một dòng ở đây + một mapper. */
export const GROUPS = [
  { type: "news", label: "Tin tức", icon: "📰" },
  { type: "place", label: "Địa điểm", icon: "📍" },
  { type: "food", label: "Món ăn & quán", icon: "🍲" },
  { type: "service", label: "Làm đẹp & sức khỏe", icon: "💆" },
  { type: "directory", label: "Danh bạ xã", icon: "☎️" },
];

const strip = (html) => String(html || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const clip = (text, n = 160) => (text.length > n ? `${text.slice(0, n - 1).trimEnd()}…` : text);

const SECTION_TYPE = { news: "news", agriculture: "news", health: "news", places: "place", food: "food", beautyHealth: "service" };

/** Bài content_items (đã xuất bản, không ẩn). */
export function docFromContentItem(row) {
  const type = SECTION_TYPE[row.section_slug];
  if (!type || row.is_published === false || row.hide === true) return null;
  const summary = strip(row.excerpt || row.description || row.content);
  return {
    type, id: `c-${row.id}`, title: row.title || "Bài viết", snippet: clip(summary),
    to: postPath(row), image: row.image_url || null, date: row.published_date || null,
    haystack: fold([row.title, row.category, row.address, strip(row.excerpt), strip(row.description), strip(row.content)].filter(Boolean).join(" ")),
    titleFold: fold(row.title),
  };
}

/** Địa điểm du lịch & ẩm thực (bảng places, đã xuất bản). */
export function docFromPlace(row) {
  if (row.is_published === false) return null;
  const type = row.kind === "food" || row.kind === "drink" ? "food" : "place";
  return {
    type, id: `p-${row.id}`, title: row.name, snippet: clip(strip(row.summary || row.description)),
    to: `/du-lich/${row.slug}`, image: row.image_url || null,
    haystack: fold([row.name, row.summary, strip(row.description), row.address].filter(Boolean).join(" ")),
    titleFold: fold(row.name),
  };
}

/** Danh bạ xã: chỉ tên, nhóm, ấp, địa chỉ. KHÔNG đưa phone/zalo/contact_person vào kết quả hay chỉ mục. */
export function docFromDirectory(row) {
  if (row.published === false) return null;
  const cat = CATEGORY_BY_KEY[row.category];
  return {
    type: "directory", id: `d-${row.id}`, title: row.name,
    snippet: [cat?.label, row.hamlet, row.address].filter(Boolean).join(" · "),
    to: `/danh-ba?q=${encodeURIComponent(row.name)}`,
    haystack: fold([row.name, cat?.label, row.hamlet, row.address].filter(Boolean).join(" ")),
    titleFold: fold(row.name),
  };
}

/** Tách từ khóa đã bỏ dấu; bỏ từ 1 ký tự trừ khi chỉ có một từ. */
export function tokenize(query) {
  const words = fold(query).split(" ").filter(Boolean);
  return words.length > 1 ? words.filter((w) => w.length > 1) : words;
}

// Khớp theo ĐẦU TỪ: "an" khớp "ăn", "an giang" nhưng không khớp "quán".
const hasWord = (text, token) => ` ${text}`.includes(` ${token}`);

/**
 * Mọi từ phải khớp đầu một từ (AND). Điểm: khớp cả cụm ở tiêu đề > tiêu đề bắt đầu bằng từ khóa > từ ở tiêu đề > ở nội dung.
 * Trả về [{ ...group, items, total }] chỉ gồm nhóm có kết quả, theo thứ tự GROUPS.
 */
export function searchDocs(docs, query, { perGroup = 20 } = {}) {
  const tokens = tokenize(query);
  if (tokens.length === 0) return [];
  const phrase = tokens.join(" ");
  const scored = [];
  for (const d of docs) {
    if (!d || !tokens.every((t) => hasWord(d.haystack, t))) continue;
    let score = 0;
    if (hasWord(d.titleFold, phrase)) score += 100;
    if (d.titleFold.startsWith(tokens[0])) score += 20;
    score += tokens.filter((t) => hasWord(d.titleFold, t)).length * 10;
    if (hasWord(d.haystack, phrase)) score += 5;
    scored.push({ d, score });
  }
  scored.sort((a, b) => b.score - a.score || String(b.d.date || "").localeCompare(String(a.d.date || "")) || a.d.title.localeCompare(b.d.title, "vi"));
  return GROUPS.map((g) => {
    const all = scored.filter((s) => s.d.type === g.type).map((s) => s.d);
    return { ...g, total: all.length, items: all.slice(0, perGroup) };
  }).filter((g) => g.total > 0);
}
