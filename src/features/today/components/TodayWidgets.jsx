// Các khối hiển thị của "Phú Tân hôm nay": thời tiết, giá, thông báo, sự kiện.
// Mỗi khối tự lo 3 trạng thái: đang tải (skeleton), trống, lỗi (có nút thử lại).
import React, { useMemo, useState } from "react";
import { Box, Paper, Typography, Stack, Chip, Button, Alert, Skeleton, Link, Collapse, ButtonBase } from "@mui/material";
import EventIcon from "@mui/icons-material/Event";
import RefreshIcon from "@mui/icons-material/Refresh";
import {
  describeWeather, weatherWarnings, formatDayMonth, formatVnd, latestPrices, priceSeries, sparklinePoints,
  sortNotices, upcomingEvents, googleCalendarUrl, formatEventTime, NOTICE_CATEGORY, EVENT_CATEGORY,
} from "../todayLogic.js";

const fmtTime = (ts) => new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(ts));
const fmtDateTime = (ts) => new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", hour12: false }).format(new Date(ts));

export const SampleChip = () => (
  <Chip size="small" label="Dữ liệu mẫu" color="warning" variant="outlined" sx={{ height: 22, fontWeight: 600 }}
    title="Chưa có số liệu chính thức từ UBND, chỉ để minh họa" />
);

export function TodayCard({ title, icon, action, children, sx }) {
  return (
    <Paper variant="outlined" sx={{ p: { xs: 1.75, sm: 2.25 }, borderRadius: 3, bgcolor: "var(--color-surface)", minWidth: 0, ...sx }}>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1.25, minHeight: 32 }}>
        <Box component="span" aria-hidden sx={{ fontSize: 22 }}>{icon}</Box>
        <Typography component="h3" sx={{ fontWeight: 800, fontSize: 18, flex: 1, color: "var(--color-text)" }}>{title}</Typography>
        {action}
      </Stack>
      {children}
    </Paper>
  );
}

const Loading = ({ rows = 3 }) => (
  <Stack spacing={1} aria-busy="true" aria-label="Đang tải">
    {Array.from({ length: rows }, (_, i) => <Skeleton key={i} variant="rounded" height={44} />)}
  </Stack>
);
const Empty = ({ children }) => (
  <Typography sx={{ color: "var(--color-text-subtle)", fontSize: 16, py: 1 }}>{children}</Typography>
);
const ErrorBox = ({ message, onRetry }) => (
  <Alert severity="error" action={onRetry && <Button color="inherit" size="small" onClick={onRetry} sx={{ minHeight: 44, whiteSpace: "nowrap" }}>Thử lại</Button>}>
    {message}
  </Alert>
);

// ── Thời tiết + cảnh báo ─────────────────────────────────────────────────────

const ALERT_SEVERITY = { info: "info", warning: "warning", danger: "error" };

/** Gộp: cảnh báo tự động từ dự báo + cảnh báo thời tiết/lũ/mặn do khuyến nông đăng + thông báo triều cường. */
export function useWarnings(weather, db) {
  return useMemo(() => {
    const auto = weatherWarnings(weather.data?.daily).map((w) => ({ ...w, source: "Dự báo Open-Meteo" }));
    const agri = (db.alerts || [])
      .filter((a) => ["weather", "flood", "salinity"].includes(a.kind))
      .map((a) => ({ key: `agri-${a.id}`, severity: a.severity, text: a.title, source: "Khuyến nông" }));
    const flood = sortNotices(db.notices).filter((n) => n.category === "flood")
      .map((n) => ({ key: `notice-${n.id}`, severity: "warning", text: n.title, source: n.issuer || "Thông báo xã", sample: n.is_sample }));
    return [...flood, ...agri, ...auto];
  }, [weather.data, db.alerts, db.notices]);
}

