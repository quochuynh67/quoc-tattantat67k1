-- Migration: phân quyền theo role (admin / trader) cho /admin và /trading
-- Chạy SAU mọi file schema/migration khác. Chạy lại được nhiều lần.
-- Ngay sau khi chạy phải gán role cho tài khoản thật (xem supabase/README.md),
-- nếu không sẽ không ai vào được /admin và /trading.
BEGIN;

-- 1. Bảng role. Không có dòng = không có quyền.
CREATE TABLE IF NOT EXISTS public.profiles (
  user_id    uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role       text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'trader', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
-- Client chỉ được đọc dòng của chính mình; gán role bằng SQL Editor / service_role.
REVOKE ALL ON public.profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

DROP POLICY IF EXISTS "Users can read own profile" ON public.profiles;
CREATE POLICY "Users can read own profile" ON public.profiles
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

-- 2. Kiểm tra role của người gọi (chỉ trả lời về chính auth.uid())
CREATE OR REPLACE FUNCTION public.has_role(p_roles text[])
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid() AND p.role = ANY (p_roles)
  );
$$;
REVOKE ALL ON FUNCTION public.has_role(text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_role(text[]) TO anon, authenticated, service_role;

-- Dạng rút gọn, dùng trong policy của requests_admin_lockdown_migration.sql
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$ SELECT public.has_role(ARRAY['admin']); $$;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated, service_role;

-- 3. Nội dung: ai cũng đọc (theo policy sẵn có), chỉ admin ghi/xóa.
-- Policy RESTRICTIVE được AND với mọi policy khác, nên vẫn chặn cả những policy
-- tạo tay trên dashboard hoặc do chạy lại migration cũ.
DO $$
DECLARE
  t   text;
  cmd text;
BEGIN
  FOREACH t IN ARRAY ARRAY['content_sections', 'content_items', 'vlog_reviews', 'vlog_locations', 'vlog_categories'] LOOP
    CONTINUE WHEN to_regclass('public.' || t) IS NULL;

    -- Đang tắt RLS: giữ nguyên quyền đọc công khai trước khi bật
    IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = to_regclass('public.' || t)) THEN
      EXECUTE format('DROP POLICY IF EXISTS "Public can read (was no RLS)" ON public.%I', t);
      EXECUTE format('CREATE POLICY "Public can read (was no RLS)" ON public.%I FOR SELECT USING (true)', t);
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    END IF;

    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'Authenticated can manage ' || t, t);
    EXECUTE format('DROP POLICY IF EXISTS "Admin can manage" ON public.%I', t);
    EXECUTE format('CREATE POLICY "Admin can manage" ON public.%I FOR ALL TO authenticated '
      'USING ((SELECT public.has_role(ARRAY[''admin'']))) WITH CHECK ((SELECT public.has_role(ARRAY[''admin''])))', t);

    FOREACH cmd IN ARRAY ARRAY['INSERT', 'UPDATE', 'DELETE'] LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'Only admin ' || lower(cmd), t);
      EXECUTE format('CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR %s %s', 'Only admin ' || lower(cmd), t, cmd,
        CASE cmd WHEN 'INSERT' THEN 'WITH CHECK' ELSE 'USING' END || ' ((SELECT public.has_role(ARRAY[''admin''])))');
    END LOOP;
    EXECUTE format('REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.%I FROM PUBLIC, anon', t);
    EXECUTE format('REVOKE TRUNCATE ON public.%I FROM authenticated', t);
  END LOOP;
END $$;

-- 4. Bài khách gửi: ai cũng gửi được, chỉ admin đọc/sửa/xóa (có SĐT người gửi).
DO $$
DECLARE
  t   text;
  cmd text;
BEGIN
  FOREACH t IN ARRAY ARRAY['content_items_guest', 'vlog_reviews_guest'] LOOP
    CONTINUE WHEN to_regclass('public.' || t) IS NULL;
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);

    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'Authenticated can manage ' || t, t);
    EXECUTE format('DROP POLICY IF EXISTS "Admin can manage" ON public.%I', t);
    EXECUTE format('CREATE POLICY "Admin can manage" ON public.%I FOR ALL TO authenticated '
      'USING ((SELECT public.has_role(ARRAY[''admin'']))) WITH CHECK ((SELECT public.has_role(ARRAY[''admin''])))', t);

    -- Tài khoản đã đăng nhập (trader, user) vẫn gửi bài được như khách
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'Guest can submit to ' || t, t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT TO anon, authenticated '
      'WITH CHECK (uploader_phone IS NOT NULL AND uploader_phone != '''')', 'Guest can submit to ' || t, t);

    FOREACH cmd IN ARRAY ARRAY['SELECT', 'UPDATE', 'DELETE'] LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'Only admin ' || lower(cmd), t);
      EXECUTE format('CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR %s USING ((SELECT public.has_role(ARRAY[''admin''])))',
        'Only admin ' || lower(cmd), t, cmd);
    END LOOP;
    EXECUTE format('REVOKE SELECT, UPDATE, DELETE, TRUNCATE ON public.%I FROM PUBLIC, anon', t);
    EXECUTE format('REVOKE TRUNCATE ON public.%I FROM authenticated', t);
  END LOOP;
END $$;

-- 5. Trading: giữ policy "chỉ dòng của mình" sẵn có, thêm điều kiện role trader/admin.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['trading_farmers', 'trading_customers', 'trading_purchases', 'trading_sales', 'trading_products'] LOOP
    CONTINUE WHEN to_regclass('public.' || t) IS NULL;

    -- Đang tắt RLS (trading_products tạo tay trên dashboard): đọc chung, ghi dòng của mình
    IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = to_regclass('public.' || t)) THEN
      EXECUTE format('DROP POLICY IF EXISTS "Trader can read" ON public.%I', t);
      EXECUTE format('CREATE POLICY "Trader can read" ON public.%I FOR SELECT TO authenticated USING (true)', t);
      EXECUTE format('DROP POLICY IF EXISTS "Trader can manage own rows" ON public.%I', t);
      EXECUTE format('CREATE POLICY "Trader can manage own rows" ON public.%I FOR ALL TO authenticated '
        'USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()))', t);
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    END IF;

    EXECUTE format('DROP POLICY IF EXISTS "Only trader or admin" ON public.%I', t);
    EXECUTE format('CREATE POLICY "Only trader or admin" ON public.%I AS RESTRICTIVE FOR ALL '
      'USING ((SELECT public.has_role(ARRAY[''trader'', ''admin'']))) '
      'WITH CHECK ((SELECT public.has_role(ARRAY[''trader'', ''admin''])))', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon', t);
    EXECUTE format('REVOKE TRUNCATE ON public.%I FROM authenticated', t);
  END LOOP;
END $$;

COMMIT;
