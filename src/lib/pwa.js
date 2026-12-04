// Đăng ký service worker (#22) và tiện ích cho banner "Thêm vào màn hình chính". Không phụ thuộc React.

/** Trình duyệt trong Zalo / Facebook: không cài được PWA, phải mở bằng trình duyệt thật. */
export function inAppBrowser(ua = typeof navigator !== "undefined" ? navigator.userAgent : "") {
  if (/Zalo/i.test(ua)) return "zalo";
  if (/FBAN|FBAV|FB_IAB|Instagram/i.test(ua)) return "facebook";
  return null;
}

export function isIos(ua = typeof navigator !== "undefined" ? navigator.userAgent : "", maxTouchPoints = typeof navigator !== "undefined" ? navigator.maxTouchPoints : 0) {
  return /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1);
}

export function isStandalone() {
  if (typeof window === "undefined") return false;
  return window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

// Sự kiện beforeinstallprompt có thể tới trước khi React dựng xong: giữ lại ở đây
let deferredPrompt = null;
const listeners = new Set();
export function onInstallAvailable(fn) {
  listeners.add(fn);
  if (deferredPrompt) fn(true);
  return () => listeners.delete(fn);
}
export async function promptInstall() {
  if (!deferredPrompt) return "unavailable";
  const p = deferredPrompt;
  deferredPrompt = null;
  listeners.forEach((fn) => fn(false));
  p.prompt();
  const { outcome } = await p.userChoice;
  return outcome; // "accepted" | "dismissed"
}

export function registerServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    listeners.forEach((fn) => fn(true));
  });
  window.addEventListener("appinstalled", () => { deferredPrompt = null; listeners.forEach((fn) => fn(false)); });

  if (!import.meta.env.PROD) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").then(async () => {
      const reg = await navigator.serviceWorker.ready;
      // Các file JS/CSS/phông đã tải trước khi SW hoạt động: nhờ SW lưu lại để lần sau mở offline
      const urls = performance.getEntriesByType("resource").map((e) => e.name)
        .filter((u) => u.startsWith(location.origin) && /\/(assets|fonts|icons)\//.test(u));
      reg.active?.postMessage({ type: "CACHE_URLS", urls });
      warmOfflineData();
    }).catch((err) => console.warn("SW register failed", err));
  });
}

// Khi rảnh và không bật tiết kiệm dữ liệu: tải sẵn trang Danh bạ + dữ liệu danh bạ để xem được khi mất mạng
function warmOfflineData() {
  if (navigator.connection?.saveData) return;
  const idle = window.requestIdleCallback || ((cb) => setTimeout(cb, 3000));
  idle(async () => {
    try {
      await import("../pages/DanhBa");
      const { loadPublicDirectory } = await import("../features/danhBa/directoryApi");
      await loadPublicDirectory();
    } catch { /* mất mạng: thử lại lần mở sau */ }
  });
}
