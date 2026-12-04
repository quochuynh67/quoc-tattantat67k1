// Tùy chọn hiển thị cho người lớn tuổi (#22): chữ lớn, tương phản cao. Lưu trên máy, áp bằng class trên <html>.
const KEY = "phutan_a11y_v1";
export const A11Y_CLASSES = { largeText: "text-lg", highContrast: "contrast-high" };

export function readA11yPrefs() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "{}");
    return { largeText: v.largeText === true, highContrast: v.highContrast === true };
  } catch {
    return { largeText: false, highContrast: false };
  }
}

export function applyA11yPrefs(prefs = readA11yPrefs(), root = document.documentElement) {
  root.classList.toggle(A11Y_CLASSES.largeText, !!prefs.largeText);
  root.classList.toggle(A11Y_CLASSES.highContrast, !!prefs.highContrast);
}

export function saveA11yPrefs(prefs) {
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* chế độ riêng tư: chỉ áp cho phiên này */ }
  applyA11yPrefs(prefs);
}
