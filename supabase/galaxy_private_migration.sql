-- Migration: dữ liệu Galaxy (kỷ niệm riêng) chỉ admin đọc và ghi
-- Chạy SAU roles_rls_migration.sql (cần public.is_admin()). Chạy lại được nhiều lần.
-- Policy RESTRICTIVE được AND với mọi policy khác, kể cả policy tạo tay trên dashboard.
BEGIN;

DO $$
BEGIN
  IF to_regprocedure('public.is_admin()') IS NULL THEN
    RAISE EXCEPTION 'Thiếu public.is_admin(): chạy roles_rls_migration.sql trước';
  END IF;
END $$;

-- 1. Dòng 'galaxy' của site_settings; các dòng khác vẫn đọc công khai
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Only admin galaxy row" ON public.site_settings;
CREATE POLICY "Only admin galaxy row" ON public.site_settings AS RESTRICTIVE FOR ALL
  USING (row_key <> 'galaxy' OR (SELECT public.is_admin()))
  WITH CHECK (row_key <> 'galaxy' OR (SELECT public.is_admin()));

-- 2. Ảnh Galaxy: chỉ admin tải lên, sửa, xóa, liệt kê.
-- Bucket là public nên ai biết sẵn URL ảnh vẫn mở được.
DROP POLICY IF EXISTS "Only admin galaxy assets" ON storage.objects;
CREATE POLICY "Only admin galaxy assets" ON storage.objects AS RESTRICTIVE FOR ALL
  USING (bucket_id IS DISTINCT FROM 'galaxy-feature-assets' OR (SELECT public.is_admin()))
  WITH CHECK (bucket_id IS DISTINCT FROM 'galaxy-feature-assets' OR (SELECT public.is_admin()));

COMMIT;
