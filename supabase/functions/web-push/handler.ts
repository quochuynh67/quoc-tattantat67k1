// Logic của Edge Function web-push (#22), tách khỏi Deno để test bằng `node --test`.
//  - subscribe / unsubscribe: công khai (người dân tự bật/tắt), chỉ nhận endpoint của dịch vụ push thật.
//  - send: CHỈ admin (kiểm bằng RPC is_admin() với JWT của người gọi). Không có lịch gửi tự động.

export interface PushConfig {
  supabaseUrl: string;
  anonKey: string;
  serviceRoleKey: string;
  vapidConfigured: boolean;
  allowedOrigins: string[];
}
export type SendFn = (sub: { endpoint: string; keys: { p256dh: string; auth: string } }, payload: string) => Promise<number>;

export const MAX_BODY_BYTES = 8_192;
// Chỉ các dịch vụ push của trình duyệt (chống SSRF: không cho server gửi tới địa chỉ tùy ý)
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/, /\.push\.apple\.com$/, /^updates\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];

export function validSubscription(s: any): s is { endpoint: string; keys: { p256dh: string; auth: string } } {
  if (!s || typeof s.endpoint !== "string" || s.endpoint.length > 1000) return false;
  let u: URL;
  try { u = new URL(s.endpoint); } catch { return false; }
  if (u.protocol !== "https:" || !PUSH_HOSTS.some((re) => re.test(u.hostname))) return false;
  const k = s.keys;
  return !!k && typeof k.p256dh === "string" && typeof k.auth === "string"
    && /^[A-Za-z0-9_-]{20,200}$/.test(k.p256dh) && /^[A-Za-z0-9_-]{8,100}$/.test(k.auth);
}

export function cleanMessage(m: any): { title: string; body: string; url: string } | null {
  const title = typeof m?.title === "string" ? m.title.trim().slice(0, 80) : "";
  const body = typeof m?.body === "string" ? m.body.trim().slice(0, 240) : "";
  const url = typeof m?.url === "string" && /^\/[^/]/.test(m.url) ? m.url.slice(0, 200) : "/phu-tan-hom-nay";
  return title && body ? { title, body, url } : null;
}

export async function handle(req: Request, cfg: PushConfig, sendFn: SendFn, fetchFn: typeof fetch = fetch): Promise<Response> {
  const origin = req.headers.get("origin");
  const originOk = !origin || cfg.allowedOrigins.includes(origin);
  const headers: Record<string, string> = {
    "access-control-allow-headers": "authorization, apikey, content-type, x-client-info",
    "access-control-allow-methods": "POST, OPTIONS",
    "content-type": "application/json; charset=utf-8",
    "vary": "Origin",
    ...(origin && originOk ? { "access-control-allow-origin": origin } : {}),
  };
  const reply = (status: number, data: Record<string, unknown>) => new Response(JSON.stringify(data), { status, headers });

  if (!originOk) return reply(403, { code: "ORIGIN_NOT_ALLOWED" });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return reply(405, { code: "METHOD_NOT_ALLOWED" });
  if (!cfg.vapidConfigured) return reply(503, { code: "PUSH_NOT_CONFIGURED" });

  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return reply(413, { code: "TOO_LARGE" });
  let body: any;
  try { body = JSON.parse(raw); } catch { return reply(400, { code: "INVALID" }); }

  const svc = { apikey: cfg.serviceRoleKey, authorization: `Bearer ${cfg.serviceRoleKey}`, "content-type": "application/json" };
  const rest = `${cfg.supabaseUrl}/rest/v1`;

  if (body?.action === "subscribe") {
    if (!validSubscription(body.subscription)) return reply(400, { code: "INVALID" });
    const { endpoint, keys } = body.subscription;
    const r = await fetchFn(`${rest}/push_subscriptions?on_conflict=endpoint`, {
      method: "POST",
      headers: { ...svc, prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ endpoint, p256dh: keys.p256dh, auth: keys.auth }),
    });
    return r.ok ? reply(201, { code: "SUBSCRIBED" }) : reply(502, { code: "DB_ERROR" });
  }

  if (body?.action === "unsubscribe") {
    if (typeof body.endpoint !== "string" || body.endpoint.length > 1000) return reply(400, { code: "INVALID" });
    const r = await fetchFn(`${rest}/push_subscriptions?endpoint=eq.${encodeURIComponent(body.endpoint)}`, { method: "DELETE", headers: svc });
    return r.ok ? reply(200, { code: "UNSUBSCRIBED" }) : reply(502, { code: "DB_ERROR" });
  }

  if (body?.action === "send") {
    const auth = req.headers.get("authorization") || "";
    if (!auth.startsWith("Bearer ") || auth === `Bearer ${cfg.anonKey}`) return reply(401, { code: "NOT_ADMIN" });
    const check = await fetchFn(`${rest}/rpc/is_admin`, { method: "POST", headers: { apikey: cfg.anonKey, authorization: auth, "content-type": "application/json" }, body: "{}" });
    if (!check.ok || (await check.json()) !== true) return reply(403, { code: "NOT_ADMIN" });
    const msg = cleanMessage(body.message);
    if (!msg) return reply(400, { code: "INVALID" });

    const subsRes = await fetchFn(`${rest}/push_subscriptions?select=endpoint,p256dh,auth&limit=10000`, { headers: svc });
    if (!subsRes.ok) return reply(502, { code: "DB_ERROR" });
    const subs: { endpoint: string; p256dh: string; auth: string }[] = await subsRes.json();
    const payload = JSON.stringify({ ...msg, tag: `alert-${Date.now()}` });
    let sent = 0, failed = 0;
    const gone: string[] = [];
    for (const s of subs) {
      try {
        const status = await sendFn({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload);
        if (status >= 200 && status < 300) sent += 1;
        else if (status === 404 || status === 410) gone.push(s.endpoint);
        else failed += 1;
      } catch { failed += 1; }
    }
    for (const e of gone) {
      await fetchFn(`${rest}/push_subscriptions?endpoint=eq.${encodeURIComponent(e)}`, { method: "DELETE", headers: svc });
    }
    await fetchFn(`${rest}/push_broadcasts`, {
      method: "POST", headers: { ...svc, prefer: "return=minimal" },
      body: JSON.stringify({ ...msg, sent, removed: gone.length, failed }),
    });
    return reply(200, { code: "SENT", total: subs.length, sent, removed: gone.length, failed });
  }

  return reply(400, { code: "INVALID" });
}
