-- Migration (bước 1/2): admin đọc bài/vlog đủ cột, kể cả uploader_phone, qua RPC.
-- Chỉ thêm hàm, an toàn chạy TRƯỚC khi deploy frontend dùng các RPC này.
-- Bước 2 (content_phone_admin_only_migration.sql) thu hồi uploader_phone khỏi role
-- authenticated: trader và user không đọc được nữa, nên admin phải đọc qua đây.
-- SETOF bảng nên cột mới tự có mặt; PostgREST lọc, sắp xếp và nhúng (vlog_locations) được.
-- Chạy lại được nhiều lần.
BEGIN;

DO $$
BEGIN
  IF to_regprocedure('public.is_admin()') IS NULL THEN
    RAISE EXCEPTION 'Thiếu public.is_admin(): chạy roles_rls_migration.sql trước';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.admin_content_items()
RETURNS SETOF public.content_items
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Chỉ admin được đọc dữ liệu này' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT * FROM public.content_items;
END $$;

CREATE OR REPLACE FUNCTION public.admin_vlog_reviews()
RETURNS SETOF public.vlog_reviews
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Chỉ admin được đọc dữ liệu này' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT * FROM public.vlog_reviews;
END $$;

REVOKE ALL ON FUNCTION public.admin_content_items() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_vlog_reviews() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_content_items() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_vlog_reviews() TO authenticated;

COMMIT;
