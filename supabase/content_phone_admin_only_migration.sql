-- Migration (bước 2/2): trader và user (role authenticated) không đọc được uploader_phone.
-- Quyền cột không phân biệt admin với trader (cùng role authenticated), nên thu hồi cột
-- với authenticated; admin đọc qua admin_content_items() / admin_vlog_reviews().
-- Chạy SAU content_admin_read_migration.sql VÀ SAU KHI deploy frontend admin không còn
-- select * trên hai bảng này (select * của authenticated sẽ lỗi 42501).
-- Ghi (insert/update/upsert) uploader_phone của admin không đổi. get_public_contributors
-- là security definer nên giữ nguyên kết quả.
-- Chạy lại được; chạy lại sau khi thêm cột mới (cùng lúc với content_privacy_migration.sql).
BEGIN;

DO $$
DECLARE
  t text;
  cols text;
BEGIN
  IF to_regprocedure('public.admin_content_items()') IS NULL
     OR to_regprocedure('public.admin_vlog_reviews()') IS NULL THEN
    RAISE EXCEPTION 'Thiếu RPC admin: chạy content_admin_read_migration.sql trước';
  END IF;

  FOREACH t IN ARRAY ARRAY['content_items', 'vlog_reviews'] LOOP
    SELECT string_agg(quote_ident(attname), ', ') INTO cols
    FROM pg_attribute
    WHERE attrelid = format('public.%I', t)::regclass
      AND attnum > 0 AND NOT attisdropped AND attname <> 'uploader_phone';
    EXECUTE format('REVOKE SELECT ON public.%I FROM authenticated', t);
    EXECUTE format('REVOKE SELECT (uploader_phone) ON public.%I FROM authenticated', t);
    EXECUTE format('GRANT SELECT (%s) ON public.%I TO authenticated', cols, t);
  END LOOP;
END $$;

COMMIT;
