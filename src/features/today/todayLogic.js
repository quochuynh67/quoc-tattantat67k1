// Logic thuần cho "Phú Tân hôm nay": không gọi mạng, không React → test được bằng node --test.

/** Tọa độ trung tâm xã Phú Tân (An Giang) dùng cho dự báo Open-Meteo. */
export const PHU_TAN_COORDS = { latitude: 10.65, longitude: 105.3 };
export const WEATHER_CACHE_MS = 30 * 60 * 1000;

// Mã thời tiết WMO → nhãn tiếng Việt + biểu tượng
const WMO = [
  [[0], "Trời quang", "☀️"],
  [[1, 2], "Nắng xen mây", "🌤️"],
  [[3], "Nhiều mây", "☁️"],
  [[45, 48], "Sương mù", "🌫️"],
  [[51, 53, 55, 56, 57], "Mưa phùn", "🌦️"],
  [[61, 63, 80, 81], "Có mưa", "🌧️"],
  [[65, 66, 67, 82], "Mưa lớn", "🌧️"],
  [[95], "Dông", "⛈️"],
  [[96, 99], "Dông kèm mưa đá", "⛈️"],
];
export function describeWeather(code) {
  const hit = WMO.find(([codes]) => codes.includes(Number(code)));
  return hit ? { label: hit[1], emoji: hit[2] } : { label: "Không rõ", emoji: "🌡️" };
}

/**
 * Cảnh báo tự động từ dự báo Open-Meteo (ngưỡng theo cấp mưa/gió của Tổng cục KTTV):
 * - Mưa ≥ 50 mm/ngày: mưa to; ≥ 100 mm: mưa rất to.
 * - Gió giật ≥ 62 km/h (cấp 8): gió mạnh/bão; ≥ 39 km/h (cấp 6) kèm dông: dông, lốc, sét.
 * - Xác suất mưa ≥ 80%: nhắc bà con tránh phun thuốc, phơi lúa.
 */
export function weatherWarnings(daily, maxDays = 3) {
  if (!daily?.time) return [];
  const out = [];
  const n = Math.min(daily.time.length, maxDays);
  for (let i = 0; i < n; i++) {
    const day = i === 0 ? "Hôm nay" : i === 1 ? "Ngày mai" : formatDayMonth(daily.time[i]);
    const rain = Number(daily.precipitation_sum?.[i] ?? 0);
    const prob = Number(daily.precipitation_probability_max?.[i] ?? 0);
    const gust = Number(daily.wind_gusts_10m_max?.[i] ?? 0);
    const code = Number(daily.weather_code?.[i] ?? 0);
    const thunder = code >= 95;
    if (gust >= 62) out.push({ key: `gust-${i}`, severity: "danger", text: `${day}: gió giật mạnh ~${Math.round(gust)} km/h. Gia cố nhà cửa, không ra sông.` });
    if (rain >= 100) out.push({ key: `rain-${i}`, severity: "danger", text: `${day}: mưa rất to ~${Math.round(rain)} mm, đề phòng ngập úng.` });
    else if (rain >= 50) out.push({ key: `rain-${i}`, severity: "warning", text: `${day}: mưa to ~${Math.round(rain)} mm, khơi thông mương rãnh.` });
    if (thunder && gust < 62) out.push({ key: `storm-${i}`, severity: gust >= 39 ? "danger" : "warning", text: `${day}: có dông${gust >= 39 ? `, gió giật ~${Math.round(gust)} km/h` : ""}. Tránh đứng ngoài đồng khi có sét.` });
    else if (prob >= 80 && rain < 50) out.push({ key: `prob-${i}`, severity: "info", text: `${day}: khả năng mưa ${Math.round(prob)}%. Chưa nên phun thuốc, phơi lúa.` });
  }
  return out;
}

export const isFresh = (savedAt, now = Date.now(), ttl = WEATHER_CACHE_MS) =>
  Number.isFinite(savedAt) && now - savedAt >= 0 && now - savedAt < ttl;

export function formatDayMonth(iso) {
  const [, m, d] = String(iso).slice(0, 10).split("-");
  return d && m ? `${d}/${m}` : "";
}

export const formatVnd = (n) => (n == null || n === "" ? "" : Number(n).toLocaleString("vi-VN"));

// ── Giá nông sản ─────────────────────────────────────────────────────────────

/**
 * Bảng giá mới nhất mỗi mặt hàng (+ chợ), kèm chênh lệch so với lần nhập trước.
 * rows: [{commodity, name, unit, price, price_max, market, price_date, is_sample, source}]
 */
