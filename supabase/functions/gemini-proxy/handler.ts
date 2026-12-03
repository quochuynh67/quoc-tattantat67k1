// Logic của gemini-proxy, tách khỏi Deno để test được bằng `node --test`.

export interface ProxyConfig {
  geminiKey: string;
  supabaseUrl: string;
  serviceRoleKey: string;
  ipSalt: string;
  ipDailyLimit: number;
  globalDailyLimit: number;
  allowedOrigins: string[];
}

export const MODELS = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-pro"];

// Cấu hình sinh do server quyết định; client chỉ chọn task.
const TASKS: Record<string, { stream: boolean; api: "v1" | "v1beta"; multiTurn: boolean; generationConfig: Record<string, unknown> }> = {
  chat:      { stream: true,  api: "v1",     multiTurn: true,  generationConfig: { maxOutputTokens: 400,  temperature: 0.7 } },
  wish:      { stream: true,  api: "v1",     multiTurn: false, generationConfig: { maxOutputTokens: 1200, temperature: 0.85 } },
  newspaper: { stream: false, api: "v1",     multiTurn: false, generationConfig: { maxOutputTokens: 4096, temperature: 0.7 } },
  kids:      { stream: false, api: "v1",     multiTurn: false, generationConfig: { maxOutputTokens: 1024, temperature: 0.75 } },
  agri:      { stream: true,  api: "v1",     multiTurn: true,  generationConfig: { maxOutputTokens: 1200, temperature: 0.4 } },
  menu:      { stream: false, api: "v1beta", multiTurn: false, generationConfig: { maxOutputTokens: 1200, temperature: 0.8, responseMimeType: "application/json" } },
};

export const MAX_BODY_BYTES = 131_072;
export const MAX_CONTENTS = 24;
export const MAX_PART_CHARS = 6_000;
export const MAX_TOTAL_CHARS = 30_000;

const MSG = {
  tooLong: "Nội dung dài quá, cưng rút ngắn lại rồi gửi lại nha~",
  invalid: "Yêu cầu không hợp lệ.",
  ipLimit: "Hôm nay cưng đã dùng hết lượt hỏi AI rồi, mai quay lại nha~",
  globalLimit: "Hôm nay hệ thống AI đã hết lượt, cưng quay lại vào ngày mai nha~",
  unavailable: "Trợ lý AI đang bận, cưng đợi xíu rồi thử lại nha~",
};

type Content = { role: "user" | "model"; parts: { text: string }[] };
type Parsed = { ok: true; task: string; model: string; contents: Content[] } | { ok: false; status: number; code: string; message: string };

export function parseRequest(raw: string): Parsed {
  const invalid: Parsed = { ok: false, status: 400, code: "INVALID_ARGUMENT", message: MSG.invalid };
  let body: any;
  try { body = JSON.parse(raw); } catch { return invalid; }
  if (!body || typeof body !== "object" || typeof body.task !== "string") return invalid;
  if (!Object.hasOwn(TASKS, body.task) || !MODELS.includes(body.model)) return invalid;
  const contents = body.contents;
  if (!Array.isArray(contents) || contents.length === 0) return invalid;

  const tooLong: Parsed = { ok: false, status: 413, code: "INPUT_TOO_LONG", message: MSG.tooLong };
  if (contents.length > (TASKS[body.task].multiTurn ? MAX_CONTENTS : 1)) return tooLong;

  let total = 0;
  const clean: Content[] = [];
  for (const c of contents) {
    const text = c?.parts?.[0]?.text;
    if ((c?.role !== "user" && c?.role !== "model") || c.parts.length !== 1 || typeof text !== "string" || !text.trim()) return invalid;
    total += text.length;
    if (text.length > MAX_PART_CHARS || total > MAX_TOTAL_CHARS) return tooLong;
    clean.push({ role: c.role, parts: [{ text }] });
  }
  return { ok: true, task: body.task, model: body.model, contents: clean };
}

// cf-connecting-ip do Cloudflare (trước Supabase) ghi đè nên client không giả được.
export function clientIp(headers: Headers): string {
  return headers.get("cf-connecting-ip")?.trim()
    || headers.get("x-forwarded-for")?.split(",")[0].trim()
    || "unknown";
}

