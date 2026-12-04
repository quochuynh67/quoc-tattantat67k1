// Chạy: node --test supabase/functions/web-push/handler.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import { handle, validSubscription, cleanMessage } from "./handler.ts";

const cfg = { supabaseUrl: "https://db.test", anonKey: "anon", serviceRoleKey: "svc", vapidConfigured: true, allowedOrigins: ["https://ok.test"] };
const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) } };
const req = (b: unknown, headers: Record<string, string> = {}) =>
  new Request("https://f.test", { method: "POST", body: JSON.stringify(b), headers: { origin: "https://ok.test", ...headers } });

function fakeDb({ admin = false, subs = [] as any[] } = {}) {
  const calls: { url: string; init: any }[] = [];
  const fn = (async (url: string, init: any = {}) => {
    calls.push({ url, init });
    if (url.endsWith("/rpc/is_admin")) return new Response(JSON.stringify(admin));
    if (url.includes("push_subscriptions?select=")) return new Response(JSON.stringify(subs));
    return new Response(null, { status: 201 });
  }) as unknown as typeof fetch;
  return { calls, fn };
}
const noSend = async () => { throw new Error("không được gửi"); };

test("chưa có VAPID: từ chối, không gửi", async () => {
  const r = await handle(req({ action: "subscribe", subscription: sub }), { ...cfg, vapidConfigured: false }, noSend, fakeDb().fn);
  assert.equal(r.status, 503);
});

test("chỉ nhận endpoint của dịch vụ push thật (chống SSRF)", () => {
  assert.equal(validSubscription(sub), true);
  assert.equal(validSubscription({ ...sub, endpoint: "https://evil.test/x" }), false);
  assert.equal(validSubscription({ ...sub, endpoint: "http://fcm.googleapis.com/x" }), false);
  assert.equal(validSubscription({ ...sub, endpoint: "https://web.push.apple.com/x" }), true);
  assert.equal(validSubscription({ endpoint: sub.endpoint, keys: { p256dh: "<script>", auth: "x" } }), false);
});

test("đăng ký: upsert bằng service role, chỉ 3 cột", async () => {
  const db = fakeDb();
  const r = await handle(req({ action: "subscribe", subscription: { ...sub, extra: "x" } }), cfg, noSend, db.fn);
  assert.equal(r.status, 201);
  assert.match(db.calls[0].url, /push_subscriptions\?on_conflict=endpoint$/);
  assert.deepEqual(Object.keys(JSON.parse(db.calls[0].init.body)), ["endpoint", "p256dh", "auth"]);
});

test("gửi: người không phải admin bị chặn, không đọc danh sách", async () => {
  const anon = fakeDb();
  assert.equal((await handle(req({ action: "send", message: { title: "a", body: "b" } }, { authorization: "Bearer anon" }), cfg, noSend, anon.fn)).status, 401);
  const user = fakeDb({ admin: false });
  assert.equal((await handle(req({ action: "send", message: { title: "a", body: "b" } }, { authorization: "Bearer userjwt" }), cfg, noSend, user.fn)).status, 403);
  assert.ok(!user.calls.some((c) => c.url.includes("push_subscriptions")));
});

test("admin gửi: đếm thành công, xóa đăng ký hết hạn (410), ghi nhật ký", async () => {
  const db = fakeDb({ admin: true, subs: [
    { endpoint: "https://fcm.googleapis.com/1", p256dh: "k", auth: "a" },
    { endpoint: "https://fcm.googleapis.com/2", p256dh: "k", auth: "a" },
    { endpoint: "https://fcm.googleapis.com/3", p256dh: "k", auth: "a" },
  ] });
  const codes = [201, 410, 500];
  const payloads: string[] = [];
  const send = async (_s: any, p: string) => { payloads.push(p); return codes.shift()!; };
  const r = await handle(req({ action: "send", message: { title: "Bão số 9", body: "Gió giật cấp 10 tối nay", url: "https://evil.test" } }, { authorization: "Bearer adminjwt" }), cfg, send, db.fn);
  assert.deepEqual(await r.json(), { code: "SENT", total: 3, sent: 1, removed: 1, failed: 1 });
  assert.equal(JSON.parse(payloads[0]).url, "/phu-tan-hom-nay"); // url ngoài bị thay
  assert.ok(db.calls.some((c) => c.init.method === "DELETE" && c.url.endsWith(encodeURIComponent("https://fcm.googleapis.com/2"))));
  assert.ok(db.calls.some((c) => c.url.endsWith("/push_broadcasts")));
});

test("nội dung: bắt buộc tiêu đề + nội dung, cắt độ dài", () => {
  assert.equal(cleanMessage({ title: "", body: "x" }), null);
  assert.equal(cleanMessage({ title: "a".repeat(200), body: "b" })!.title.length, 80);
  assert.equal(cleanMessage({ title: "a", body: "b", url: "//evil.test" })!.url, "/phu-tan-hom-nay");
});
