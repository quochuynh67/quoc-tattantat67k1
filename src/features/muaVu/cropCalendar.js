// Lịch thời vụ tham khảo cho Phú Tân (An Giang). Mỗi việc tính theo số ngày so với
// "mốc" của vụ (ngày sạ, ngày thả giống, ngày ra hoa…). Nội dung mang tính tham khảo:
// luôn ưu tiên khuyến cáo của trạm khuyến nông địa phương.

export const CROPS = {
  lua: {
    name: "Lúa",
    emoji: "🌾",
    anchor: "Ngày sạ",
    unit: "công",
    seasons: "Đông Xuân: sạ tháng 11–12 · Hè Thu: sạ tháng 4–5 · Thu Đông (trong đê bao): sạ tháng 8",
    months: { 1: "Chăm sóc ĐX", 2: "Thu hoạch ĐX", 3: "Thu hoạch ĐX", 4: "Sạ Hè Thu", 5: "Sạ Hè Thu", 6: "Chăm sóc HT", 7: "Thu hoạch HT", 8: "Sạ Thu Đông", 9: "Chăm sóc TĐ", 10: "Nước nổi", 11: "Thu hoạch TĐ · Sạ ĐX", 12: "Sạ Đông Xuân" },
    tasks: [
      { key: "lam-dat", day: -15, title: "Làm đất, vệ sinh đồng ruộng", detail: "Cày xới, trục, san phẳng mặt ruộng; dọn sạch lúa chét, cỏ dại để cắt nguồn rầy và bệnh." },
      { key: "ngam-u", day: -3, title: "Ngâm ủ giống", detail: "Dùng giống xác nhận; ngâm 24–36 giờ, ủ 24 giờ đến khi nứt nanh." },
      { key: "sa", day: 0, title: "Gieo sạ", detail: "Lượng giống 80–120 kg/ha (sạ hàng, sạ thưa). Giữ ruộng đủ ẩm, không đọng nước." },
      { key: "co-dai", day: 3, title: "Quản lý cỏ, ốc bươu vàng", detail: "Phun thuốc tiền nảy mầm nếu cần; đặt bẫy/nhặt ốc ở mương." },
      { key: "bon-1", day: 9, title: "Bón thúc lần 1", detail: "Bón khoảng 7–10 ngày sau sạ (NSS): đạm + lân, đưa nước vào ruộng 3–5 cm." },
      { key: "bon-2", day: 20, title: "Bón thúc lần 2", detail: "18–22 NSS: đạm + kali, dặm lúa chỗ thưa." },
      { key: "tham-dong", day: 28, title: "Thăm đồng: rầy nâu, sâu cuốn lá", detail: "Kiểm tra gốc lúa và mặt lá; theo dõi bẫy đèn của trạm khuyến nông trước khi phun." },
      { key: "bon-dong", day: 42, title: "Bón đón đòng", detail: "40–45 NSS: kali + đạm (dựa vào bảng so màu lá)." },
      { key: "dao-on", day: 55, title: "Phòng đạo ôn cổ bông, lem lép hạt", detail: "Phun ngừa khi lúa trổ lác đác và sau trổ đều nếu thời tiết ẩm, sương mù." },
      { key: "rut-nuoc", day: 80, title: "Rút nước ruộng", detail: "Rút cạn khoảng 7–10 ngày trước thu hoạch để ruộng khô, máy gặt dễ xuống." },
      { key: "thu-hoach", day: 95, title: "Thu hoạch", detail: "Gặt khi 85–90% hạt chín vàng; phơi/sấy ngay, độ ẩm hạt còn 14%." },
    ],
  },
  xoai: {
    name: "Xoài",
    emoji: "🥭",
    anchor: "Ngày bắt đầu (sau thu hoạch vụ trước)",
    unit: "công",
    seasons: "Xử lý ra hoa rải vụ quanh năm; vụ thuận ra hoa tháng 12–1, thu hoạch tháng 4–5.",
    months: { 1: "Ra hoa", 2: "Đậu trái", 3: "Nuôi trái", 4: "Thu hoạch", 5: "Thu hoạch", 6: "Tỉa cành", 7: "Nuôi đọt", 8: "Nuôi đọt", 9: "Mùa mưa: phòng thán thư", 10: "Già đọt", 11: "Xử lý ra hoa", 12: "Kích thích ra hoa" },
    tasks: [
      { key: "tia-canh", day: 0, title: "Tỉa cành, bón phân phục hồi", detail: "Tỉa cành sâu, cành tăm; bón phân hữu cơ + NPK giúp cây hồi sức." },
      { key: "nuoi-dot", day: 30, title: "Bón phân nuôi đọt", detail: "Ra 2–3 đợt đọt đồng loạt; phòng sâu ăn đọt, rầy." },
      { key: "xu-ly", day: 75, title: "Xử lý Paclobutrazol", detail: "Khi đọt cuối đã già (lá chuyển xanh đậm); liều theo đường kính tán." },
      { key: "kich-hoa", day: 105, title: "Kích thích ra hoa", detail: "Phun KNO3/Thiourea theo khuyến cáo khi mầm hoa đã phân hóa." },
      { key: "ra-hoa", day: 120, title: "Ra hoa: phòng thán thư, rầy bông", detail: "Phun ngừa trước và sau nở hoa; không phun lúc hoa nở rộ." },
      { key: "dau-trai", day: 140, title: "Đậu trái: bón phân nuôi trái", detail: "Bổ sung kali, canxi–bo hạn chế rụng trái." },
      { key: "bao-trai", day: 160, title: "Bao trái", detail: "Bao khi trái 40–45 ngày tuổi, sau khi phun thuốc ngừa ruồi đục trái." },
      { key: "thu-hoach", day: 215, title: "Thu hoạch", detail: "Khoảng 90–110 ngày sau đậu trái tùy giống (Cát Hòa Lộc ~100 ngày)." },
    ],
  },
  catra: {
    name: "Cá tra",
    emoji: "🐟",
    anchor: "Ngày thả giống",
    unit: "m² ao",
    seasons: "Thả quanh năm; tránh thả cá giống lúc giao mùa (tháng 4–5, 9–10) dễ bệnh.",
    months: { 1: "Mùa khô", 2: "Mùa khô", 3: "Nắng nóng: oxy", 4: "Giao mùa: bệnh", 5: "Giao mùa: bệnh", 6: "Thả nuôi", 7: "Thả nuôi", 8: "Nước lên", 9: "Lũ: phòng tràn ao", 10: "Giao mùa: bệnh", 11: "Thả nuôi", 12: "Thả nuôi" },
    tasks: [
      { key: "cai-tao-ao", day: -14, title: "Cải tạo ao", detail: "Sên vét bùn, bón vôi 10–15 kg/100 m², phơi đáy ao, gia cố bờ." },
      { key: "lay-nuoc", day: -3, title: "Lấy nước, xử lý nước", detail: "Lọc nước qua lưới; kiểm tra pH 6,5–8, oxy > 3 mg/L." },
      { key: "tha-giong", day: 0, title: "Thả giống", detail: "Chọn cá giống đã kiểm dịch; tắm nước muối 2–3% trước khi thả, thả lúc sáng sớm." },
      { key: "ty-le-song", day: 7, title: "Kiểm tra tỷ lệ sống", detail: "Quan sát cá ăn, vớt cá chết, ghi nhật ký thức ăn." },
      { key: "thay-nuoc", day: 30, title: "Thay nước, kiểm tra mẫu", detail: "Thay 20–30% nước định kỳ; cân mẫu điều chỉnh lượng thức ăn." },
      { key: "gan-than-mu", day: 60, title: "Phòng bệnh gan thận mủ, xuất huyết", detail: "Bổ sung vitamin C, men vi sinh; báo cán bộ thủy sản khi cá bỏ ăn." },
      { key: "can-mau", day: 120, title: "Cân mẫu, tính FCR", detail: "Đánh giá tăng trưởng; liên hệ thương lái/công ty để lên kế hoạch bán." },
      { key: "thu-hoach", day: 185, title: "Thu hoạch", detail: "Cá đạt 0,8–1 kg; ngưng thuốc/kháng sinh đúng thời gian cách ly." },
    ],
  },
  buoi: {
    name: "Bưởi",
    emoji: "🍊",
    anchor: "Ngày ra hoa",
    unit: "công",
    seasons: "Bưởi Năm Roi, da xanh xử lý ra hoa để thu hoạch dịp Tết (ra hoa khoảng tháng 5–6).",
    months: { 1: "Thu hoạch Tết", 2: "Tỉa cành", 3: "Bón phục hồi", 4: "Xiết nước", 5: "Ra hoa", 6: "Đậu trái", 7: "Nuôi trái", 8: "Bao trái", 9: "Nuôi trái", 10: "Mùa mưa: thối gốc", 11: "Nuôi trái", 12: "Thu hoạch Tết" },
    tasks: [
      { key: "xiet-nuoc", day: -30, title: "Xử lý ra hoa (xiết nước)", detail: "Rút nước mương, để khô liếp 15–20 ngày rồi tưới đẫm lại." },
      { key: "ra-hoa", day: 0, title: "Ra hoa: phòng nhện, sâu vẽ bùa", detail: "Phun ngừa nhện đỏ, rầy chổng cánh; không phun lúc hoa nở rộ." },
      { key: "dau-trai", day: 30, title: "Đậu trái: bón phân nuôi trái", detail: "NPK + phân hữu cơ; tỉa bớt trái dị dạng." },
      { key: "duc-trai", day: 60, title: "Phòng sâu đục trái", detail: "Theo dõi bướm đẻ trứng; vệ sinh trái rụng." },
      { key: "bao-trai", day: 90, title: "Bao trái", detail: "Bao trái giúp vỏ đẹp, hạn chế sâu đục trái." },
      { key: "thu-hoach", day: 200, title: "Thu hoạch", detail: "Khoảng 6,5–7 tháng sau khi đậu trái (Năm Roi); ngưng thuốc trước 15–20 ngày." },
    ],
  },
};

