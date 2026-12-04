// Logic của guest-upload, tách khỏi Deno để test được bằng `node --test`.
// Một lần captcha cấp token upload ký (signed upload) cho cả lô file của một bài/vlog.
// Token Turnstile chỉ dùng được một lần, nên client gửi cả lô trong một request.

export interface UploadConfig {
  turnstileSecret: string;
  supabaseUrl: string;
  serviceRoleKey: string;
  allowedOrigins: string[];
}

export const BUCKET = "vlogs-posts-guest";
export const MAX_FILE_BYTES = 5 * 1024 * 1024; // khớp file_size_limit của bucket
export const MAX_FILES = 300; // một lô; cũng là hạn mức file/giờ/IP
export const MAX_BATCH_BYTES = 100 * 1024 * 1024;
export const MAX_BODY_BYTES = 65_536;

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif"]);
const HLS_TYPES = new Set(["video/mp2t", "video/MP2T", "application/vnd.apple.mpegurl", "application/x-mpegurl", "audio/mpegurl"]);
// Thư mục do server chọn; client không đặt đường dẫn
const KINDS: Record<string, { dir: string; types: Set<string> }> = {
  post: { dir: "images/posts", types: IMAGE_TYPES },
  poster: { dir: "images/posters", types: IMAGE_TYPES },
  timeline: { dir: "images/timeline-stages", types: IMAGE_TYPES },
  hls: { dir: "videos", types: HLS_TYPES },
};
const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;

// cf-connecting-ip do Cloudflare (trước Supabase) ghi đè nên client không giả được.
function clientIp(headers: Headers): string {
  return headers.get("cf-connecting-ip")?.trim() || headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
}

type FileReq = { kind: string; name: string; mime: string; size: number };

function parseFiles(raw: unknown): FileReq[] | null {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > MAX_FILES) return null;
  const seen = new Set<string>();
  let total = 0;
  const out: FileReq[] = [];
  for (const f of raw) {
    const kind = typeof f?.kind === "string" && Object.hasOwn(KINDS, f.kind) ? f.kind : "";
    const name = typeof f?.name === "string" ? f.name : "";
    const mime = typeof f?.mime === "string" ? f.mime : "";
    const size = Number(f?.size);
    if (!kind || !NAME_RE.test(name) || name.includes("..")) return null;
    if (!KINDS[kind].types.has(mime) || !Number.isInteger(size) || size < 1 || size > MAX_FILE_BYTES) return null;
    if (seen.has(`${kind}/${name}`)) return null;
    seen.add(`${kind}/${name}`);
    total += size;
    out.push({ kind, name, mime, size });
  }
  return total <= MAX_BATCH_BYTES ? out : null;
}

export async function handle(req: Request, cfg: UploadConfig, fetchFn: typeof fetch = fetch): Promise<Response> {
  const origin = req.headers.get("origin");
  const originOk = !origin || cfg.allowedOrigins.includes(origin);
  const headers: Record<string, string> = {
    "access-control-allow-headers": "authorization, apikey, content-type",
    "access-control-allow-methods": "POST, OPTIONS",
    "content-type": "application/json; charset=utf-8",
    "vary": "Origin",
    ...(origin && originOk ? { "access-control-allow-origin": origin } : {}),
  };
  const reply = (status: number, code: string, extra: Record<string, unknown> = {}) =>
    new Response(JSON.stringify({ code, ...extra }), { status, headers });

  if (!originOk) return reply(403, "ORIGIN_NOT_ALLOWED");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return reply(405, "METHOD_NOT_ALLOWED");
  // Thiếu khóa thì từ chối, không bỏ qua captcha
  if (!cfg.turnstileSecret) return reply(503, "CAPTCHA_NOT_CONFIGURED");

  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return reply(413, "TOO_LARGE");
  let body: any;
  try { body = JSON.parse(raw); } catch { return reply(400, "INVALID"); }
  const files = parseFiles(body?.files);
  if (!files) return reply(400, "INVALID");
  if (typeof body.token !== "string" || !body.token || body.token.length > 2048) return reply(403, "CAPTCHA_FAILED");

  const ip = clientIp(req.headers);
  try {
    const r = await fetchFn("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ secret: cfg.turnstileSecret, response: body.token, remoteip: ip }),
      signal: AbortSignal.timeout(10_000),
    });
    const result: any = await r.json();
    if (result?.success !== true) return reply(403, "CAPTCHA_FAILED");
  } catch (err) {
    console.error("[guest-upload] siteverify failed:", (err as Error).name);
    return reply(503, "UNAVAILABLE");
  }

  const svc = { "content-type": "application/json", apikey: cfg.serviceRoleKey, authorization: `Bearer ${cfg.serviceRoleKey}` };
  // Đếm theo số file (không theo request) để một lô HLS lớn cũng tốn hạn mức tương ứng
  try {
    const limited = await fetchFn(`${cfg.supabaseUrl}/rest/v1/rpc/guest_upload_rate_limit`, {
      method: "POST", headers: svc, body: JSON.stringify({ p_ip: ip, p_files: files.length }), signal: AbortSignal.timeout(10_000),
    });
    if (!limited.ok) return reply(503, "UNAVAILABLE");
    if ((await limited.json()) !== true) return reply(429, "RATE_LIMIT");
  } catch {
    return reply(503, "UNAVAILABLE");
  }

  const folder = crypto.randomUUID();
  const paths = files.map((f) => f.kind === "hls"
    ? `${KINDS.hls.dir}/hls-${folder}/${f.name}`
    : `${KINDS[f.kind].dir}/${folder}-${f.name}`);
  const signed: { path: string; token: string }[] = new Array(paths.length);
  try {
    for (let i = 0; i < paths.length; i += 10) {
      await Promise.all(paths.slice(i, i + 10).map(async (path, j) => {
        // Không gửi x-upsert: token không ghi đè được file sẵn có
        const res = await fetchFn(`${cfg.supabaseUrl}/storage/v1/object/upload/sign/${BUCKET}/${path}`, {
          method: "POST", headers: svc, body: "{}", signal: AbortSignal.timeout(10_000),
        });
        if (!res.ok) throw new Error(`sign ${res.status}`);
        const url = String((await res.json())?.url ?? "");
        const token = new URL(url, cfg.supabaseUrl).searchParams.get("token");
        if (!token) throw new Error("sign: no token");
        signed[i + j] = { path, token };
      }));
    }
  } catch (err) {
    console.error("[guest-upload] sign failed:", (err as Error).message);
    return reply(503, "UNAVAILABLE");
  }
  return reply(200, "OK", { bucket: BUCKET, files: signed });
}