export function WeatherWidget({ weather, warnings, onRetry, compact = false }) {
  const { data, savedAt, stale, error, loading } = weather;
  const cur = data?.current;
  const d = data?.daily;
  const desc = describeWeather(cur?.weather_code);
  return (
    <TodayCard title="Thời tiết Phú Tân" icon="🌦️"
      action={savedAt && <Typography sx={{ fontSize: 13, color: "var(--color-text-subtle)" }}>{stale ? "Bản cũ · " : ""}{fmtTime(savedAt)}</Typography>}>
      {loading && !data ? <Loading rows={2} /> : error && !data ? <ErrorBox message={error} onRetry={onRetry} /> : (
        <>
          {cur && (
            <Stack direction="row" alignItems="center" spacing={1.5}>
              <Box component="span" sx={{ fontSize: 44, lineHeight: 1 }} aria-hidden>{desc.emoji}</Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: 32, fontWeight: 800, lineHeight: 1.1 }}>{Math.round(cur.temperature_2m)}°C</Typography>
                <Typography sx={{ fontSize: 16 }}>{desc.label} · cảm giác {Math.round(cur.apparent_temperature)}°</Typography>
                <Typography sx={{ fontSize: 14, color: "var(--color-text-subtle)" }}>
                  Độ ẩm {cur.relative_humidity_2m}% · gió {Math.round(cur.wind_speed_10m)} km/h
                </Typography>
              </Box>
            </Stack>
          )}
          {d && !compact && (
            <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 1, mt: 1.5 }}>
              {d.time.slice(1, 4).map((t, i) => {
                const k = i + 1;
                const w = describeWeather(d.weather_code[k]);
                return (
                  <Box key={t} sx={{ textAlign: "center", p: 1, borderRadius: 2, bgcolor: "var(--color-background-alt)" }}>
                    <Typography sx={{ fontSize: 14, fontWeight: 700 }}>{k === 1 ? "Mai" : formatDayMonth(t)}</Typography>
                    <Box sx={{ fontSize: 22 }} aria-label={w.label}>{w.emoji}</Box>
                    <Typography sx={{ fontSize: 14 }}>{Math.round(d.temperature_2m_min[k])}–{Math.round(d.temperature_2m_max[k])}°</Typography>
                    <Typography sx={{ fontSize: 13, color: "var(--color-text-subtle)" }}>💧{d.precipitation_probability_max[k] ?? 0}%</Typography>
                  </Box>
                );
              })}
            </Box>
          )}
          <Stack spacing={0.75} sx={{ mt: 1.5 }}>
            {warnings.length === 0
              ? <Typography sx={{ fontSize: 15, color: "var(--color-text-subtle)" }}>✅ Chưa có cảnh báo mưa bão, triều cường.</Typography>
              : warnings.slice(0, compact ? 2 : 8).map((w) => (
                <Alert key={w.key} severity={ALERT_SEVERITY[w.severity] || "warning"} sx={{ py: 0, fontSize: 15 }}>
                  {w.text} <Box component="span" sx={{ opacity: 0.75, fontSize: 13 }}>({w.source}{w.sample ? ", mẫu" : ""})</Box>
                </Alert>
              ))}
          </Stack>
          {!compact && (
            <Typography sx={{ fontSize: 14, color: "var(--color-text-subtle)", mt: 1.5 }}>
              🌊 Mực nước sông Hậu: chưa có nguồn đo công khai dạng dữ liệu; xem bản tin thủy văn tại{" "}
              <Link href="https://nchmf.gov.vn" target="_blank" rel="noopener">nchmf.gov.vn</Link>. Nguồn dự báo:{" "}
              <Link href="https://open-meteo.com" target="_blank" rel="noopener">Open-Meteo</Link>, cập nhật mỗi 30 phút.
            </Typography>
          )}
        </>
      )}
    </TodayCard>
  );
}

// ── Giá nông sản ────────────────────────────────────────────────────────────

function Sparkline({ series, width = 84, height = 28, label }) {
  const pts = sparklinePoints(series, width, height);
  if (!pts) return null;
  const up = series.length > 1 && series[series.length - 1].price >= series[0].price;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} style={{ flex: "none" }}>
      <polyline points={pts} fill="none" stroke={up ? "var(--color-primary)" : "#c0392b"} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

