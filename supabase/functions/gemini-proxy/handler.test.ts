import test from "node:test";
import assert from "node:assert/strict";
import { handle, parseRequest, clientIp, MAX_PART_CHARS, MAX_CONTENTS } from "./handler.ts";
import type { ProxyConfig } from "./handler.ts";

const ORIGIN = "https://tattantat67k1.web.app";
const KEY = "test-gemini-key";
const cfg: ProxyConfig = {
  geminiKey: KEY, supabaseUrl: "https://x.supabase.co", serviceRoleKey: "svc", ipSalt: "salt",
  ipDailyLimit: 60, globalDailyLimit: 2000, allowedOrigins: [ORIGIN],
};
const user = (text: string) => ({ role: "user", parts: [{ text }] });
const valid = { task: "chat", model: "gemini-2.5-flash", contents: [user("chào")] };

function post(body: unknown, headers: Record<string, string> = {}) {
  return new Request("https://x/functions/v1/gemini-proxy", {
    method: "POST", headers: { origin: ORIGIN, "cf-connecting-ip": "1.2.3.4", ...headers }, body: JSON.stringify(body),
  });
}

function mockFetch(quota: unknown, gemini: () => Response = () => new Response("data: {}\n\n")) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fn = (async (url: string, init: RequestInit) => {
    calls.push({ url: String(url), init });
    if (String(url).includes("consume_ai_quota")) {
      return quota instanceof Response ? quota : Response.json(quota);
    }
    return gemini();
  }) as unknown as typeof fetch;
  return { fn, calls };
}

test("gọi hợp lệ: khóa nằm trong header, config do server quyết định", async () => {
  const { fn, calls } = mockFetch("ok");
  const res = await handle(post({ ...valid, generationConfig: { maxOutputTokens: 99999 } }), cfg, fn);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("access-control-allow-origin"), ORIGIN);
  assert.equal(res.headers.get("content-type"), "text/event-stream");
  const g = calls[1];
  assert.equal(g.url, "https://generativelanguage.googleapis.com/v1/models/gemini-2.5-flash:streamGenerateContent?alt=sse");
  assert.equal((g.init.headers as any)["x-goog-api-key"], KEY);
  assert.equal(JSON.parse(g.init.body as string).generationConfig.maxOutputTokens, 400);
  const quotaBody = calls[0].init.body as string;
  assert.ok(!quotaBody.includes("1.2.3.4"), "không lưu IP thô");
});

test("menu dùng v1beta, không stream", async () => {
  const { fn, calls } = mockFetch("ok", () => Response.json({ candidates: [] }));
  await handle(post({ ...valid, task: "menu", model: "gemini-2.0-flash" }), cfg, fn);
  assert.equal(calls[1].url, "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent");
});

test("agri: nhiều lượt, stream, cấu hình riêng", async () => {
  const { fn, calls } = mockFetch("ok");
  const res = await handle(post({ ...valid, task: "agri", contents: [user("lúa"), { role: "model", parts: [{ text: "dạ" }] }, user("bón phân?")] }), cfg, fn);
  assert.equal(res.status, 200);
  assert.equal(calls[1].url, "https://generativelanguage.googleapis.com/v1/models/gemini-2.5-flash:streamGenerateContent?alt=sse");
  const sent = JSON.parse(calls[1].init.body as string);
  assert.equal(sent.contents.length, 3);
  assert.equal(sent.generationConfig.maxOutputTokens, 1200);
});

test("input xấu bị chặn trước khi tốn hạn mức", async () => {
  const cases: [unknown, number][] = [
    [{ ...valid, task: "toString" }, 400],
    [{ ...valid, model: "../../evil" }, 400],
    [{ ...valid, contents: [] }, 400],
    [{ ...valid, contents: [{ role: "system", parts: [{ text: "x" }] }] }, 400],
    [{ ...valid, contents: [{ role: "user", parts: [{ text: "x" }, { text: "y" }] }] }, 400],
    [{ ...valid, contents: [null] }, 400],
    [{ ...valid, contents: [user("a".repeat(MAX_PART_CHARS + 1))] }, 413],
    [{ ...valid, contents: Array(MAX_CONTENTS + 1).fill(user("a")) }, 413],
    [{ ...valid, contents: Array(10).fill(user("a".repeat(5000))) }, 413],
    [{ ...valid, task: "wish", contents: [user("a"), user("b")] }, 413],
    [{ ...valid, contents: [user("a".repeat(200_000))] }, 413],
  ];
  for (const [body, status] of cases) {
    const { fn, calls } = mockFetch("ok");
    const res = await handle(post(body), cfg, fn);
    assert.equal(res.status, status);
    assert.equal(calls.length, 0);
  }
  assert.equal(parseRequest("not json").ok, false);
});

test("hết hạn mức → 429 tiếng Việt, không gọi Gemini", async () => {
  for (const q of ["ip_limit", "global_limit"]) {
    const { fn, calls } = mockFetch(q);
    const res = await handle(post(valid), cfg, fn);
    const body: any = await res.json();
    assert.equal(res.status, 429);
    assert.equal(body.error.status, "DAILY_LIMIT");
    assert.match(body.error.message, /Hôm nay/);
    assert.equal(calls.length, 1);
  }
});

test("lỗi kiểm tra hạn mức → đóng cửa, không gọi Gemini", async () => {
  for (const q of [new Response("x", { status: 500 }), "???"]) {
    const { fn, calls } = mockFetch(q);
    assert.equal((await handle(post(valid), cfg, fn)).status, 503);
    assert.equal(calls.length, 1);
  }
});

test("429 của Gemini giữ RetryInfo; lỗi khác không lộ chi tiết", async () => {
  const retry = { "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay: "17s" };
  const r429 = await handle(post(valid), cfg, mockFetch("ok", () =>
    Response.json({ error: { code: 429, details: [{ "@type": "other" }, retry] } }, { status: 429 })).fn);
  const body: any = await r429.json();
  assert.equal(body.error.code, 429);
  assert.deepEqual(body.error.details, [retry]);

  for (const [up, out] of [[400, 502], [403, 502], [404, 502], [503, 503]]) {
    const res = await handle(post(valid), cfg, mockFetch("ok", () =>
      Response.json({ error: { code: up, message: `bad ${KEY}` } }, { status: up })).fn);
    assert.equal(res.status, out);
    assert.ok(!(await res.text()).includes(KEY));
  }
});

test("thiếu khóa, sai origin, sai method, preflight", async () => {
  const { fn, calls } = mockFetch("ok");
  assert.equal((await handle(post(valid), { ...cfg, geminiKey: "" }, fn)).status, 503);
  const bad = await handle(post(valid, { origin: "https://evil.example" }), cfg, fn);
  assert.equal(bad.status, 403);
  assert.equal(bad.headers.get("access-control-allow-origin"), null);
  assert.equal((await handle(new Request("https://x", { headers: { origin: ORIGIN } }), cfg, fn)).status, 405);
  const pre = await handle(new Request("https://x", { method: "OPTIONS", headers: { origin: ORIGIN } }), cfg, fn);
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get("access-control-allow-origin"), ORIGIN);
  assert.equal(calls.length, 0);
});

test("ưu tiên cf-connecting-ip hơn x-forwarded-for do client gửi", () => {
  assert.equal(clientIp(new Headers({ "cf-connecting-ip": "9.9.9.9", "x-forwarded-for": "1.1.1.1" })), "9.9.9.9");
  assert.equal(clientIp(new Headers({ "x-forwarded-for": "1.1.1.1, 2.2.2.2" })), "1.1.1.1");
  assert.equal(clientIp(new Headers()), "unknown");
});
