// Chạy: node --test src/features/today/today.test.js
import test from "node:test";
import assert from "node:assert/strict";
import {
  describeWeather, weatherWarnings, isFresh, latestPrices, priceSeries, sparklinePoints,
  sortNotices, upcomingEvents, googleCalendarUrl, todayVn, addDaysIso, formatEventTime,
} from "./todayLogic.js";

test("mã thời tiết WMO", () => {
  assert.equal(describeWeather(0).label, "Trời quang");
  assert.equal(describeWeather(95).label, "Dông");
  assert.equal(describeWeather(1234).label, "Không rõ");
});

test("cảnh báo mưa / dông / gió từ dự báo", () => {
  const daily = {
    time: ["2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"],
    precipitation_sum: [120, 60, 2, 200],
    precipitation_probability_max: [100, 90, 85, 100],
    wind_gusts_10m_max: [20, 70, 45, 10],
    weather_code: [65, 63, 95, 65],
  };
  const w = weatherWarnings(daily);
  const keys = w.map((x) => x.key);
  assert.deepEqual(keys, ["rain-0", "gust-1", "rain-1", "storm-2"]); // ngày thứ 4 bị cắt (maxDays=3)
  assert.equal(w[0].severity, "danger");
  assert.match(w[0].text, /^Hôm nay: mưa rất to ~120 mm/);
  assert.equal(w[2].severity, "warning");
  assert.equal(w[3].severity, "danger"); // dông + gió giật ≥ 39
  assert.match(w[3].text, /^05\/12/);
  assert.deepEqual(weatherWarnings({ time: ["2026-12-03"], precipitation_probability_max: [85], precipitation_sum: [3], wind_gusts_10m_max: [10], weather_code: [61] }).map((x) => x.severity), ["info"]);
  assert.deepEqual(weatherWarnings(null), []);
});

test("cache 30 phút", () => {
  const now = 1_000_000_000;
  assert.ok(isFresh(now - 29 * 60_000, now));
  assert.ok(!isFresh(now - 31 * 60_000, now));
  assert.ok(!isFresh(undefined, now));
  assert.ok(!isFresh(now + 60_000, now)); // đồng hồ máy bị chỉnh lùi
});

const rows = [
  { commodity: "ca-tra", name: "Cá tra", market: "Phú Tân", price: 27000, price_date: "2026-12-01" },
  { commodity: "ca-tra", name: "Cá tra", market: "Phú Tân", price: 27500, price_date: "2026-12-03" },
  { commodity: "ca-tra", name: "Cá tra", market: "Phú Tân", price: 26000, price_date: "2026-10-01" },
  { commodity: "lua", name: "Lúa IR", market: "Phú Tân", price: 6500, price_date: "2026-12-03" },
];

test("bảng giá mới nhất + chênh lệch", () => {
  const latest = latestPrices(rows);
  assert.deepEqual(latest.map((r) => r.commodity), ["ca-tra", "lua"]);
  assert.equal(latest[0].price, 27500);
  assert.equal(latest[0].change, 500);
  assert.equal(latest[0].prevDate, "2026-12-01");
  assert.equal(latest[1].change, null);
  assert.deepEqual(latestPrices(null), []);
});

test("chuỗi giá 30 ngày và sparkline", () => {
  const s = priceSeries(rows, "ca-tra", "Phú Tân", 30, "2026-12-03");
  assert.deepEqual(s, [{ date: "2026-12-01", price: 27000 }, { date: "2026-12-03", price: 27500 }]);
  const pts = sparklinePoints(s, 100, 28, 2).split(" ");
  assert.deepEqual(pts, ["2.0,26.0", "98.0,2.0"]);
  assert.equal(sparklinePoints([]), "");
  assert.equal(sparklinePoints([{ price: 5 }]), "2.0,26.0");
});

test("thông báo: ghim lên đầu, bỏ bản hết hạn / chưa tới / nháp", () => {
  const now = new Date("2026-12-03T05:00:00Z");
  const list = [
    { id: "a", pinned: false, published: true, valid_from: "2026-12-02T00:00:00Z", valid_to: null },
    { id: "b", pinned: true, published: true, valid_from: "2026-11-30T00:00:00Z", valid_to: "2026-12-05T00:00:00Z" },
    { id: "c", pinned: false, published: true, valid_from: "2026-12-03T01:00:00Z" },
    { id: "old", pinned: true, published: true, valid_from: "2026-11-01T00:00:00Z", valid_to: "2026-12-01T00:00:00Z" },
    { id: "future", published: true, valid_from: "2026-12-10T00:00:00Z" },
    { id: "draft", published: false, valid_from: "2026-12-01T00:00:00Z" },
  ];
  assert.deepEqual(sortNotices(list, now).map((n) => n.id), ["b", "c", "a"]);
});

test("sự kiện sắp tới", () => {
  const now = new Date("2026-12-03T05:00:00Z"); // 12g trưa VN
  const list = [
    { id: "later", starts_at: "2026-12-20T00:00:00Z" },
    { id: "past", starts_at: "2026-12-01T00:00:00Z", ends_at: "2026-12-01T05:00:00Z" },
    { id: "running", starts_at: "2026-12-03T01:00:00Z", ends_at: "2026-12-03T10:00:00Z" },
    { id: "allday-today", all_day: true, starts_at: "2026-12-02T17:00:00Z" },
  ];
  assert.deepEqual(upcomingEvents(list, now).map((e) => e.id), ["allday-today", "running", "later"]);
});

test("liên kết Google Calendar", () => {
  const url = new URL(googleCalendarUrl({ title: "Chợ phiên", starts_at: "2026-12-06T06:00:00+07:00", location: "Chợ xã", description: "Mang nông sản" }));
  assert.equal(url.hostname, "calendar.google.com");
  assert.equal(url.searchParams.get("action"), "TEMPLATE");
  assert.equal(url.searchParams.get("text"), "Chợ phiên");
  assert.equal(url.searchParams.get("dates"), "20261205T230000Z/20261206T010000Z"); // mặc định 2 giờ
  assert.equal(url.searchParams.get("location"), "Chợ xã");
  const allDay = new URL(googleCalendarUrl({ title: "Lễ hội", all_day: true, starts_at: "2026-12-09T17:00:00Z", ends_at: "2026-12-11T17:00:00Z" }));
  assert.equal(allDay.searchParams.get("dates"), "20261210/20261213");
});

test("ngày giờ Việt Nam", () => {
  assert.equal(todayVn(new Date("2026-12-02T18:30:00Z")), "2026-12-03");
  assert.equal(addDaysIso("2026-12-03", -29), "2026-11-04");
  assert.match(formatEventTime({ starts_at: "2026-12-06T06:00:00+07:00", ends_at: "2026-12-06T11:00:00+07:00" }), /06\/12 · 06:00–11:00$/);
  assert.match(formatEventTime({ all_day: true, starts_at: "2026-12-09T17:00:00Z" }), /10\/12 · cả ngày$/);
});
