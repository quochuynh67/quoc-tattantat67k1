-- Migration: anon chỉ đọc bài/vlog/mục đã công bố, không đọc được uploader_phone
-- Chạy SAU roles_rls_migration.sql (cần public.is_admin()) và SAU KHI deploy frontend
-- không còn select * từ phía khách (select * của anon trên hai bảng này sẽ lỗi 42501).
-- Chạy lại được; chạy lại sau khi thêm cột mới, nếu không anon không đọc được cột đó.
BEGIN;

DO $$
DECLARE
  t text;
  cols text;
BEGIN
  IF to_regprocedure('public.is_admin()') IS NULL THEN
    RAISE EXCEPTION 'Thiếu public.is_admin(): chạy roles_rls_migration.sql trước';
  END IF;

  -- 1. Ẩn cột uploader_phone với anon
  FOREACH t IN ARRAY ARRAY['content_items', 'vlog_reviews'] LOOP
    SELECT string_agg(quote_ident(attname), ', ') INTO cols
    FROM pg_attribute
    WHERE attrelid = format('public.%I', t)::regclass
      AND attnum > 0 AND NOT attisdropped AND attname <> 'uploader_phone';
    EXECUTE format('REVOKE SELECT ON public.%I FROM PUBLIC, anon', t);
    EXECUTE format('REVOKE SELECT (uploader_phone) ON public.%I FROM PUBLIC, anon', t);
    EXECUTE format('GRANT SELECT (%s) ON public.%I TO anon', cols, t);
  END LOOP;
END $$;

-- 2. Chỉ dòng đã công bố. RESTRICTIVE nên chặn cả policy "Allow public read" tạo tay.
ALTER TABLE public.content_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Only admin reads unpublished" ON public.content_items;
CREATE POLICY "Only admin reads unpublished" ON public.content_items AS RESTRICTIVE FOR SELECT
  USING ((is_published IS TRUE AND hide IS NOT TRUE) OR (SELECT public.is_admin()));

ALTER TABLE public.vlog_reviews ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Only admin reads unpublished" ON public.vlog_reviews;
CREATE POLICY "Only admin reads unpublished" ON public.vlog_reviews AS RESTRICTIVE FOR SELECT
  USING (is_published IS TRUE OR (SELECT public.is_admin()));

ALTER TABLE public.content_sections ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Only admin reads inactive" ON public.content_sections;
CREATE POLICY "Only admin reads inactive" ON public.content_sections AS RESTRICTIVE FOR SELECT
  USING (is_active IS TRUE OR (SELECT public.is_admin()));

COMMIT;
