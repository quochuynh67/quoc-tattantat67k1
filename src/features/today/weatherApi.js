// Dự báo Open-Meteo (miễn phí, không cần khóa). Cache 30 phút: bộ nhớ + localStorage
// (localStorage chỉ là bộ đệm tăng tốc, nguồn dữ liệu là API).
import { PHU_TAN_COORDS, WEATHER_CACHE_MS, isFresh } from "./todayLogic.js";

export const WEATHER_CACHE_KEY = "pt-weather-v1";
const CACHE_KEY = WEATHER_CACHE_KEY;
let memory = null; // { savedAt, data }
let inflight = null;

const readCache = () => {
  if (memory) return memory;
  try { return JSON.parse(localStorage.getItem(CACHE_KEY)) || null; } catch { return null; }
};

/** Bản đã lưu (kể cả đã cũ) để hiện ngay trong lúc tải bản mới. */
export const getCachedWeather = () => readCache();

export function buildWeatherUrl({ latitude, longitude } = PHU_TAN_COORDS) {
  const p = new URLSearchParams({
    latitude: String(latitude), longitude: String(longitude),
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_gusts_10m,precipitation",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_gusts_10m_max",
    timezone: "Asia/Bangkok", // UTC+7, trùng giờ Việt Nam
    forecast_days: "4",
  });
  return `https://api.open-meteo.com/v1/forecast?${p}`;
}

/** Promise dự báo do script trong index.html gửi sớm; chỉ dùng một lần. */
export function takeEarlyWeather(scope = globalThis) {
  const early = scope?.__ptWeatherEarly;
  if (!early) return null;
  scope.__ptWeatherEarly = undefined;
  return early;
}

/** Trả về { savedAt, data, stale }. Lỗi mạng mà còn bản cũ → trả bản cũ với stale=true. */
export async function fetchWeather({ force = false } = {}) {
  const cached = readCache();
  if (!force && cached && isFresh(cached.savedAt, Date.now(), WEATHER_CACHE_MS)) return { ...cached, stale: false };
  if (!inflight) {
    inflight = (async () => {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 8000);
      try {
        // index.html (scripts/build/homeBoot.mjs) có thể đã gửi request này từ trước khi JS tải xong
        const early = !force ? takeEarlyWeather() : null;
        const data = early ? await early : await (async () => {
          const res = await fetch(buildWeatherUrl(), { signal: ctrl.signal });
          if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
          return res.json();
        })();
        memory = { savedAt: Date.now(), data };
        try { localStorage.setItem(CACHE_KEY, JSON.stringify(memory)); } catch { /* bộ nhớ đầy / chế độ riêng tư */ }
        return { ...memory, stale: false };
      } finally {
        clearTimeout(timer);
        inflight = null;
      }
    })();
  }
  try {
    return await inflight;
  } catch (err) {
    if (cached) return { ...cached, stale: true };
    throw err;
  }
}
