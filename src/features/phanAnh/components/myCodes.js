// Mã phản ánh đã gửi từ máy này (chỉ để tiện tra cứu lại; dữ liệu thật nằm trên server).
const KEY = "pt-report-codes";

export function myCodes() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(list) ? list.filter((c) => typeof c === "string").slice(0, 20) : [];
  } catch {
    return [];
  }
}

export function rememberCode(code) {
  try {
    localStorage.setItem(KEY, JSON.stringify([code, ...myCodes().filter((c) => c !== code)].slice(0, 20)));
  } catch { /* trình duyệt chặn lưu trữ: bỏ qua */ }
}
