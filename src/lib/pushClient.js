// Web Push phía trình duyệt (#22). Chỉ chạy khi NGƯỜI DÙNG bấm bật; không tự xin quyền khi mở trang.
// Cần biến VITE_VAPID_PUBLIC_KEY (khóa công khai, không phải secret). Thiếu biến → tính năng ẩn hẳn.

export const VAPID_PUBLIC_KEY = (import.meta.env.VITE_VAPID_PUBLIC_KEY || "").trim();

export function pushSupported() {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}
export const pushAvailable = () => !!VAPID_PUBLIC_KEY && pushSupported();

function urlBase64ToUint8Array(base64) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

async function callFunction(body) {
  const { supabase } = await import("./supabaseClient");
  const { data, error } = await supabase.functions.invoke("web-push", { body });
  if (error) throw error;
  return data;
}

/** "on" | "off" | "denied" | "unsupported" */
export async function pushState() {
  if (!pushAvailable()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub ? "on" : "off";
}

export async function enablePush() {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "denied" : "off";
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription())
    || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) }));
  const json = sub.toJSON();
  await callFunction({ action: "subscribe", subscription: { endpoint: json.endpoint, keys: json.keys } });
  return "on";
}

export async function disablePush() {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    const endpoint = sub.endpoint;
    await sub.unsubscribe();
    try { await callFunction({ action: "unsubscribe", endpoint }); } catch { /* đã hủy ở máy; server tự dọn khi gửi bị 410 */ }
  }
  return "off";
}

/** Admin: gửi thông báo khẩn tới mọi máy đã bật. Server kiểm quyền admin. */
export const sendBroadcast = (message) => callFunction({ action: "send", message });
