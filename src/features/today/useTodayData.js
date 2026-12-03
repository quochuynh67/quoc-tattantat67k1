// Tải song song thời tiết + giá + thông báo + sự kiện + cảnh báo nông nghiệp.
// Kết quả giữ trong bộ nhớ 5 phút để trang chủ và /phu-tan-hom-nay dùng chung, không tải lại.
import { useCallback, useEffect, useState } from "react";
import { fetchWeather, getCachedWeather } from "./weatherApi";
import { listPrices, listNotices, listEvents, friendlyError } from "./todayApi";
import { listLiveAlerts } from "../muaVu/farmApi";

const DB_TTL = 5 * 60 * 1000;
let dbCache = null; // { at, prices, notices, events, alerts }

const settle = async (p) => {
  try { return { data: await p, error: "" }; } catch (err) {
    console.warn("[today]", friendlyError(err));
    // Bà con chỉ cần biết tạm thời chưa xem được; chi tiết kỹ thuật nằm ở console và trang admin.
    return { data: null, error: /mạng/.test(friendlyError(err)) ? "Mất kết nối mạng, thử lại sau nha." : "Tạm thời chưa tải được dữ liệu, bà con thử lại sau nha." };
  }
};

export function useTodayData() {
  const [weather, setWeather] = useState(() => {
    const c = getCachedWeather();
    return { data: c?.data ?? null, savedAt: c?.savedAt ?? null, stale: false, error: "", loading: !c };
  });
  const [db, setDb] = useState(() => ({
    prices: dbCache?.prices ?? null, notices: dbCache?.notices ?? null, events: dbCache?.events ?? null,
    alerts: dbCache?.alerts ?? [], errors: {}, loading: !dbCache,
  }));

  const loadWeather = useCallback(async (force = false) => {
    setWeather((w) => ({ ...w, loading: !w.data, error: "" }));
    try {
      const r = await fetchWeather({ force });
      setWeather({ data: r.data, savedAt: r.savedAt, stale: r.stale, error: "", loading: false });
    } catch {
      setWeather((w) => ({ ...w, loading: false, error: "Không tải được dự báo thời tiết. Kiểm tra mạng rồi thử lại." }));
    }
  }, []);

  const loadDb = useCallback(async (force = false) => {
    if (!force && dbCache && Date.now() - dbCache.at < DB_TTL) return;
    setDb((d) => ({ ...d, loading: !d.prices }));
    const [p, n, e, a] = await Promise.all([settle(listPrices()), settle(listNotices()), settle(listEvents()), settle(listLiveAlerts())]);
    const next = { prices: p.data ?? [], notices: n.data ?? [], events: e.data ?? [], alerts: a.data ?? [] };
    if (!p.error && !n.error && !e.error) dbCache = { at: Date.now(), ...next };
    setDb({ ...next, errors: { prices: p.error, notices: n.error, events: e.error }, loading: false });
  }, []);

  useEffect(() => {
    loadWeather();
    loadDb();
  }, [loadWeather, loadDb]);

  return { weather, db, reloadWeather: () => loadWeather(true), reloadDb: () => loadDb(true) };
}

/** Xóa cache sau khi admin sửa dữ liệu. */
export const invalidateTodayCache = () => { dbCache = null; };
