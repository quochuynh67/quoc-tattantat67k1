// Chạy: node --test src/features/muaVu/
import test from "node:test";
import assert from "node:assert/strict";
import { CROPS, seasonTasks, upcomingTasks, addDays, daysBetween, todayIso, tasksToIcs } from "./cropCalendar.js";
import { summarize, parseAmount, entriesToCsv } from "./ledger.js";

const lua = { id: "s1", name: "Lúa ĐX", crop_key: "lua", start_date: "2026-12-01", done_tasks: ["ngam-u"] };

test("ngày: cộng/trừ qua tháng, năm", () => {
  assert.equal(addDays("2026-12-25", 10), "2027-01-04");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(daysBetween("2026-12-01", "2027-03-06"), 95);
  assert.equal(todayIso(new Date("2026-12-02T18:30:00Z")), "2026-12-03"); // 1g30 sáng giờ VN
});

test("lịch vụ lúa: hạn và trạng thái", () => {
  const tasks = seasonTasks(lua, "2026-12-05");
  const by = Object.fromEntries(tasks.map((t) => [t.key, t]));
  assert.equal(tasks.length, CROPS.lua.tasks.length);
  assert.equal(by["lam-dat"].due, "2026-11-16");
  assert.equal(by["lam-dat"].status, "overdue");
  assert.equal(by["ngam-u"].status, "done");
  assert.equal(by["co-dai"].status, "overdue");
  assert.equal(by["bon-1"].due, "2026-12-10");
  assert.equal(by["bon-1"].status, "soon");
  assert.equal(by["thu-hoach"].status, "later");
  assert.equal(seasonTasks({ ...lua, crop_key: "khong-co" }).length, 0);
});

test("việc sắp tới: bỏ vụ đã kết thúc, việc đã xong, sắp theo hạn", () => {
  const ended = { ...lua, id: "s2", end_date: "2026-12-01" };
  const up = upcomingTasks([lua, ended], "2026-12-05", 7);
  assert.ok(up.every((t) => t.seasonId === "s1" && t.status !== "done"));
  assert.deepEqual(up.map((t) => t.key), ["lam-dat", "sa", "co-dai", "bon-1"]);
});

test("ics: có sự kiện, nhắc việc và thoát ký tự", () => {
  const ics = tasksToIcs([{ key: "a", seasonId: "s1", seasonName: "Vụ 1", due: "2026-12-10", title: "Bón, phân; lần 1", detail: "x" }]);
  assert.match(ics, /DTSTART:20261210T070000/);
  assert.ok(ics.includes("SUMMARY:[Vụ 1] Bón\\, phân\\; lần 1"));
  assert.match(ics, /BEGIN:VALARM/);
});

test("tổng kết chi/thu", () => {
  const s = summarize([
    { kind: "cost", amount: 1000, category: "Giống" }, { kind: "cost", amount: "500", category: "Giống" },
    { kind: "income", amount: 5000 }, { kind: "log", amount: null },
  ]);
  assert.deepEqual(s, { cost: 1500, income: 5000, profit: 3500, byCategory: { "Giống": 1500 } });
});

test("đọc số tiền kiểu người dùng gõ", () => {
  assert.equal(parseAmount("1.500.000"), 1_500_000);
  assert.equal(parseAmount("1,500,000 đ"), 1_500_000);
  assert.equal(parseAmount("1,5tr"), 1_500_000);
  assert.equal(parseAmount("1.5 triệu"), 1_500_000);
  assert.equal(parseAmount("200k"), 200_000);
  assert.equal(parseAmount(""), null);
  assert.equal(parseAmount("abc"), null);
  assert.equal(parseAmount("-5"), null);
});

test("csv: BOM, chặn công thức, thoát dấu phẩy", () => {
  const csv = entriesToCsv([lua], [
    { season_id: "s1", kind: "cost", entry_date: "2026-12-02", category: "Giống", description: "=HYPERLINK(\"x\")", amount: 1000 },
    { season_id: "s1", kind: "income", entry_date: "2026-12-03", description: "Bán lúa, 2 tấn", amount: 9000 },
  ]);
  assert.ok(csv.startsWith("﻿"));
  assert.ok(csv.includes(`"'=HYPERLINK(""x"")"`));
  assert.ok(csv.includes(`"Bán lúa, 2 tấn"`));
  assert.ok(csv.includes("Lãi/lỗ: 8000"));
});
