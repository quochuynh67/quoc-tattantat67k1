// Tính toán và xuất Excel cho sổ mùa vụ (thuần JS, test được bằng `node --test`).
import { CROPS } from "./cropCalendar.js";

export const KIND_LABEL = { cost: "Chi phí", income: "Thu nhập", log: "Nhật ký" };

export const COST_CATEGORIES = ["Giống", "Phân bón", "Thuốc BVTV", "Thức ăn", "Nhân công", "Máy móc / dịch vụ", "Thuê đất", "Nước / điện / xăng dầu", "Khác"];
export const INCOME_CATEGORIES = ["Bán sản phẩm", "Hỗ trợ / trợ giá", "Khác"];
export const LOG_CATEGORIES = ["Bón phân", "Phun thuốc", "Tưới / thay nước", "Thăm đồng", "Sâu bệnh", "Thời tiết", "Thu hoạch", "Khác"];

export function summarize(entries) {
  let cost = 0, income = 0;
  const byCategory = {};
  for (const e of entries || []) {
    const amount = Number(e.amount) || 0;
    if (e.kind === "cost") {
      cost += amount;
      const k = e.category || "Khác";
      byCategory[k] = (byCategory[k] || 0) + amount;
    } else if (e.kind === "income") income += amount;
  }
  return { cost, income, profit: income - cost, byCategory };
}

export const formatVnd = (n) => `${Math.round(Number(n) || 0).toLocaleString("vi-VN")} đ`;

/** "1.500.000", "1,5tr", "200k" → số đồng; trả null nếu không đọc được. */
export function parseAmount(input) {
  const s = String(input ?? "").trim().toLowerCase().replace(/\s|đ|vnd/g, "");
  if (!s) return null;
  const m = s.match(/^([\d.,]+)(k|ng|nghìn|ngàn|tr|triệu|trieu|m)?$/);
  if (!m) return null;
  const mult = { k: 1e3, ng: 1e3, "nghìn": 1e3, "ngàn": 1e3, tr: 1e6, "triệu": 1e6, trieu: 1e6, m: 1e6 }[m[2]] || 1;
  let num = m[1];
  if (mult === 1) num = num.replace(/[.,]/g, ""); // 1.500.000 hay 1,500,000 = phân cách nghìn
  else if ((num.match(/[.,]/g) || []).length === 1) num = num.replace(",", "."); // 1,5tr = 1.5tr = 1,5 triệu
  else num = num.replace(/[.,]/g, "");
  const v = Number(num) * mult;
  return Number.isFinite(v) && v >= 0 ? Math.round(v) : null;
}

const csvCell = (v) => {
  if (v === null || v === undefined) return "";
  let s = String(v);
  // Chặn công thức Excel (CSV injection) do người dùng nhập
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV UTF-8 có BOM: Excel mở thẳng, đúng dấu tiếng Việt. */
export function entriesToCsv(seasons, entries) {
  const byId = Object.fromEntries((seasons || []).map((s) => [s.id, s]));
  const rows = [["Vụ", "Cây/con", "Ngày", "Loại", "Hạng mục", "Nội dung", "Số lượng", "Đơn vị", "Chi phí (đ)", "Thu nhập (đ)"]];
  const sorted = [...(entries || [])].sort((a, b) =>
    String(a.season_id).localeCompare(String(b.season_id)) || String(a.entry_date).localeCompare(String(b.entry_date)));
  for (const e of sorted) {
    const s = byId[e.season_id];
    rows.push([
      s?.name ?? "", CROPS[s?.crop_key]?.name ?? s?.crop_key ?? "", e.entry_date, KIND_LABEL[e.kind] ?? e.kind,
      e.category ?? "", e.description, e.quantity ?? "", e.unit ?? "",
      e.kind === "cost" ? Number(e.amount) || 0 : "", e.kind === "income" ? Number(e.amount) || 0 : "",
    ]);
  }
  rows.push([]);
  for (const s of seasons || []) {
    const t = summarize((entries || []).filter((e) => e.season_id === s.id));
    rows.push([s.name, CROPS[s.crop_key]?.name ?? s.crop_key, "", "Tổng kết", "", `Lãi/lỗ: ${t.profit}`, "", "", t.cost, t.income]);
  }
  return "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
}

export function downloadText(filename, text, mime) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