async function hashIp(ip: string, salt: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:${ip}`));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function handle(req: Request, cfg: ProxyConfig, fetchFn: typeof fetch = fetch): Promise<Response> {
  const origin = req.headers.get("origin");
  const originOk = !origin || cfg.allowedOrigins.includes(origin);
  const cors: Record<string, string> = {
    "access-control-allow-headers": "authorization, apikey, content-type",
    "access-control-allow-methods": "POST, OPTIONS",
    "vary": "Origin",
    ...(origin && originOk ? { "access-control-allow-origin": origin } : {}),
  };
  const fail = (status: number, code: string, message: string, details?: unknown[]) =>
    new Response(JSON.stringify({ error: { code: status, status: code, message, ...(details ? { details } : {}) } }), {
      status, headers: { ...cors, "content-type": "application/json; charset=utf-8" },
    });

  if (!originOk) return fail(403, "ORIGIN_NOT_ALLOWED", MSG.invalid);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return fail(405, "METHOD_NOT_ALLOWED", MSG.invalid);

  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return fail(413, "INPUT_TOO_LONG", MSG.tooLong);
  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) return fail(413, "INPUT_TOO_LONG", MSG.tooLong);
  const parsed = parseRequest(raw);
  if (!parsed.ok) return fail(parsed.status, parsed.code, parsed.message);

  if (!cfg.geminiKey) {
    console.error("[gemini-proxy] missing GEMINI_API_KEY secret");
    return fail(503, "UNAVAILABLE", MSG.unavailable);
  }

  // Hết hạn mức hoặc không kiểm tra được hạn mức → không gọi Gemini.
  let quota: unknown;
  try {
    const r = await fetchFn(`${cfg.supabaseUrl}/rest/v1/rpc/consume_ai_quota`, {
      method: "POST",
      headers: { "content-type": "application/json", apikey: cfg.serviceRoleKey, authorization: `Bearer ${cfg.serviceRoleKey}` },
      body: JSON.stringify({
        p_ip_hash: await hashIp(clientIp(req.headers), cfg.ipSalt),
        p_ip_limit: cfg.ipDailyLimit,
        p_global_limit: cfg.globalDailyLimit,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) throw new Error(`quota HTTP ${r.status}`);
    quota = await r.json();
  } catch (err) {
    console.error("[gemini-proxy] quota check failed:", (err as Error).message);
    return fail(503, "UNAVAILABLE", MSG.unavailable);
  }
  if (quota === "ip_limit") return fail(429, "DAILY_LIMIT", MSG.ipLimit);
  if (quota === "global_limit") return fail(429, "DAILY_LIMIT", MSG.globalLimit);
  if (quota !== "ok") return fail(503, "UNAVAILABLE", MSG.unavailable);

  const task = TASKS[parsed.task];
  const method = task.stream ? "streamGenerateContent?alt=sse" : "generateContent";
  let upstream: Response;
  try {
    upstream = await fetchFn(`https://generativelanguage.googleapis.com/${task.api}/models/${parsed.model}:${method}`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": cfg.geminiKey },
      body: JSON.stringify({ contents: parsed.contents, generationConfig: task.generationConfig }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch (err) {
    console.error("[gemini-proxy] upstream failed:", (err as Error).name);
    return fail(502, "UNAVAILABLE", MSG.unavailable);
  }

  if (!upstream.ok) {
    const body: any = await upstream.json().catch(() => ({}));
    console.error("[gemini-proxy] upstream error:", parsed.model, upstream.status, body?.error?.status);
    if (upstream.status === 429) {
      // Giữ RetryInfo để client đếm ngược như trước.
      const retry = Array.isArray(body?.error?.details)
        ? body.error.details.filter((d: any) => d?.["@type"] === "type.googleapis.com/google.rpc.RetryInfo")
        : [];
      return fail(429, "RESOURCE_EXHAUSTED", MSG.unavailable, retry);
    }
    // Lỗi khóa/quyền/model là chuyện của server: không lộ chi tiết cho client.
    return fail(upstream.status === 503 ? 503 : 502, "UNAVAILABLE", MSG.unavailable);
  }

  return new Response(upstream.body, {
    status: 200,
    headers: { ...cors, "content-type": task.stream ? "text/event-stream" : "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}
