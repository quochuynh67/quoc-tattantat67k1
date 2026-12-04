const base = (process.env.SMOKE_BASE_URL || "").replace(/\/$/, "");
if (!base) {
  console.log("SMOKE_BASE_URL chưa cấu hình; bỏ qua smoke public (không dùng URL giả).\n");
  process.exit(0);
}

const paths = ["/", "/robots.txt", "/version.json"];
for (const path of paths) {
  const res = await fetch(`${base}${path}`, { redirect: "follow" });
  if (!res.ok) throw new Error(`Smoke thất bại ${path}: HTTP ${res.status}`);
  console.log(`Smoke OK ${path}: HTTP ${res.status}`);
}

const supabaseUrl = (process.env.SMOKE_SUPABASE_URL || "").replace(/\/$/, "");
const anonKey = process.env.SMOKE_SUPABASE_ANON_KEY || "";
if (supabaseUrl && anonKey) {
  const res = await fetch(`${supabaseUrl}/rest/v1/push_subscriptions?select=id`, { headers: { apikey: anonKey, authorization: `Bearer ${anonKey}` } });
  if (![401, 403].includes(res.status)) throw new Error(`Privacy guard thất bại: push_subscriptions HTTP ${res.status}`);
  console.log(`Privacy guard OK push_subscriptions: HTTP ${res.status}`);
} else {
  console.log("SMOKE_SUPABASE_URL/SMOKE_SUPABASE_ANON_KEY chưa cấu hình; bỏ qua privacy guard (không dùng key giả).\n");
}