export const CROP_KEYS = Object.keys(CROPS);

const DAY_MS = 86_400_000;

/** "YYYY-MM-DD" → Date (UTC, tránh lệch múi giờ). */
export function parseDate(iso) {
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatIso(date) {
  return date.toISOString().slice(0, 10);
}

export function addDays(iso, days) {
  return formatIso(new Date(parseDate(iso).getTime() + days * DAY_MS));
}

export function daysBetween(fromIso, toIso) {
  return Math.round((parseDate(toIso).getTime() - parseDate(fromIso).getTime()) / DAY_MS);
}

export function todayIso(now = new Date()) {
  // Giờ Việt Nam (UTC+7) để "hôm nay" không lệch khi gần nửa đêm
  return formatIso(new Date(now.getTime() + 7 * 3_600_000));
}

/**
 * Danh sách việc của một vụ, kèm hạn và trạng thái.
 * status: done | overdue | today | soon (≤ 7 ngày) | later
 */
export function seasonTasks(season, today = todayIso()) {
  const crop = CROPS[season?.crop_key];
  if (!crop || !season.start_date) return [];
  const done = new Set(season.done_tasks || []);
  return crop.tasks.map((t) => {
    const due = addDays(season.start_date, t.day);
    const left = daysBetween(today, due);
    let status = "later";
    if (done.has(t.key)) status = "done";
    else if (left < 0) status = "overdue";
    else if (left === 0) status = "today";
    else if (left <= 7) status = "soon";
    return { ...t, due, left, status, seasonId: season.id, seasonName: season.name, cropKey: season.crop_key };
  });
}

/** Việc chưa làm đã quá hạn hoặc tới hạn trong `withinDays` ngày, của mọi vụ đang làm. */
export function upcomingTasks(seasons, today = todayIso(), withinDays = 14) {
  return (seasons || [])
    .filter((s) => !s.end_date || s.end_date >= today)
    .flatMap((s) => seasonTasks(s, today))
    .filter((t) => t.status !== "done" && t.left <= withinDays && t.left >= -30)
    .sort((a, b) => a.left - b.left);
}

const icsEscape = (s) => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** File .ics (nhắc 7 giờ sáng ngày làm việc) để thêm vào lịch điện thoại. */
export function tasksToIcs(tasks, stamp = new Date()) {
  const dtstamp = stamp.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//tattantat-phutan//so-mua-vu//VI", "CALSCALE:GREGORIAN"];
  for (const t of tasks) {
    const day = t.due.replace(/-/g, "");
    lines.push(
      "BEGIN:VEVENT",
      `UID:${t.seasonId || "vu"}-${t.key}@tattantat-phutan`,
      `DTSTAMP:${dtstamp}`,
      // Giờ "trôi" (không múi giờ) = 7 giờ sáng theo giờ máy người dùng
      `DTSTART:${day}T070000`,
      `DTEND:${day}T080000`,
      `SUMMARY:${icsEscape(`${t.seasonName ? `[${t.seasonName}] ` : ""}${t.title}`)}`,
      `DESCRIPTION:${icsEscape(t.detail || "")}`,
      "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsEscape(t.title)}`, "TRIGGER:-PT0M", "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
