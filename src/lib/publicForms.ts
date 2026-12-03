import { supabase } from "./supabaseClient";

// Có site key: gửi qua Edge Function submit-form (kiểm captcha ở server).
// Chưa có: INSERT thẳng, vẫn bị trigger giới hạn tần suất (public_forms_guard_migration.sql).
export const TURNSTILE_SITE_KEY: string = import.meta.env.VITE_TURNSTILE_SITE_KEY || "";

const TABLES = {
  guest_post: "content_items_guest",
  guest_vlog: "vlog_reviews_guest",
  newsletter: "newsletter_subscribers",
  request: "requests",
  volunteer: "volunteers",
  report: "content_reports",
  place_review: "place_reviews",
  place_submission: "place_submissions",
  citizen_report: "citizen_reports",
} as const;
export type PublicForm = keyof typeof TABLES;

type FormResult = { error: { code: string; message: string } | null };

const MESSAGES: Record<string, string> = {
  RATE_LIMIT: "Bạn gửi quá nhiều lần, vui lòng thử lại sau.",
  CAPTCHA_FAILED: "Xác minh chống spam chưa thành công, vui lòng thử lại.",
  TOO_LARGE: "Nội dung quá dài, vui lòng rút ngắn.",
};
const fail = (code: string, message = "Chưa thể gửi, vui lòng thử lại sau."): FormResult =>
  ({ error: { code, message: MESSAGES[code] || message } });

export async function submitPublicForm(form: PublicForm, payload: Record<string, unknown>, token = ""): Promise<FormResult> {
  if (!TURNSTILE_SITE_KEY) {
    const { error, status } = await supabase.from(TABLES[form]).insert(payload);
    if (!error) return { error: null };
    if (status === 429) return fail("RATE_LIMIT");
    if (status === 413) return fail("TOO_LARGE");
    if (status === 403 && error.message === "captcha required") return fail("CAPTCHA_FAILED");
    return fail(error.code || "UNKNOWN", error.message);
  }
  if (!token) return fail("CAPTCHA_FAILED");
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  try {
    const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/submit-form`, {
      method: "POST",
      headers: { "content-type": "application/json", apikey: key, authorization: `Bearer ${key}` },
      body: JSON.stringify({ form, payload, token }),
    });
    if (res.ok) return { error: null };
    const { code } = await res.json().catch(() => ({ code: "UNKNOWN" }));
    return fail(code || "UNKNOWN");
  } catch {
    return fail("NETWORK");
  }
}
