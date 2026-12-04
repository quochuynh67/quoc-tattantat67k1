/* Service worker – Tất tần tật Phú Tân (#22).
 *
 * NGUYÊN TẮC RIÊNG TƯ (không đổi khi chưa xem lại):
 *  - Chỉ lưu: khung trang (index.html), file tĩnh có hash (/assets, /fonts, /icons) và câu trả lời GET
 *    của một số bảng CÔNG KHAI trên Supabase, khi gọi bằng anon key (Authorization == apikey).
 *  - KHÔNG BAO GIỜ lưu: yêu cầu có phiên đăng nhập (admin, trader, người dùng), /auth, /storage
 *    (ảnh, gồm ảnh riêng / signed URL), /functions, RPC, trang /admin* và /trading*, mọi yêu cầu không phải GET.
 *  - Ảnh không được lưu: tránh giữ ảnh riêng tư trên máy dùng chung và tốn bộ nhớ.
 */
// Máy chủ trả "Vary: Origin": script module gửi kèm Origin nên phải tra cache với ignoreVary
const VERSION = "v1";
const SHELL = `phutan-shell-${VERSION}`;
const STATIC = `phutan-static-${VERSION}`;
const DATA = `phutan-data-${VERSION}`;
const KEEP = [SHELL, STATIC, DATA];

// Bảng công khai được phép lưu để xem offline (danh bạ, thông báo xã, giá, sự kiện, bài viết, mục, cờ hiển thị)
const PUBLIC_TABLES = new Set([
  "directory", "gov_notices", "commodity_prices", "local_events",
  "content_items", "content_sections", "site_settings",
]);
const MAX_DATA_ENTRIES = 80;
const MAX_STATIC_ENTRIES = 250; // file cũ của các bản trước bị đẩy ra dần

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL)
      .then((c) => c.addAll(["/", "/manifest.webmanifest", "/icons/icon-192.png"]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("phutan-") && !KEEP.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const isPrivatePath = (p) => p.startsWith("/admin") || p.startsWith("/trading");
const isStatic = (url) => url.origin === self.location.origin && /^\/(assets|fonts|icons)\//.test(url.pathname);

function isPublicAnonRead(request, url) {
  if (!/\.supabase\.co$/.test(url.hostname)) return false;
  const m = url.pathname.match(/^\/rest\/v1\/([a-z_]+)$/);
  if (!m || !PUBLIC_TABLES.has(m[1])) return false;
  const apikey = request.headers.get("apikey");
  const auth = request.headers.get("authorization") || "";
  // Có phiên đăng nhập thì Authorization là JWT người dùng, khác apikey → không lưu
  return !!apikey && auth === `Bearer ${apikey}`;
}

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i += 1) await cache.delete(keys[i]);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  // Trang: mạng trước; mất mạng thì dùng khung đã lưu (SPA tự dựng trang). Khu admin/trading: chỉ mạng.
  if (request.mode === "navigate" && url.origin === self.location.origin) {
    if (isPrivatePath(url.pathname)) return;
    event.respondWith((async () => {
      try {
        const res = await fetch(request);
        // Chỉ lưu khung trang chủ: các trang khác là HTML dựng sẵn meta riêng (#21), offline dùng khung "/"
        if (res.ok && url.pathname === "/" && (res.headers.get("content-type") || "").includes("text/html")) {
          const copy = res.clone();
          caches.open(SHELL).then((c) => c.put("/", copy));
        }
        return res;
      } catch {
        return (await caches.match("/", { cacheName: SHELL, ignoreVary: true })) || Response.error();
      }
    })());
    return;
  }

  // File tĩnh có hash: lấy trong máy trước
  if (isStatic(url)) {
    event.respondWith((async () => {
      const hit = await caches.match(request, { cacheName: STATIC, ignoreVary: true });
      if (hit) return hit;
      const res = await fetch(request);
      if (res.ok) { const copy = res.clone(); caches.open(STATIC).then((c) => c.put(request, copy)).then(() => trim(STATIC, MAX_STATIC_ENTRIES)); }
      return res;
    })());
    return;
  }

  // Dữ liệu công khai đọc bằng anon: mạng trước, mất mạng thì bản gần nhất
  if (isPublicAnonRead(request, url)) {
    event.respondWith((async () => {
      try {
        const res = await fetch(request);
        if (res.ok) {
          const copy = res.clone();
          caches.open(DATA).then((c) => c.put(request.url, copy)).then(() => trim(DATA, MAX_DATA_ENTRIES));
        }
        return res;
      } catch (err) {
        const hit = await caches.match(request.url, { cacheName: DATA, ignoreVary: true });
        if (hit) return hit;
        throw err;
      }
    })());
  }
  // Còn lại (ảnh, storage, auth, functions, bên thứ ba): để trình duyệt tự xử lý, không lưu
});

// Trang gửi danh sách file tĩnh đã tải trước khi SW kịp điều khiển → lưu để lần sau mở offline
self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type !== "CACHE_URLS" || !Array.isArray(data.urls)) return;
  const urls = data.urls.map((u) => new URL(u, self.location.origin)).filter(isStatic).map((u) => u.href);
  event.waitUntil(caches.open(STATIC).then(async (c) => {
    for (const u of urls) {
      if (!(await c.match(u, { ignoreVary: true }))) { try { await c.add(u); } catch { /* bỏ qua file lỗi */ } }
    }
  }));
});

// ── Web Push (chỉ khi người dùng đã tự bật thông báo) ───────────────────────
self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data && event.data.text() }; }
  const title = data.title || "Thông báo khẩn – Phú Tân";
  event.waitUntil(self.registration.showNotification(title, {
    body: data.body || "",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    tag: data.tag || "phutan-alert",
    renotify: true,
    data: { url: typeof data.url === "string" && data.url.startsWith("/") ? data.url : "/phu-tan-hom-nay" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const same = all.find((c) => c.url === target);
    if (same) return same.focus();
    return self.clients.openWindow(target);
  })());
});
