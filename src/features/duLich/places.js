// Logic thuần của mục Du lịch & ẩm thực (không phụ thuộc React/Supabase, test bằng node --test).

export const basePathFor = (lang) => (lang === "en" ? "/en/travel" : "/du-lich");
export const PHU_TAN_CENTER = [10.6385, 105.2343];

export const KINDS = {
  food: { emoji: "🍜", vi: "Quán ăn", en: "Food" },
  drink: { emoji: "☕", vi: "Cà phê, giải khát", en: "Cafés & drinks" },
  sight: { emoji: "🛕", vi: "Tham quan", en: "Sights" },
  stay: { emoji: "🏡", vi: "Lưu trú", en: "Stay" },
  transport: { emoji: "🚌", vi: "Xe đò, đò ngang", en: "Transport" },
  shop: { emoji: "🛍️", vi: "Đặc sản, mua sắm", en: "Shopping" },
  service: { emoji: "🧰", vi: "Dịch vụ khác", en: "Services" },
};
export const KIND_KEYS = Object.keys(KINDS);

export const T = {
  vi: {
    title: "Du lịch & ẩm thực Phú Tân",
    intro: "Địa điểm tham quan, quán ăn, nơi ở và xe đò ở Phú Tân, kèm giờ mở cửa, giá và chỉ đường.",
    all: "Tất cả", search: "Tìm địa điểm…", tabPlaces: "🗺️ Địa điểm", tabRoute: "🧭 Lộ trình 1 ngày", tabRegister: "🏪 Đăng ký cơ sở",
    hours: "Giờ mở cửa", price: "Giá", phone: "Điện thoại", address: "Địa chỉ", directions: "Chỉ đường", call: "Gọi",
    noCoords: "Chưa có vị trí trên bản đồ", empty: "Chưa có địa điểm nào phù hợp.", loadError: "Chưa tải được dữ liệu, thử lại sau.",
    reviews: "Đánh giá", noReviews: "Chưa có đánh giá nào. Hãy là người đầu tiên!", writeReview: "Viết đánh giá",
    yourName: "Tên của bạn", comment: "Cảm nhận (không bắt buộc)", send: "Gửi", sent: "Đã gửi! Đánh giá sẽ hiện sau khi được duyệt.",
    back: "Tất cả địa điểm", notFound: "Không tìm thấy địa điểm này.", share: "Chia sẻ", print: "In", copied: "Đã sao chép liên kết",
    english: "English", vietnamese: "Tiếng Việt", onMap: "trên bản đồ", website: "Trang web",
  },
  en: {
    title: "Visit Phu Tan – sights & food",
    intro: "Sights, places to eat, places to stay and buses in Phu Tan (An Giang, Mekong Delta), with hours, prices and directions.",
    all: "All", search: "Search places…", tabPlaces: "🗺️ Places", tabRoute: "🧭 One-day trip", tabRegister: "🏪 List your business",
    hours: "Opening hours", price: "Price", phone: "Phone", address: "Address", directions: "Directions", call: "Call",
    noCoords: "Not on the map yet", empty: "No places match.", loadError: "Could not load data, please try again later.",
    reviews: "Reviews", noReviews: "No reviews yet. Be the first!", writeReview: "Write a review",
    yourName: "Your name", comment: "Comment (optional)", send: "Send", sent: "Thanks! Your review will appear once approved.",
    back: "All places", notFound: "Place not found.", share: "Share", print: "Print", copied: "Link copied",
    english: "English", vietnamese: "Tiếng Việt", onMap: "on the map", website: "Website",
  },
};

export const kindLabel = (kind, lang = "vi") => KINDS[kind]?.[lang] ?? kind;
export const placeName = (p, lang = "vi") => (lang === "en" && p?.name_en) || p?.name || "";
export const placeSummary = (p, lang = "vi") => (lang === "en" && p?.summary_en) || p?.summary || "";
export const hasCoords = (p) => Number.isFinite(Number(p?.latitude)) && Number.isFinite(Number(p?.longitude))
  && p?.latitude !== null && p?.longitude !== null;

// Google Maps chỉ đường: theo tọa độ nếu có, không thì theo tên + địa chỉ
export function directionsUrl(p) {
  const dest = hasCoords(p) ? `${Number(p.latitude)},${Number(p.longitude)}` : [p?.name, p?.address, "Phú Tân, An Giang"].filter(Boolean).join(", ");
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
}

export function telUrl(phone) {
  const digits = String(phone || "").replace(/[^\d+]/g, "");
  return digits.length >= 8 ? `tel:${digits}` : null;
}

export function filterPlaces(places, { kind = "all", q = "" } = {}) {
  const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();
  const needle = norm(q.trim());
  return places.filter((p) => (kind === "all" || p.kind === kind)
    && (!needle || [p.name, p.name_en, p.address, p.summary].some((f) => norm(f).includes(needle))));
}

