-- Migration: Storage vlogs-posts, vlogs-posts-guest chỉ admin sửa/xóa/liệt kê;
-- trading chỉ trader/admin, và chỉ file của mình.
-- Chạy SAU roles_rls_migration.sql; chạy lại sau guest_bucket_migration.sql hoặc guest_submit_migration.sql.
-- Policy RESTRICTIVE chặn cả policy tạo tay. vlogs-posts là public (ai biết URL xem được);
-- vlogs-posts-guest private từ guest_bucket_private_migration.sql.
BEGIN;

DO $$
DECLARE
  cmd text;
  cond text;
BEGIN
  IF to_regprocedure('public.is_admin()') IS NULL THEN
    RAISE EXCEPTION 'Thiếu public.is_admin(): chạy roles_rls_migration.sql trước';
  END IF;

  -- 1. vlogs-posts: mọi thao tác chỉ admin
  -- 2. vlogs-posts-guest: khách chỉ INSERT, còn lại chỉ admin
  -- 3. trading: trader/admin; trader chỉ đụng file của mình
  FOREACH cmd IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
    cond := '(bucket_id IS DISTINCT FROM ''vlogs-posts'' OR (SELECT public.is_admin()))';
    IF cmd <> 'INSERT' THEN
      cond := cond || ' AND (bucket_id IS DISTINCT FROM ''vlogs-posts-guest'' OR (SELECT public.is_admin()))';
    END IF;
    cond := cond || ' AND (bucket_id IS DISTINCT FROM ''trading'' OR (SELECT public.is_admin())'
      || ' OR ((SELECT public.has_role(ARRAY[''trader''])) AND owner_id = (SELECT auth.uid())::text))';

    EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', 'App buckets ' || lower(cmd));
    EXECUTE format('CREATE POLICY %I ON storage.objects AS RESTRICTIVE FOR %s %s %s',
      'App buckets ' || lower(cmd), cmd,
      CASE WHEN cmd = 'INSERT' THEN '' ELSE 'USING (' || cond || ')' END,
      CASE WHEN cmd IN ('INSERT', 'UPDATE') THEN 'WITH CHECK (' || cond || ')' ELSE '' END);
  END LOOP;
END $$;

-- Policy cho phép, thay các policy "mọi authenticated" và public SELECT
DROP POLICY IF EXISTS "Authenticated can manage vlogs-posts" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated can manage vlogs-posts-guest" ON storage.objects;
DROP POLICY IF EXISTS "vlogs-posts: upload to videos/" ON storage.objects;
DROP POLICY IF EXISTS "Public can read vlogs-posts files" ON storage.objects;
DROP POLICY IF EXISTS "Guest can upload post images" ON storage.objects;
DROP POLICY IF EXISTS "Public can read vlogs-posts-guest" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload trading images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete trading images" ON storage.objects;
DROP POLICY IF EXISTS "Public can view trading images" ON storage.objects;

DROP POLICY IF EXISTS "Admin can manage vlog buckets" ON storage.objects;
CREATE POLICY "Admin can manage vlog buckets" ON storage.objects FOR ALL TO authenticated
  USING (bucket_id IN ('vlogs-posts', 'vlogs-posts-guest') AND (SELECT public.is_admin()))
  WITH CHECK (bucket_id IN ('vlogs-posts', 'vlogs-posts-guest') AND (SELECT public.is_admin()));

DROP POLICY IF EXISTS "Guest can upload to vlogs-posts-guest" ON storage.objects;
CREATE POLICY "Guest can upload to vlogs-posts-guest" ON storage.objects FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'vlogs-posts-guest');

DROP POLICY IF EXISTS "Trader can manage own trading images" ON storage.objects;
CREATE POLICY "Trader can manage own trading images" ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'trading')
  WITH CHECK (bucket_id = 'trading');

COMMIT;