export function latestPrices(rows) {
  const groups = new Map();
  for (const r of rows || []) {
    const k = `${r.commodity}|${r.market}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }
  const out = [];
  for (const list of groups.values()) {
    list.sort((a, b) => (a.price_date < b.price_date ? 1 : a.price_date > b.price_date ? -1 : 0));
    const [cur, prev] = list;
    const change = prev ? Number(cur.price) - Number(prev.price) : null;
    out.push({
      ...cur,
      change,
      changePct: prev && Number(prev.price) ? (change / Number(prev.price)) * 100 : null,
      prevDate: prev?.price_date ?? null,
    });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, "vi"));
}

/** Chuỗi giá N ngày gần nhất của một mặt hàng (cũ → mới), cho biểu đồ. */
export function priceSeries(rows, commodity, market, days = 30, today = todayVn()) {
  const from = addDaysIso(today, -(days - 1));
  return (rows || [])
    .filter((r) => r.commodity === commodity && (!market || r.market === market) && r.price_date >= from && r.price_date <= today)
    .sort((a, b) => (a.price_date < b.price_date ? -1 : 1))
    .map((r) => ({ date: r.price_date, price: Number(r.price) }));
}

/** Đường SVG polyline cho sparkline (không cần thư viện biểu đồ). */
export function sparklinePoints(series, width = 100, height = 28, pad = 2) {
  if (!series?.length) return "";
  const vals = series.map((p) => p.price);
  const min = Math.min(...vals), max = Math.max(...vals);
  const span = max - min || 1;
  const step = series.length > 1 ? (width - pad * 2) / (series.length - 1) : 0;
  return series
    .map((p, i) => `${(pad + i * step).toFixed(1)},${(height - pad - ((p.price - min) / span) * (height - pad * 2)).toFixed(1)}`)
    .join(" ");
}

// ── Thông báo & sự kiện ─────────────────────────────────────────────────────

export const NOTICE_CATEGORY = {
  power: { label: "Cắt điện", emoji: "⚡" },
  water: { label: "Cắt nước", emoji: "🚰" },
  meeting: { label: "Họp dân", emoji: "🗣️" },
  health: { label: "Y tế – tiêm chủng", emoji: "💉" },
  flood: { label: "Triều cường – lũ", emoji: "🌊" },
  other: { label: "Thông báo", emoji: "📢" },
};

export const EVENT_CATEGORY = {
  festival: { label: "Lễ hội", emoji: "🏮" },
  community: { label: "Cộng đồng", emoji: "🤝" },
  market: { label: "Chợ phiên", emoji: "🧺" },
  sport: { label: "Thể thao", emoji: "🏐" },
  religion: { label: "Tín ngưỡng", emoji: "🛕" },
  other: { label: "Sự kiện", emoji: "📅" },
};

export const noticeIsActive = (n, now = new Date()) =>
  !!n && n.published !== false && new Date(n.valid_from) <= now && (!n.valid_to || new Date(n.valid_to) >= now);

/** Ghim lên đầu, rồi mới nhất trước. Lọc bản hết hạn (phòng khi cache cũ). */
export function sortNotices(list, now = new Date()) {
  return (list || [])
    .filter((n) => noticeIsActive(n, now))
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || new Date(b.valid_from) - new Date(a.valid_from));
}

/** Sự kiện chưa kết thúc, sớm nhất trước. */
export function upcomingEvents(list, now = new Date()) {
  return (list || [])
    .filter((e) => e.published !== false && new Date(e.ends_at || e.starts_at) >= (e.all_day ? startOfVnDay(now) : now))
    .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
}

const pad2 = (n) => String(n).padStart(2, "0");
const utcStamp = (d) =>
  `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}00Z`;
const vnDateStamp = (d) => todayVn(d).replaceAll("-", "");

/** Liên kết "Thêm vào Google Calendar" (không cần đăng nhập API). */
export function googleCalendarUrl(ev) {
  const start = new Date(ev.starts_at);
  let dates;
  if (ev.all_day) {
    const endDay = new Date((ev.ends_at ? new Date(ev.ends_at) : start).getTime() + 86400000);
    dates = `${vnDateStamp(start)}/${vnDateStamp(endDay)}`;
  } else {
    const end = ev.ends_at ? new Date(ev.ends_at) : new Date(start.getTime() + 2 * 3600000);
    dates = `${utcStamp(start)}/${utcStamp(end)}`;
  }
  const p = new URLSearchParams({ action: "TEMPLATE", text: ev.title, dates, ctz: "Asia/Ho_Chi_Minh" });
  if (ev.description) p.set("details", ev.description);
  if (ev.location) p.set("location", ev.location);
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

// ── Ngày giờ Việt Nam ────────────────────────────────────────────────────────

/** YYYY-MM-DD theo giờ Việt Nam (UTC+7, không có giờ mùa hè). */
export function todayVn(d = new Date()) {
  return new Date(d.getTime() + 7 * 3600000).toISOString().slice(0, 10);
}
export function startOfVnDay(d = new Date()) {
  return new Date(`${todayVn(d)}T00:00:00+07:00`);
}
export function addDaysIso(iso, n) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** "T7, 06/12 · 13:00" theo giờ VN. */
export function formatEventTime(ev) {
  const fmt = (d, opts) => new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", ...opts }).format(d);
  const s = new Date(ev.starts_at);
  const date = fmt(s, { weekday: "short", day: "2-digit", month: "2-digit" });
  if (ev.all_day) return `${date} · cả ngày`;
  const time = fmt(s, { hour: "2-digit", minute: "2-digit", hour12: false });
  const e = ev.ends_at ? fmt(new Date(ev.ends_at), { hour: "2-digit", minute: "2-digit", hour12: false }) : null;
  return `${date} · ${time}${e ? `–${e}` : ""}`;
}
