// Meta cho từng trang công khai (#21). Dùng chung: app (Helmet khi chuyển trang) và
// scripts/build/seo-pages.mjs (HTML dựng sẵn cho Google/Zalo/Facebook, vốn không chạy JS).
export const SITE_URL = "https://tattantat67k1.web.app";
export const SITE_NAME = "Tất tần tật – Phú Tân 67K1";
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og/og-default.jpg`; // 1200×630

export const ROUTE_META = {
  "/": { title: "Tất tần tật Phú Tân – An Giang | Tin tức, Ẩm thực & Khám phá 67K1", description: "Cổng thông tin địa phương Phú Tân, An Giang: tin tức xã, thông báo, giá nông sản, danh bạ, địa điểm, ẩm thực và vlog khám phá." },
  "/news": { title: "Tin tức Phú Tân – An Giang", description: "Tin tức, sự kiện và hoạt động cộng đồng mới nhất tại Phú Tân, An Giang." },
  "/places": { title: "Địa điểm nổi tiếng Phú Tân – An Giang", description: "Di tích, chùa chiền, cảnh đẹp và điểm tham quan ở Phú Tân và An Giang." },
  "/food": { title: "Ẩm thực đặc sản Phú Tân – An Giang", description: "Món ngon, quán ăn và đặc sản miền Tây ở Phú Tân, An Giang." },
  "/beauty-health": { title: "Làm đẹp – Phú Tân, An Giang", description: "Thông tin làm đẹp, chăm sóc bản thân tại Phú Tân, An Giang." },
  "/agriculture": { title: "Nông nghiệp Phú Tân – An Giang", description: "Kỹ thuật canh tác, mùa vụ, giá lúa và cá tra cho bà con Phú Tân, An Giang." },
  "/health": { title: "Sức khỏe – Phú Tân, An Giang", description: "Thông tin y tế, phòng bệnh và chăm sóc sức khỏe cho người dân Phú Tân." },
  "/vlogs": { title: "Vlog khám phá Phú Tân – An Giang", description: "Video review quán ăn, địa điểm và đời sống ở Phú Tân, An Giang." },
  "/du-lich": { title: "Du lịch Phú Tân – Bản đồ địa điểm, quán ăn, lưu trú", description: "Bản đồ và danh sách địa điểm tham quan, quán ăn, chỗ nghỉ ở Phú Tân, An Giang, kèm chỉ đường." },
  "/en/travel": { title: "Phu Tan travel guide – An Giang, Vietnam", description: "Places to visit, eat and stay in Phu Tan, An Giang, Mekong Delta – with map and directions.", lang: "en" },
  "/phu-tan-hom-nay": { title: "Phú Tân hôm nay – Thời tiết, giá nông sản, thông báo xã", description: "Thời tiết, giá lúa – cá tra, thông báo cắt điện, lịch họp và sự kiện ở Phú Tân hôm nay." },
  "/danh-ba": { title: "Danh bạ xã Phú Tân – số điện thoại cơ quan, khẩn cấp", description: "Số điện thoại, địa chỉ, giờ làm việc của UBND, công an, trạm y tế, trường học và đường dây nóng ở Phú Tân." },
  "/phan-anh": { title: "Phản ánh – kiến nghị với xã Phú Tân", description: "Gửi phản ánh về đường sá, rác thải, điện nước, an ninh và theo dõi tình trạng xử lý." },
  "/mua-vu": { title: "Lịch mùa vụ – hỏi đáp nông nghiệp Phú Tân", description: "Lịch thời vụ lúa, cảnh báo sâu bệnh và hỏi đáp kỹ thuật canh tác cho nông dân Phú Tân." },
  "/agri-stats": { title: "Thống kê nông nghiệp Phú Tân", description: "Số liệu diện tích, sản lượng lúa và thủy sản ở Phú Tân, An Giang." },
  "/mua-nuoc-noi": { title: "Mùa nước nổi Phú Tân", description: "Trải nghiệm mùa nước nổi miền Tây ở Phú Tân, An Giang." },
  // #13: noindex cho tới khi có ≥ 15 thủ tục được cán bộ xác nhận (khi đó bỏ robots để vào sitemap)
  "/thu-tuc": { title: "Thủ tục hành chính xã Phú Tân – hồ sơ, lệ phí, biểu mẫu", description: "Hướng dẫn giấy tờ cần chuẩn bị, lệ phí, thời hạn, nơi nộp và biểu mẫu tải về cho thủ tục hộ tịch, đất đai, BHYT ở xã Phú Tân.", robots: "noindex, follow" },
  // #15: noindex tới khi có bài được UBND xác nhận (từng bài vẫn vào sitemap khi có)
  "/chinh-quyen": { title: "Tin tức chính quyền xã Phú Tân – thông báo, văn bản, bản tin", description: "Thông báo, tin hoạt động, văn bản và bản tin tuần của UBND xã Phú Tân, ghi rõ nguồn và cán bộ xác nhận.", robots: "noindex, follow" },
  // #19: noindex — hoàn cảnh khó khăn, không cần xuất hiện trên Google
  "/can-giup-do": { title: "Cần giúp đỡ – hoàn cảnh khó khăn đã xác minh ở Phú Tân", description: "Hoàn cảnh khó khăn ở Phú Tân đã được cán bộ xác minh. Đăng ký giúp công sức, thời gian, hàng hóa.", robots: "noindex, follow" },
  "/tim-kiem": { title: "Tìm kiếm – Tất tần tật Phú Tân", description: "Tìm tin tức, địa điểm, món ăn và số điện thoại ở Phú Tân.", robots: "noindex, follow" },
};

/** Đường dẫn chuẩn (bỏ query, dấu / cuối) */
export function canonicalPath(pathname) {
  const p = String(pathname || "/").split(/[?#]/)[0].replace(/\/+$/, "");
  return p || "/";
}

export const absoluteUrl = (path) => `${SITE_URL}${path === "/" ? "/" : path}`;

/** Mô tả gọn từ HTML/văn bản bài viết: bỏ thẻ, gộp khoảng trắng, cắt ~160 ký tự theo từ */
export function plainExcerpt(html, max = 160) {
  const text = String(html || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max * 0.6)).trim()}…`;
}
