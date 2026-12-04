// Logic điều hướng dùng chung cho Header (desktop) và BottomNav (điện thoại) – #38. Thuần, có test.

/** Các mục bài viết; `slug` khớp bảng sections để theo cấu hình ẩn/hiện (SiteSettings.visibleSectionSlugs). */
export const SECTION_NAV = [
  { slug: "news", to: "/news", label: "Tin tức", icon: "📰" },
  { slug: "places", to: "/places", label: "Địa điểm", icon: "📍" },
  { slug: "food", to: "/food", label: "Ẩm thực", icon: "🍲" },
  { slug: "beautyHealth", to: "/beauty-health", label: "Làm đẹp", icon: "💆" },
  { slug: "agriculture", to: "/agriculture", label: "Nông nghiệp", icon: "🌾" },
  { slug: "health", to: "/health", label: "Sức khỏe", icon: "🩺" },
];

/** visibleSectionSlugs = null (chưa tải cấu hình) → hiện đủ, như Header cũ. */
export function visibleSections(visibleSectionSlugs) {
  return SECTION_NAV.filter((s) => !visibleSectionSlugs || visibleSectionSlugs.has(s.slug));
}

/**
 * Trang toàn màn hình hoặc khu vực riêng: KHÔNG hiện thanh dưới.
 * /vlogs: lướt video toàn màn hình; /galaxy, /mua-nuoc-noi*, /nong-nghiep-3d: game toàn màn hình;
 * /admin*, /trading*, đăng nhập admin/trader: khu vực có điều hướng riêng.
 */
export function isBottomNavHidden(pathname) {
  return (
    pathname === "/vlogs" ||
    pathname === "/galaxy" ||
    pathname === "/nong-nghiep-3d" ||
    pathname.startsWith("/mua-nuoc-noi") ||
    pathname.startsWith("/admin") ||
    pathname === "/admin-login" ||
    pathname.startsWith("/trading") ||
    pathname === "/trading-login"
  );
}

/**
 * Tối đa 5 mục: Trang chủ, Hôm nay, Tin tức, Vlog, Thêm.
 * Tin tức chỉ hiện khi mục "news" được bật; Vlog chỉ khi canExplore (như nút Vlog ở trang chủ).
 */
export function bottomNavItems({ visibleSectionSlugs = null, canExplore = false } = {}) {
  const items = [
    { key: "home", to: "/", label: "Trang chủ", icon: "🏠", end: true },
    { key: "today", to: "/phu-tan-hom-nay", label: "Hôm nay", icon: "☀️" },
  ];
  if (!visibleSectionSlugs || visibleSectionSlugs.has("news")) items.push({ key: "news", to: "/news", label: "Tin tức", icon: "📰" });
  if (canExplore) items.push({ key: "vlog", to: "/vlogs", label: "Vlog", icon: "🎬" });
  items.push({ key: "more", label: "Thêm", icon: "☰" });
  return items;
}

/** Đường dẫn hiện tại có thuộc một mục trong menu "Thêm" (để tô sáng nút Thêm)? */
export function isInMoreMenu(pathname, mainItems) {
  if (pathname === "/" || pathname === "/tim-kiem") return false;
  return !mainItems.some((it) => it.to && it.to !== "/" && (pathname === it.to || pathname.startsWith(`${it.to}/`)));
}
