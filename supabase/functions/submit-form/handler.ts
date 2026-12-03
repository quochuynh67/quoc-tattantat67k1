// Logic của submit-form, tách khỏi Deno để test được bằng `node --test`.
// Kiểm Cloudflare Turnstile ở server rồi INSERT bằng service role.

export interface FormConfig {
  turnstileSecret: string;
  supabaseUrl: string;
  serviceRoleKey: string;
  allowedOrigins: string[];
}

// Cột khách được phép gửi; cột khác bị bỏ.
const FORMS: Record<string, { table: string; columns: string[] }> = {
  guest_post: { table: "content_items_guest", columns: ["title", "section_slug", "excerpt", "description", "image_url", "uploader_phone", "published_date", "latitude", "longitude", "severity"] },
  guest_vlog: { table: "vlog_reviews_guest", columns: ["title", "subtitle", "video_url", "poster_url", "host", "duration_label", "content_item_id", "category_slug", "uploader_phone", "locations_json"] },
  newsletter: { table: "newsletter_subscribers", columns: ["email", "source"] },
  request: { table: "requests", columns: ["title", "urgency", "category", "description", "location", "latitude", "longitude", "contact_name", "contact_phone", "image_emoji", "images"] },
  volunteer: { table: "volunteers", columns: ["request_id", "name", "phone", "support_type", "description"] },
  report: { table: "content_reports", columns: ["content_type", "content_id", "reason", "details"] },
  place_review: { table: "place_reviews", columns: ["place_id", "rating", "author_name", "comment"] },
  place_submission: { table: "place_submissions", columns: ["kind", "name", "address", "phone", "opening_hours", "price_range", "description", "latitude", "longitude", "contact_name", "contact_phone"] },
  citizen_report: { table: "citizen_reports", columns: ["code", "category", "description", "location_text", "hamlet", "latitude", "longitude", "photos", "contact_phone"] },
};

export const MAX_BODY_BYTES = 262_144;

// cf-connecting-ip do Cloudflare (trước Supabase) ghi đè nên client không giả được.
function clientIp(headers: Headers): string {
  return headers.get("cf-connecting-ip")?.trim() || headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
}

export async function handle(req: Request, cfg: FormConfig, fetchFn: typeof fetch = fetch): Promise<Response> {
  const origin = req.headers.get("origin");
  const originOk = !origin || cfg.allowedOrigins.includes(origin);
  const headers: Record<string, string> = {
    "access-control-allow-headers": "authorization, apikey, content-type",
    "access-control-allow-methods": "POST, OPTIONS",
    "content-type": "application/json; charset=utf-8",
    "vary": "Origin",
    ...(origin && originOk ? { "access-control-allow-origin": origin } : {}),
  };
  const reply = (status: number, code: string) => new Response(JSON.stringify({ code }), { status, headers });

  if (!originOk) return reply(403, "ORIGIN_NOT_ALLOWED");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return reply(405, "METHOD_NOT_ALLOWED");
  // Thiếu khóa thì từ chối, không bỏ qua captcha
  if (!cfg.turnstileSecret) return reply(503, "CAPTCHA_NOT_CONFIGURED");

  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return reply(413, "TOO_LARGE");
  let body: any;
  try { body = JSON.parse(raw); } catch { return reply(400, "INVALID"); }
  if (typeof body?.form !== "string" || !Object.hasOwn(FORMS, body.form)) return reply(400, "INVALID");
  if (typeof body.payload !== "object" || body.payload === null || Array.isArray(body.payload)) return reply(400, "INVALID");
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
    console.error("[submit-form] siteverify failed:", (err as Error).name);
    return reply(503, "UNAVAILABLE");
  }

  const { table, columns } = FORMS[body.form];
  const row = Object.fromEntries(columns.filter((c) => Object.hasOwn(body.payload, c)).map((c) => [c, body.payload[c]]));
  let res: Response;
  try {
    res = await fetchFn(`${cfg.supabaseUrl}/rest/v1/${table}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        apikey: cfg.serviceRoleKey,
        authorization: `Bearer ${cfg.serviceRoleKey}`,
        prefer: "return=minimal",
        "x-guest-ip": ip,
      },
      body: JSON.stringify(row),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (err) {
    console.error("[submit-form] insert failed:", (err as Error).name);
    return reply(503, "UNAVAILABLE");
  }
  if (res.ok) return reply(201, "OK");
  const detail: any = await res.json().catch(() => ({}));
  console.error("[submit-form] insert rejected:", table, res.status, detail?.code);
  if (res.status === 429) return reply(429, "RATE_LIMIT");
  if (res.status === 413) return reply(413, "TOO_LARGE");
  if (detail?.code === "23505") return reply(409, "23505");
  return reply(res.status >= 500 ? 503 : 400, res.status >= 500 ? "UNAVAILABLE" : "INVALID");
}
