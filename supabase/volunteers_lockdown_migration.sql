-- Migration: volunteers (tên, SĐT) public chỉ INSERT; đọc/sửa/xóa chỉ admin
-- Chạy SAU roles_rls_migration.sql và SAU MỖI LẦN chạy schema.sql (tạo lại policy công khai).
-- Chưa có bảng thì migration không làm gì: phải chạy lại ngay khi tạo bảng.
BEGIN;

DO $$
DECLARE cmd text;
BEGIN
  IF to_regprocedure('public.is_admin()') IS NULL THEN
    RAISE EXCEPTION 'Thiếu public.is_admin(): chạy roles_rls_migration.sql trước';
  END IF;
  IF to_regclass('public.volunteers') IS NULL THEN
    RAISE NOTICE 'Chưa có bảng volunteers: bỏ qua, chạy lại sau khi tạo bảng';
    RETURN;
  END IF;

  ALTER TABLE public.volunteers ENABLE ROW LEVEL SECURITY;
  REVOKE SELECT, UPDATE, DELETE, TRUNCATE ON public.volunteers FROM PUBLIC, anon;
  REVOKE TRUNCATE ON public.volunteers FROM authenticated;
  DROP POLICY IF EXISTS "Public can read volunteers" ON public.volunteers;
  DROP POLICY IF EXISTS "Admin can manage" ON public.volunteers;
  CREATE POLICY "Admin can manage" ON public.volunteers FOR ALL TO authenticated
    USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));

  FOREACH cmd IN ARRAY ARRAY['SELECT', 'UPDATE', 'DELETE'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.volunteers', 'Only admin ' || lower(cmd));
    EXECUTE format('CREATE POLICY %I ON public.volunteers AS RESTRICTIVE FOR %s USING ((SELECT public.is_admin()))',
      'Only admin ' || lower(cmd), cmd);
  END LOOP;

  -- Trang công khai (#19) chỉ đọc view này: không tên, không SĐT, không mô tả tự do
  CREATE OR REPLACE VIEW public.volunteers_public AS
    SELECT id, request_id, support_type, created_at FROM public.volunteers;
  REVOKE ALL ON public.volunteers_public FROM PUBLIC, anon, authenticated;
  GRANT SELECT ON public.volunteers_public TO anon, authenticated;
END $$;

COMMIT;