function PriceHistory({ series, unit }) {
  if (series.length < 2) return <Empty>Chưa đủ dữ liệu để vẽ lịch sử 30 ngày.</Empty>;
  const vals = series.map((p) => p.price);
  const min = Math.min(...vals), max = Math.max(...vals);
  const avg = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  return (
    <Box sx={{ pt: 1 }}>
      <Box sx={{ width: "100%", overflow: "hidden" }}>
        <Sparkline series={series} width={320} height={90} label={`Giá 30 ngày, thấp nhất ${formatVnd(min)}, cao nhất ${formatVnd(max)}`} />
      </Box>
      <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1.5, fontSize: 14 }}>
        <span>Thấp: <b>{formatVnd(min)}</b></span><span>Cao: <b>{formatVnd(max)}</b></span><span>TB: <b>{formatVnd(avg)}</b> {unit}</span>
        <span style={{ color: "var(--color-text-subtle)" }}>{formatDayMonth(series[0].date)} → {formatDayMonth(series[series.length - 1].date)}</span>
      </Stack>
    </Box>
  );
}

export function PriceWidget({ prices, error, loading, onRetry, limit, moreLink }) {
  const [open, setOpen] = useState(null);
  const latest = useMemo(() => latestPrices(prices), [prices]);
  const shown = limit ? latest.slice(0, limit) : latest;
  const anySample = shown.some((r) => r.is_sample);
  return (
    <TodayCard title="Giá nông sản" icon="🌾" action={anySample && <SampleChip />}>
      {loading && !prices ? <Loading /> : error ? <ErrorBox message={error} onRetry={onRetry} /> : shown.length === 0 ? (
        <Empty>Chưa có giá hôm nay. Admin sẽ cập nhật sớm.</Empty>
      ) : (
        <Stack divider={<Box sx={{ borderTop: "1px solid var(--color-border)" }} />}>
          {shown.map((r) => {
            const key = `${r.commodity}|${r.market}`;
            const series = priceSeries(prices, r.commodity, r.market);
            const isOpen = open === key;
            return (
              <Box key={key}>
                <ButtonBase onClick={() => setOpen(isOpen ? null : key)} aria-expanded={isOpen}
                  sx={{ width: "100%", minHeight: 52, py: 0.75, gap: 1, justifyContent: "flex-start", textAlign: "left", borderRadius: 1 }}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 700, fontSize: 16, overflowWrap: "anywhere" }}>{r.name}</Typography>
                    <Typography sx={{ fontSize: 13, color: "var(--color-text-subtle)" }}>{r.market} · {formatDayMonth(r.price_date)}</Typography>
                  </Box>
                  <Box sx={{ display: limit ? "none" : { xs: "none", sm: "block" } }}><Sparkline series={series} label={`Xu hướng giá ${r.name}`} /></Box>
                  <Box sx={{ textAlign: "right", flex: "none" }}>
                    <Typography sx={{ fontWeight: 800, fontSize: 17 }}>
                      {formatVnd(r.price)}{r.price_max && Number(r.price_max) !== Number(r.price) ? `–${formatVnd(r.price_max)}` : ""}
                    </Typography>
                    <Typography sx={{ fontSize: 13, color: r.change > 0 ? "var(--color-primary)" : r.change < 0 ? "#c0392b" : "var(--color-text-subtle)" }}>
                      {r.change == null ? r.unit : r.change === 0 ? `= ${r.unit}` : `${r.change > 0 ? "▲" : "▼"} ${formatVnd(Math.abs(r.change))} ${r.unit}`}
                    </Typography>
                  </Box>
                </ButtonBase>
                <Collapse in={isOpen} unmountOnExit>
                  <PriceHistory series={series} unit={r.unit} />
                  {r.source && <Typography sx={{ fontSize: 13, color: "var(--color-text-subtle)", pb: 1 }}>Nguồn: {r.source}</Typography>}
                </Collapse>
              </Box>
            );
          })}
        </Stack>
      )}
      <Typography sx={{ fontSize: 13, color: "var(--color-text-subtle)", mt: 1 }}>
        Giá tham khảo, nên hỏi lại thương lái trước khi bán.{limit ? "" : " Bấm vào mặt hàng để xem lịch sử 30 ngày."}
      </Typography>
      {moreLink}
    </TodayCard>
  );
}

// ── Thông báo chính quyền ───────────────────────────────────────────────────

