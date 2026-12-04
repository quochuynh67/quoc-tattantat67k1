// Chợ quê (#16): logic thuần, test bằng node --test.
import { fold } from "../danhBa/directoryLogic.js";

export const KINDS = [
  { key: "ban", label: "Bán" },
  { key: "mua", label: "Cần mua" },
  { key: "thue", label: "Cần thuê" },
  { key: "tang", label: "Cho tặng" },
];
export const KIND_BY_KEY = Object.fromEntries(KINDS.map((k) => [k.key, k]));
export const CATEGORIES = [
  { key: "nong-san", label: "Nông sản" },
  { key: "thuy-san", label: "Cá, thủy sản" },
  { key: "dac-san", label: "Đặc sản Phú Tân" },
  { key: "do-dung", label: "Đồ dùng" },
  { key: "dich-vu", label: "Dịch vụ, thuê mướn" },
  { key: "khac", label: "Khác" },
];
export const CATEGORY_BY_KEY = Object.fromEntries(CATEGORIES.map((c) => [c.key, c]));
export const LISTING_DAYS = 30;
const PHONE_RE = /^0[35789]\d{8}$/;

export const normalizePhone = (s) => String(s || "").replace(/[\s.()-]/g, "").replace(/^\+?84/, "0");

/** "25000" → "25.000đ/kg"; null → "Thỏa thuận"; tặng → "Cho tặng". */
export function formatPrice(l) {
  if (l?.kind === "tang") return "Cho tặng";
  if (l?.price == null || l.price === "") return "Thỏa thuận";
  const s = `${Number(l.price).toLocaleString("vi-VN")}đ`;
  return l.price_unit ? `${s}/${l.price_unit}` : s;
}

/** Số ngày còn lại của tin (0 = hết hạn hôm nay). */
export function daysLeft(l, now = new Date()) {
  return Math.max(0, Math.ceil((new Date(l.expires_at) - now) / 86_400_000));
}

export const isLive = (l, now = new Date()) => l?.status === "approved" && new Date(l.expires_at) > now;

/** Gọi / Zalo: chỉ khi SĐT hợp lệ. Zalo dùng zalo.me/<SĐT>. */
export function contactLinks(l) {
  const phone = normalizePhone(l?.phone);
  if (!PHONE_RE.test(phone)) return {};
  return { tel: `tel:${phone}`, zalo: l.zalo ? `https://zalo.me/${phone}` : null };
}

/** Lọc: từ khóa không dấu, loại tin, nhóm hàng, ấp, khoảng giá (tin "thỏa thuận" vẫn hiện khi chỉ lọc giá tối đa? không: loại ra khi có lọc giá). */
export function filterListings(list, { q = "", kind = "", category = "", hamlet = "", minPrice = "", maxPrice = "" } = {}, now = new Date()) {
  const words = fold(q).split(/\s+/).filter(Boolean);
  const min = minPrice === "" ? null : Number(minPrice);
  const max = maxPrice === "" ? null : Number(maxPrice);
  return list
    .filter((l) => isLive(l, now))
    .filter((l) => (!kind || l.kind === kind) && (!category || l.category === category) && (!hamlet || fold(l.hamlet) === fold(hamlet)))
    .filter((l) => (min == null && max == null) || (l.price != null && (min == null || l.price >= min) && (max == null || l.price <= max)))
    .filter((l) => { const h = fold([l.title, l.description, l.hamlet, CATEGORY_BY_KEY[l.category]?.label].join(" ")); return words.every((w) => h.includes(w)); })
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
}

/** Danh sách ấp đang có tin (cho bộ lọc). */
export const hamletsOf = (list) => [...new Set(list.map((l) => String(l.hamlet || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "vi"));

/** Gian hàng người bán: gom tin đặc sản theo SĐT (định danh người bán, không lộ thêm gì ngoài SĐT họ đã tự đăng). */
export function sellerStalls(list, now = new Date()) {
  const map = new Map();
  for (const l of list.filter((x) => isLive(x, now) && x.category === "dac-san" && x.kind === "ban")) {
    const key = normalizePhone(l.phone);
    if (!map.has(key)) map.set(key, { key, name: l.seller_name, hamlet: l.hamlet, listings: [] });
    map.get(key).listings.push(l);
  }
  return [...map.values()].sort((a, b) => b.listings.length - a.listings.length || a.name.localeCompare(b.name, "vi"));
}

/** Form đăng tin → { payload, errors }. Server (trigger) đặt status/hạn; client không gửi các cột đó. */
export function validateListing(form) {
  const errors = {};
  const title = String(form.title || "").trim();
  if (title.length < 5) errors.title = "Tiêu đề ít nhất 5 ký tự, ví dụ: Bán 50kg xoài cát Hòa Lộc.";
  if (!KIND_BY_KEY[form.kind]) errors.kind = "Chọn loại tin.";
  const hamlet = String(form.hamlet || "").trim();
  if (hamlet.length < 2) errors.hamlet = "Ghi ấp/khóm.";
  const seller = String(form.seller_name || "").trim();
  if (seller.length < 2) errors.seller_name = "Ghi tên người liên hệ.";
  const phone = normalizePhone(form.phone);
  if (!PHONE_RE.test(phone)) errors.phone = "SĐT di động 10 số, ví dụ 0912 345 678.";
  const rawPrice = String(form.price ?? "").replace(/[.,\s]/g, "");
  let price = null;
  if (form.kind !== "tang" && rawPrice) {
    price = Number(rawPrice);
    if (!Number.isInteger(price) || price < 0 || price > 1e9) errors.price = "Giá là số tiền (đồng), để trống nếu thỏa thuận.";
  }
  const photos = (form.photos || []).filter((u) => /^https:\/\//.test(u));
  if (photos.length > 4) errors.photos = "Tối đa 4 ảnh.";
  return {
    errors,
    payload: {
      kind: form.kind, category: CATEGORY_BY_KEY[form.category] ? form.category : "khac", title,
      description: String(form.description || "").trim().slice(0, 1500) || null,
      price, price_unit: price != null ? String(form.price_unit || "").trim().slice(0, 30) || null : null,
      hamlet, photos: photos.slice(0, 4), seller_name: seller, phone, zalo: form.zalo !== false,
    },
  };
}
