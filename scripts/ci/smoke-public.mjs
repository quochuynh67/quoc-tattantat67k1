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
