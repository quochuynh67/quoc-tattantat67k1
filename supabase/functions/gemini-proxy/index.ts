// Edge Function: proxy Gemini. Khóa chỉ nằm trong secret GEMINI_API_KEY của Supabase.
import { handle } from "./handler.ts";

const env = (k: string) => Deno.env.get(k)?.trim() ?? "";
const num = (k: string, fallback: number) => {
  const n = Number(env(k));
  return Number.isInteger(n) && n > 0 ? n : fallback;
};

const serviceRoleKey = env("SUPABASE_SERVICE_ROLE_KEY");
const config = {
  geminiKey: env("GEMINI_API_KEY"),
  supabaseUrl: env("SUPABASE_URL"),
  serviceRoleKey,
  ipSalt: serviceRoleKey,
  ipDailyLimit: num("AI_IP_DAILY_LIMIT", 60),
  globalDailyLimit: num("AI_GLOBAL_DAILY_LIMIT", 2000),
  allowedOrigins: (env("ALLOWED_ORIGINS") ||
    "https://tattantat67k1.web.app,https://tattantat67k1.firebaseapp.com,http://localhost:5173,http://127.0.0.1:5173")
    .split(",").map((s) => s.trim()).filter(Boolean),
};

Deno.serve((req) => handle(req, config));