export function slugify(text) {
  return String(text || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");
}

// Kiểm tra form phía client (server cũng chặn bằng CHECK)
export function validateReview({ rating, author_name, comment }) {
  if (!(Number.isInteger(rating) && rating >= 1 && rating <= 5)) return "Hãy chọn số sao (1–5).";
  if (!author_name?.trim() || author_name.trim().length > 60) return "Hãy nhập tên (tối đa 60 ký tự).";
  if ((comment || "").length > 1000) return "Cảm nhận tối đa 1000 ký tự.";
  return null;
}

export function validateSubmission(f) {
  if (!KINDS[f.kind]) return "Hãy chọn loại hình.";
  if (!f.name?.trim() || f.name.trim().length < 2) return "Hãy nhập tên cơ sở.";
  if (!f.address?.trim() || f.address.trim().length < 3) return "Hãy nhập địa chỉ.";
  if (!f.contact_name?.trim()) return "Hãy nhập tên người liên hệ.";
  const phone = String(f.contact_phone || "").replace(/[^\d]/g, "");
  if (phone.length < 9 || phone.length > 12) return "Số điện thoại liên hệ chưa đúng.";
  if ((f.latitude !== "" && f.latitude != null) !== (f.longitude !== "" && f.longitude != null)) return "Nhập đủ cả vĩ độ và kinh độ, hoặc bỏ trống cả hai.";
  return null;
}

// Đọc "10.63, 105.23" hoặc link Google Maps có @lat,lng
export function parseLatLng(text) {
  const m = String(text || "").match(/(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
  if (!m) return null;
  const lat = Number(m[1]), lng = Number(m[2]);
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 ? { latitude: lat, longitude: lng } : null;
}

// Lộ trình gợi ý "1 ngày ở Phú Tân". placeSlug trỏ tới bảng places; kind = gợi ý chọn quán theo loại.
export const ITINERARY = [
  { time: "06:30", placeSlug: null, kind: "food",
    vi: { title: "Ăn sáng kiểu miền Tây", text: "Hủ tiếu, bún cá hoặc bánh xèo ở chợ thị trấn Phú Mỹ." },
    en: { title: "Mekong-style breakfast", text: "Noodle soup, fish noodles or crispy pancakes at Phu My town market." } },
  { time: "08:00", placeSlug: "an-hoa-tu",
    vi: { title: "Viếng An Hòa Tự", text: "Trung tâm Phật giáo Hòa Hảo, ăn mặc kín đáo khi vào chùa." },
    en: { title: "Visit An Hoa Pagoda", text: "Centre of Hoa Hao Buddhism. Dress modestly." } },
  { time: "10:00", placeSlug: "chua-giong-thanh",
    vi: { title: "Chùa Giồng Thành", text: "Di tích cấp quốc gia, ngôi chùa lâu đời của vùng." },
    en: { title: "Giong Thanh Pagoda", text: "A national heritage site and one of the oldest pagodas in the area." } },
  { time: "11:30", placeSlug: null, kind: "food",
    vi: { title: "Ăn trưa đặc sản", text: "Lẩu mắm, cá linh (mùa nước nổi), cá tra nhúng giấm." },
    en: { title: "Local lunch", text: "Fermented fish hotpot, linh fish in flood season, river fish dipped in vinegar broth." } },
  { time: "14:00", placeSlug: "thanh-duong-mubarak",
    vi: { title: "Làng Chăm & thánh đường Mubarak", text: "Tìm hiểu văn hóa người Chăm, dệt thổ cẩm; giữ yên lặng giờ cầu nguyện." },
    en: { title: "Cham village & Mubarak Mosque", text: "Cham culture and weaving. Keep quiet during prayer times." } },
  { time: "16:30", placeSlug: "vam-nao-long-ho-tan-trung",
    vi: { title: "Hoàng hôn ở Vàm Nao", text: "Ngắm sông Vàm Nao, lòng hồ Tân Trung; mùa nước nổi (tháng 8–11) đẹp nhất." },
    en: { title: "Sunset at Vam Nao", text: "Vam Nao river and Tan Trung lake, best in the flood season (Aug–Nov)." } },
  { time: "18:30", placeSlug: null, kind: "food",
    vi: { title: "Ăn tối & nghỉ đêm", text: "Chọn quán ăn và homestay trong danh sách địa điểm." },
    en: { title: "Dinner & overnight", text: "Pick a restaurant and a homestay from the places list." } },
];

export function resolveItinerary(places, lang = "vi") {
  const bySlug = new Map(places.map((p) => [p.slug, p]));
  return ITINERARY.map((s) => ({ ...s, ...s[lang], place: s.placeSlug ? bySlug.get(s.placeSlug) || null : null }));
}

export function itineraryText(stops, lang = "vi", url = "") {
  const head = lang === "en" ? "One day in Phu Tan (An Giang)" : "Lộ trình 1 ngày ở Phú Tân (An Giang)";
  const lines = stops.map((s) => `${s.time} – ${s.title}${s.place ? ` (${placeName(s.place, lang)})` : ""}: ${s.text}`);
  return [head, ...lines, url].filter(Boolean).join("\n");
}
