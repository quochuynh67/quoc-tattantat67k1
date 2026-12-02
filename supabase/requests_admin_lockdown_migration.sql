-- Migration: bỏ mật khẩu xóa admin, khóa requests và storage request-photos
-- Chạy SAU roles_rls_migration.sql (tạo public.profiles + public.is_admin()).
-- Chạy lại sau mỗi lần chạy schema.sql (schema.sql tạo lại các policy công khai).
BEGIN;

DO $$
BEGIN
  IF to_regprocedure('public.is_admin()') IS NULL THEN
    RAISE EXCEPTION 'Thiếu public.is_admin(): chạy roles_rls_migration.sql trước';
  END IF;
END $$;

-- 1. admin_settings: không ai đọc qua API; quyền xóa dựa vào role, không dùng mật khẩu
DROP POLICY IF EXISTS "Public can read admin setting values" ON public.admin_settings;
ALTER TABLE public.admin_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_settings FROM PUBLIC, anon, authenticated;
DELETE FROM public.admin_settings WHERE row_key = 'admin_delete_password';

-- 2. requests: public chỉ INSERT; đọc/sửa/xóa chỉ admin
ALTER TABLE public.requests ENABLE ROW LEVEL SECURITY;
REVOKE SELECT, UPDATE, DELETE, TRUNCATE ON public.requests FROM PUBLIC, anon;
DROP POLICY IF EXISTS "Public can read requests" ON public.requests;
DROP POLICY IF EXISTS "Public can update request images" ON public.requests;
DROP POLICY IF EXISTS "Admin can read requests" ON public.requests;
CREATE POLICY "Admin can read requests" ON public.requests
  FOR SELECT TO authenticated USING (public.is_admin());
DROP POLICY IF EXISTS "Admin can update requests" ON public.requests;
CREATE POLICY "Admin can update requests" ON public.requests
  FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admin can delete requests" ON public.requests;
CREATE POLICY "Admin can delete requests" ON public.requests
  FOR DELETE TO authenticated USING (public.is_admin());

-- Trigger đếm tình nguyện viên trước đây dựa vào quyền UPDATE công khai
CREATE OR REPLACE FUNCTION public.increment_request_volunteers()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.requests
  SET volunteers_count = volunteers_count + 1
  WHERE id = NEW.request_id;
  RETURN NEW;
END;
$$;

-- 3. Storage request-photos: public chỉ upload; liệt kê/xóa chỉ admin.
-- Bucket public nên ảnh vẫn xem được qua public URL.
DROP POLICY IF EXISTS "Public can read request photos" ON storage.objects;
DROP POLICY IF EXISTS "Public can delete request photos" ON storage.objects;
DROP POLICY IF EXISTS "Admin can read request photos" ON storage.objects;
CREATE POLICY "Admin can read request photos" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'request-photos' AND public.is_admin());
DROP POLICY IF EXISTS "Admin can delete request photos" ON storage.objects;
CREATE POLICY "Admin can delete request photos" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'request-photos' AND public.is_admin());

COMMIT;
