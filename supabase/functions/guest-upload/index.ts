// Edge Function: cấp token upload ký cho file khách gửi sau khi qua Turnstile và giới hạn tần suất.
// Khóa chỉ nằm trong secret TURNSTILE_SECRET_KEY của Supabase.
import { handle } from "./handler.ts";

const env = (k: string) => Deno.env.get(k)?.trim() ?? "";
const config = {
  turnstileSecret: env("TURNSTILE_SECRET_KEY"),
  supabaseUrl: env("SUPABASE_URL"),
  serviceRoleKey: env("SUPABASE_SERVICE_ROLE_KEY"),
  allowedOrigins: (env("ALLOWED_ORIGINS") ||
    "https://tattantat67k1.web.app,https://tattantat67k1.firebaseapp.com,http://localhost:5173,http://127.0.0.1:5173")
    .split(",").map((s) => s.trim()).filter(Boolean),
};

Deno.serve((req) => handle(req, config));
