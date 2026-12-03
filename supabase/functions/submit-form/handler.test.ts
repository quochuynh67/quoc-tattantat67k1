// Chạy: node --test supabase/functions/submit-form/handler.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import { handle, MAX_BODY_BYTES } from "./handler.ts";

const cfg = { turnstileSecret: "s", supabaseUrl: "https://db.test", serviceRoleKey: "svc", allowedOrigins: ["https://ok.test"] };
const body = { form: "guest_post", token: "t", payload: { title: "x", uploader_phone: "0901234567", id: "evil", submitted_at: "1999" } };
const req = (b: unknown, headers: Record<string, string> = {}) =>
  new Request("https://f.test", { method: "POST", body: typeof b === "string" ? b : JSON.stringify(b), headers: { "cf-connecting-ip": "1.2.3.4", ...headers } });

function fake(verify: unknown, insert = new Response(null, { status: 201 })) {
  const calls: { url: string; init: any }[] = [];
  const fn = (async (url: string, init: any) => {
    calls.push({ url, init });
    return url.includes("siteverify") ? new Response(JSON.stringify(verify)) : insert;
  }) as unknown as typeof fetch;
  return { calls, fn };
}

test("token hợp lệ: chỉ ghi cột cho phép, kèm IP", async () => {
  const f = fake({ success: true });
  const r = await handle(req(body, { origin: "https://ok.test" }), cfg, f.fn);
  assert.equal(r.status, 201);
  assert.equal(f.calls[1].url, "https://db.test/rest/v1/content_items_guest");
  assert.deepEqual(JSON.parse(f.calls[1].init.body), { title: "x", uploader_phone: "0901234567" });
  assert.equal(f.calls[1].init.headers["x-guest-ip"], "1.2.3.4");
});

test("captcha sai hoặc thiếu token: không INSERT", async () => {
  const f = fake({ success: false });
  assert.equal((await handle(req(body), cfg, f.fn)).status, 403);
  assert.equal((await handle(req({ ...body, token: "" }), cfg, f.fn)).status, 403);
  assert.equal(f.calls.length, 1);
});

test("chưa cấu hình khóa: từ chối, không gọi gì", async () => {
  const f = fake({ success: true });
  assert.equal((await handle(req(body), { ...cfg, turnstileSecret: "" }, f.fn)).status, 503);
  assert.equal(f.calls.length, 0);
});

test("đầu vào sai: 400/413/403/405", async () => {
  const f = fake({ success: true });
  for (const b of ["{", { ...body, form: "constructor" }, { ...body, form: "profiles" }, { ...body, payload: [] }]) {
    assert.equal((await handle(req(b), cfg, f.fn)).status, 400);
  }
  assert.equal((await handle(req("x".repeat(MAX_BODY_BYTES + 1)), cfg, f.fn)).status, 413);
  assert.equal((await handle(req(body, { origin: "https://evil.test" }), cfg, f.fn)).status, 403);
  assert.equal((await handle(new Request("https://f.test"), cfg, f.fn)).status, 405);
  assert.equal(f.calls.length, 0);
});

test("lỗi từ database được ánh xạ", async () => {
  const map: [number, unknown, number][] = [[429, {}, 429], [409, { code: "23505" }, 409], [400, { code: "22P02" }, 400], [500, {}, 503]];
  for (const [status, detail, expected] of map) {
    const f = fake({ success: true }, new Response(JSON.stringify(detail), { status }));
    assert.equal((await handle(req(body), cfg, f.fn)).status, expected);
  }
});

test("đánh giá địa điểm: không cho khách tự duyệt", async () => {
  const f = fake({ success: true });
  const b = { form: "place_review", token: "t", payload: { place_id: "p1", rating: 5, author_name: "Út", comment: "Ngon", status: "approved" } };
  assert.equal((await handle(req(b), cfg, f.fn)).status, 201);
  assert.equal(f.calls[1].url, "https://db.test/rest/v1/place_reviews");
  assert.deepEqual(JSON.parse(f.calls[1].init.body), { place_id: "p1", rating: 5, author_name: "Út", comment: "Ngon" });
});

test("đăng ký cơ sở: bỏ cột status/place_id", async () => {
  const f = fake({ success: true });
  const b = { form: "place_submission", token: "t", payload: { kind: "stay", name: "Homestay", address: "Phú Mỹ", contact_name: "A", contact_phone: "0901234567", status: "approved", place_id: "x" } };
  assert.equal((await handle(req(b), cfg, f.fn)).status, 201);
  assert.equal(f.calls[1].url, "https://db.test/rest/v1/place_submissions");
  const row = JSON.parse(f.calls[1].init.body);
  assert.equal(row.status, undefined);
  assert.equal(row.place_id, undefined);
});

test("phản ánh: không cho khách tự đặt trạng thái/duyệt", async () => {
  const f = fake({ success: true });
  const payload = { code: "PA-ABCDEFGH", category: "road", description: "Ổ gà trước chợ", photos: [], status: "done", is_public: true, assigned_to: "x" };
  const r = await handle(req({ form: "citizen_report", token: "t", payload }), cfg, f.fn);
  assert.equal(r.status, 201);
  assert.equal(f.calls[1].url, "https://db.test/rest/v1/citizen_reports");
  assert.deepEqual(JSON.parse(f.calls[1].init.body), { code: "PA-ABCDEFGH", category: "road", description: "Ổ gà trước chợ", photos: [] });
});
