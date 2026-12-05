// src/utils/phone.js – pure phone helpers (no supabase-js), shared by forms on the home page (#20).
/** "+84 912-345 678" / "84912345678" → "0912345678" */
export function normalizePhone(phone) {
  const d = String(phone ?? "").replace(/[\s\-\.\(\)]/g, "");
  if (d.startsWith("+84")) return "0" + d.slice(3);
  if (/^84\d{9}$/.test(d)) return "0" + d.slice(2);
  return d;
}
