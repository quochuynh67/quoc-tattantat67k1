// src/lib/tools.js – danh sách tiện ích theo nhóm (section), dùng chung cho Header dropdown và ToolsSection (trang chủ)

// `menu`: "tienich" → menu "Tiện ích"; "giaitri" → menu "Giải trí" (game + công cụ vui, #38).
// `inCarousel: false`: có trong menu nhưng không đưa vào vòng xoay tiện ích ở trang chủ.
export const TOOL_SECTIONS = [
  {
    section: "🤝 Cộng đồng",
    menu: "tienich",
    tools: [
      {
        id: "community",
        label: "Phú Tân hôm nay",
        icon: "🏡",
        url: "/phu-tan-hom-nay",
        tagline: "Bản tin, chợ quê & sổ mùa vụ",
        gradient: "linear-gradient(135deg, #176b4d 0%, #d99a27 100%)",
      },
      {
        id: "phananh",
        label: "Phản ánh – kiến nghị",
        icon: "📣",
        url: "/phan-anh",
        tagline: "Gửi và tra cứu phản ánh",
        gradient: "linear-gradient(135deg, #b45309 0%, #f59e0b 100%)",
        inCarousel: false,
      },
      {
        id: "danhba",
        label: "Danh bạ xã",
        icon: "☎️",
        url: "/danh-ba",
        tagline: "UBND, trạm y tế, trường học, đường dây nóng",
        gradient: "linear-gradient(135deg, #0f766e 0%, #14b8a6 100%)",
        inCarousel: false,
      },
    ],
  },
  {
    section: "🌾 Nông nghiệp & du lịch",
    menu: "tienich",
    tools: [
      {
        id: "trade",
        label: "Mua bán rau cải",
        icon: "🌿",
        url: "/trading",
        tagline: "Chợ nông sản online",
        gradient: "linear-gradient(135deg, #11998E 0%, #38EF7D 100%)",
      },
      {
        id: "dulich",
        label: "Du lịch & ẩm thực",
        icon: "🛶",
        url: "/du-lich",
        tagline: "Bản đồ, giờ mở cửa, đánh giá, lộ trình 1 ngày",
        gradient: "linear-gradient(135deg, #0f766e 0%, #b45309 100%)",
      },
      {
        id: "muavu",
        label: "Sổ mùa vụ & hỏi AI",
        icon: "📒",
        url: "/mua-vu",
        tagline: "Chi thu, lịch thời vụ, cảnh báo sâu bệnh",
        gradient: "linear-gradient(135deg, #2E7D32 0%, #00695C 100%)",
      },
      {
        id: "agristats",
        label: "Biến động nông thuỷ sản",
        icon: "📈",
        url: "/agri-stats",
        tagline: "Giá & sản lượng theo mùa",
        gradient: "linear-gradient(135deg, #0F2027 0%, #2C5364 100%)",
      },
      {
        id: "scale",
        label: "Tính toán cân lúa",
        icon: "🧮",
        url: "#",
        tagline: "Sắp ra mắt",
        gradient: "linear-gradient(135deg, #757F9A 0%, #D7DDE8 100%)",
      },
    ],
  },
  {
    section: "🎮 Trò chơi",
    menu: "giaitri",
    tools: [
      {
        id: "muanuocnoi",
        label: "Mùa nước nổi",
        icon: "🌊",
        url: "/mua-nuoc-noi",
        tagline: "Phiêu lưu miền sông nước",
        gradient: "linear-gradient(135deg, #0369a1 0%, #38bdf8 100%)",
        inCarousel: false,
      },
      {
        id: "agri3d",
        label: "Ao nuôi cá tra 3D",
        icon: "🐟",
        url: "/nong-nghiep-3d",
        tagline: "Mô phỏng chăm ao cá",
        gradient: "linear-gradient(135deg, #065f46 0%, #34d399 100%)",
        inCarousel: false,
      },
      {
        id: "galaxy",
        label: "Vũ trụ ký ức",
        icon: "🌌",
        url: "/galaxy",
        tagline: "Không gian 3D lãng mạn",
        gradient: "linear-gradient(135deg, #020111 0%, #3a007c 100%)",
      },
      {
        id: "kidsbrain",
        label: "Rèn Trí Nào & Trị Liệu",
        icon: "🧠",
        url: "/kids-brain-lab",
        tagline: "Hoạt Động AI & Trợ Lý Tự Kỷ",
        gradient: "linear-gradient(135deg, #FF6B6B 0%, #FFD93D 50%, #6BCB77 100%)",
      },
      {
        id: "relax",
        label: "Thử nghiệm jx2 browser",
        icon: "🧘",
        url: "https://quocplayjx2web.vercel.app/?embded=zalo",
        tagline: "Sắp ra mắt",
        gradient: "linear-gradient(135deg, #8E2DE2 0%, #4A00E0 100%)",
      },
    ],
  },
  {
    section: "🎨 Sáng tạo vui",
    menu: "giaitri",
    tools: [
      {
        id: "newspaper",
        label: "Xuất bản báo riêng",
        icon: "📰",
        url: "/newspaper",
        tagline: "Tạo trang báo của bạn",
        gradient: "linear-gradient(135deg, #304352 0%, #d7d2cc 100%)",
      },
      {
        id: "wish",
        label: "Tạo văn lời chúc hay",
        icon: "🎉",
        url: "/wishes",
        tagline: "Lời chúc bằng AI",
        gradient: "linear-gradient(135deg, #F2994A 0%, #F2C94C 100%)",
      },
      {
        id: "menu",
        label: "Tạo menu thực đơn",
        icon: "🍽️",
        url: "/menu",
        tagline: "Thiết kế thực đơn đẹp",
        gradient: "linear-gradient(135deg, #EB5757 0%, #F2994A 100%)",
      },
      {
        id: "restore",
        label: "Phục dựng ảnh cũ",
        icon: "🖼️",
        url: "/photo-restore",
        tagline: "Khôi phục ảnh xưa",
        gradient: "linear-gradient(135deg, #2193B0 0%, #6DD5ED 100%)",
      },
    ],
  },
];

/** Nhóm tiện ích của một menu ("tienich" | "giaitri"). */
export const toolSectionsFor = (menu) => TOOL_SECTIONS.filter((s) => s.menu === menu);

// Flat list for carousel and backward-compatible consumers
export const TOOLS = TOOL_SECTIONS.flatMap((s) => s.tools).filter((t) => t.inCarousel !== false);

// Điều hướng tiện ích — dùng chung: route nội bộ qua navigate, link ngoài qua window.open
// (window.open bị block trong webview/iframe → fallback về location.href)
export function openTool(url, navigate) {
  if (!url || url === "#") return;
  if (url.startsWith("/")) {
    navigate(url);
  } else {
    const popup = window.open(url, "_blank");
    if (!popup || popup.closed || typeof popup.closed === "undefined") {
      window.location.href = url;
    }
  }
}
