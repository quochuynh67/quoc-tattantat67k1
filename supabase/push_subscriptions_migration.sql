-- #22 Web Push cho thông báo khẩn (bão, cắt điện). Chạy MỘT lần trên prod khi đã có khóa VAPID.
-- Đăng ký chỉ ghi qua Edge Function web-push (service role); anon/authenticated KHÔNG đọc/ghi trực tiếp
-- (endpoint là định danh trình duyệt của người dân, không công khai).
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  endpoint    text NOT NULL UNIQUE CHECK (endpoint LIKE 'https://%' AND length(endpoint) <= 1000),
  p256dh      text NOT NULL CHECK (length(p256dh) <= 200),
  auth        text NOT NULL CHECK (length(auth) <= 100),
  created_at  timestamptz NOT NULL DEFAULT now(),
  last_ok_at  timestamptz
);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_subscriptions FROM anon, authenticated;
-- Không tạo policy nào: chỉ service_role (bỏ qua RLS) dùng được bảng này.

-- Nhật ký gửi để admin biết đã gửi gì, lúc nào (không chứa endpoint)
CREATE TABLE IF NOT EXISTS public.push_broadcasts (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title       text NOT NULL,
  body        text NOT NULL,
  url         text,
  sent        int NOT NULL DEFAULT 0,
  removed     int NOT NULL DEFAULT 0,
  failed      int NOT NULL DEFAULT 0,
  created_by  uuid,
  created_at  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.push_broadcasts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_broadcasts FROM anon, authenticated;
GRANT SELECT ON public.push_broadcasts TO authenticated;
DROP POLICY IF EXISTS push_broadcasts_admin_read ON public.push_broadcasts;
CREATE POLICY push_broadcasts_admin_read ON public.push_broadcasts FOR SELECT TO authenticated USING (public.is_admin());

-- Kiểm sau khi chạy (anon phải bị từ chối):
--   curl "$SUPABASE_URL/rest/v1/push_subscriptions?select=id" -H "apikey: $ANON" -H "Authorization: Bearer $ANON"  → 401/42501
