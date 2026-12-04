// Chạy: node --test supabase/functions/guest-upload/handler.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import { handle, MAX_FILES, MAX_FILE_BYTES } from "./handler.ts";

const cfg = { turnstileSecret: "s", supabaseUrl: "https://db.test", serviceRoleKey: "svc", allowedOrigins: ["https://ok.test"] };
const img = { kind: "post", name: "a.webp", mime: "image/webp", size: 1000 };
const hls = (name: string, mime = "video/MP2T") => ({ kind: "hls", name, mime, size: 1000 });
const req = (b: unknown, headers: Record<string, string> = {}) =>
  new Request("https://f.test", { method: "POST", body: typeof b === "string" ? b : JSON.stringify(b), headers: { "cf-connecting-ip": "1.2.3.4", ...headers } });

function fake(verify: unknown = { success: true }, limit: unknown = true) {
  const calls: { url: string; init: any }[] = [];
  const fn = (async (url: string, init: any) => {
    calls.push({ url, init });
    if (url.includes("siteverify")) return new Response(JSON.stringify(verify));
    if (url.includes("guest_upload_rate_limit")) return new Response(JSON.stringify(limit));
    const path = url.split("/upload/sign/")[1];
    return new Response(JSON.stringify({ url: `/object/upload/sign/${path}?token=tok-${path.split("/").pop()}` }));
  }) as unknown as typeof fetch;
  return { calls, fn };
}

test("lô HLS + ảnh: một lần captcha, đường dẫn do server đặt, token cho từng file", async () => {
  const f = fake();
  const r = await handle(req({ token: "t", files: [hls("index.m3u8", "application/vnd.apple.mpegurl"), hls("s0.ts"), img] }), cfg, f.fn);
  assert.equal(r.status, 200);
  const out = await r.json();
  assert.equal(f.calls.filter((c) => c.url.includes("siteverify")).length, 1);
  const rl = f.calls.find((c) => c.url.includes("guest_upload_rate_limit"))!;
  assert.deepEqual(JSON.parse(rl.init.body), { p_ip: "1.2.3.4", p_files: 3 });
  assert.equal(out.files.length, 3);
  const [m3u8, seg, pic] = out.files;
  assert.match(m3u8.path, /^videos\/hls-[0-9a-f-]{36}\/index\.m3u8$/);
  assert.equal(seg.path.split("/")[1], m3u8.path.split("/")[1]); // cùng thư mục, playlist tương đối vẫn chạy
  assert.match(pic.path, /^images\/posts\/[0-9a-f-]{36}-a\.webp$/);
  assert.equal(pic.token, `tok-${pic.path.split("/").pop()}`);
  for (const c of f.calls.filter((c) => c.url.includes("/upload/sign/"))) {
    assert.ok(c.url.startsWith("https://db.test/storage/v1/object/upload/sign/vlogs-posts-guest/"));
    assert.equal(c.init.headers["x-upsert"], undefined);
  }
});

test("captcha sai hoặc thiếu: không gọi giới hạn, không ký", async () => {
  const f = fake({ success: false });
  assert.equal((await handle(req({ token: "t", files: [img] }), cfg, f.fn)).status, 403);
  assert.equal((await handle(req({ token: "", files: [img] }), cfg, f.fn)).status, 403);
  assert.equal(f.calls.length, 1);
});

test("quá giới hạn tần suất: 429, không ký", async () => {
  const f = fake({ success: true }, false);
  assert.equal((await handle(req({ token: "t", files: [img] }), cfg, f.fn)).status, 429);
  assert.equal(f.calls.some((c) => c.url.includes("/upload/sign/")), false);
});

test("chưa cấu hình khóa: 503, không gọi gì", async () => {
  const f = fake();
  assert.equal((await handle(req({ token: "t", files: [img] }), { ...cfg, turnstileSecret: "" }, f.fn)).status, 503);
  assert.equal(f.calls.length, 0);
});

test("file sai bị từ chối trước captcha: quá 5MB, loại file, tên, kind, trùng, số lượng", async () => {
  const f = fake();
  const bad = [
    [{ ...img, size: MAX_FILE_BYTES + 1 }],
    [{ ...img, mime: "image/svg+xml" }],
    [{ ...img, mime: "video/mp4" }],
    [{ ...hls("x.ts"), mime: "image/png" }],
    [{ ...img, name: "../x.webp" }],
    [{ ...img, name: "a/b.webp" }],
    [{ ...img, name: ".htaccess" }],
    [{ ...img, kind: "admin" }],
    [{ ...img, kind: "constructor" }],
    [img, img],
    [],
    Array.from({ length: MAX_FILES + 1 }, (_, i) => hls(`s${i}.ts`)),
    "x",
  ];
  for (const files of bad) assert.equal((await handle(req({ token: "t", files }), cfg, f.fn)).status, 400, JSON.stringify(files).slice(0, 80));
  assert.equal((await handle(req("{"), cfg, f.fn)).status, 400);
  assert.equal(f.calls.length, 0);
});

test("origin lạ và phương thức sai", async () => {
  const f = fake();
  assert.equal((await handle(req({ token: "t", files: [img] }, { origin: "https://evil.test" }), cfg, f.fn)).status, 403);
  assert.equal((await handle(new Request("https://f.test"), cfg, f.fn)).status, 405);
  assert.equal(f.calls.length, 0);
});

test("lỗi ký hoặc RPC: 503", async () => {
  const fn = (async (url: string) => url.includes("siteverify") ? new Response('{"success":true}')
    : url.includes("rate_limit") ? new Response("true") : new Response("{}", { status: 500 })) as unknown as typeof fetch;
  assert.equal((await handle(req({ token: "t", files: [img] }), cfg, fn)).status, 503);
});
