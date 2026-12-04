// Edge Function web-push (#22). Cần secret: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:… hoặc https://…).
// Thiếu khóa → mọi yêu cầu trả 503 PUSH_NOT_CONFIGURED (không gửi gì).
import webpush from "npm:web-push@3.6.7";
import { handle } from "./handler.ts";

const env = (k: string) => Deno.env.get(k)?.trim() ?? "";
const publicKey = env("VAPID_PUBLIC_KEY");
const privateKey = env("VAPID_PRIVATE_KEY");
const subject = env("VAPID_SUBJECT");
const vapidConfigured = !!(publicKey && privateKey && subject);
if (vapidConfigured) webpush.setVapidDetails(subject, publicKey, privateKey);

const config = {
  supabaseUrl: env("SUPABASE_URL"),
  anonKey: env("SUPABASE_ANON_KEY"),
  serviceRoleKey: env("SUPABASE_SERVICE_ROLE_KEY"),
  vapidConfigured,
  allowedOrigins: (env("ALLOWED_ORIGINS") ||
    "https://tattantat67k1.web.app,https://tattantat67k1.firebaseapp.com,http://localhost:5173,http://127.0.0.1:5173")
    .split(",").map((s) => s.trim()).filter(Boolean),
};

const send = async (sub: { endpoint: string; keys: { p256dh: string; auth: string } }, payload: string) => {
  try {
    const r = await webpush.sendNotification(sub, payload, { TTL: 6 * 60 * 60, urgency: "high" });
    return r.statusCode;
  } catch (err) {
    return (err as { statusCode?: number }).statusCode ?? 500;
  }
};

Deno.serve((req) => handle(req, config, send));