export function NoticeWidget({ notices, error, loading, onRetry, limit, moreLink }) {
  const list = useMemo(() => sortNotices(notices), [notices]);
  const shown = limit ? list.slice(0, limit) : list;
  return (
    <TodayCard title="Thông báo của xã" icon="📣">
      {loading && !notices ? <Loading /> : error ? <ErrorBox message={error} onRetry={onRetry} /> : shown.length === 0 ? (
        <Empty>Hiện không có thông báo nào còn hiệu lực.</Empty>
      ) : (
        <Stack spacing={1.25}>
          {shown.map((n) => {
            const cat = NOTICE_CATEGORY[n.category] ?? NOTICE_CATEGORY.other;
            return (
              <Box key={n.id} component="article" sx={{ p: 1.25, borderRadius: 2, bgcolor: n.pinned ? "rgba(var(--color-primary-rgb), 0.08)" : "var(--color-background-alt)", borderLeft: n.pinned ? "4px solid var(--color-primary)" : "4px solid transparent" }}>
                <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.5, mb: 0.5 }}>
                  {n.pinned && <Chip size="small" label="📌 Ghim" color="primary" sx={{ height: 22 }} />}
                  <Chip size="small" label={`${cat.emoji} ${cat.label}`} sx={{ height: 22 }} />
                  {n.is_sample && <SampleChip />}
                </Stack>
                <Typography component="h4" sx={{ fontWeight: 700, fontSize: 16 }}>{n.title}</Typography>
                <Typography sx={{ fontSize: 16, whiteSpace: "pre-wrap", ...(limit ? { display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" } : {}) }}>{n.body}</Typography>
                <Typography sx={{ fontSize: 13, color: "var(--color-text-subtle)", mt: 0.5 }}>
                  {[n.area, n.issuer, n.valid_to ? `Hiệu lực đến ${fmtDateTime(n.valid_to)}` : null].filter(Boolean).join(" · ")}
                </Typography>
              </Box>
            );
          })}
        </Stack>
      )}
      {moreLink}
    </TodayCard>
  );
}

// ── Sự kiện ─────────────────────────────────────────────────────────────────

export function EventWidget({ events, error, loading, onRetry, limit, moreLink }) {
  const list = useMemo(() => upcomingEvents(events), [events]);
  const shown = limit ? list.slice(0, limit) : list;
  return (
    <TodayCard title="Sự kiện sắp tới" icon="📅">
      {loading && !events ? <Loading rows={2} /> : error ? <ErrorBox message={error} onRetry={onRetry} /> : shown.length === 0 ? (
        <Empty>Chưa có sự kiện nào sắp diễn ra.</Empty>
      ) : (
        <Stack spacing={1.25}>
          {shown.map((e) => {
            const cat = EVENT_CATEGORY[e.category] ?? EVENT_CATEGORY.other;
            return (
              <Box key={e.id} component="article" sx={{ p: 1.25, borderRadius: 2, bgcolor: "var(--color-background-alt)" }}>
                <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.5, mb: 0.5 }}>
                  <Chip size="small" label={`${cat.emoji} ${cat.label}`} sx={{ height: 22 }} />
                  {e.is_sample && <SampleChip />}
                </Stack>
                <Typography component="h4" sx={{ fontWeight: 700, fontSize: 16 }}>{e.title}</Typography>
                <Typography sx={{ fontSize: 15 }}>🕒 {formatEventTime(e)}{e.location ? ` · 📍 ${e.location}` : ""}</Typography>
                {!limit && e.description && <Typography sx={{ fontSize: 16, mt: 0.5, whiteSpace: "pre-wrap" }}>{e.description}</Typography>}
                <Button size="small" startIcon={<EventIcon />} href={googleCalendarUrl(e)} target="_blank" rel="noopener" sx={{ mt: 0.5, minHeight: 44, px: 1 }}>
                  Thêm vào Google Calendar
                </Button>
              </Box>
            );
          })}
        </Stack>
      )}
      {moreLink}
    </TodayCard>
  );
}

export const RefreshButton = ({ onClick }) => (
  <Button size="small" startIcon={<RefreshIcon />} onClick={onClick} sx={{ minHeight: 44 }}>Làm mới</Button>
);
