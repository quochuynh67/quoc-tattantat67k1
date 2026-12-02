-- Migration: site_settings và ai_agents chỉ admin ghi; đọc công khai giữ nguyên
-- Chạy SAU roles_rls_migration.sql; chạy lại sau public_tables_rls_migration.sql.
BEGIN;

DO $$
DECLARE
  t text;
  cmd text;
BEGIN
  IF to_regprocedure('public.is_admin()') IS NULL THEN
    RAISE EXCEPTION 'Thiếu public.is_admin(): chạy roles_rls_migration.sql trước';
  END IF;

  FOREACH t IN ARRAY ARRAY['site_settings', 'ai_agents'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.%I FROM PUBLIC, anon', t);
    EXECUTE format('REVOKE TRUNCATE ON public.%I FROM authenticated', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'Authenticated can manage ' || t, t);
    EXECUTE format('DROP POLICY IF EXISTS "Admin can manage" ON public.%I', t);
    EXECUTE format('CREATE POLICY "Admin can manage" ON public.%I FOR ALL TO authenticated '
      'USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()))', t);

    -- RESTRICTIVE chặn cả policy tạo tay và policy của migration cũ
    FOREACH cmd IN ARRAY ARRAY['INSERT', 'UPDATE', 'DELETE'] LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'Only admin ' || lower(cmd), t);
      EXECUTE format('CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR %s %s ((SELECT public.is_admin()))',
        'Only admin ' || lower(cmd), t, cmd, CASE WHEN cmd = 'INSERT' THEN 'WITH CHECK' ELSE 'USING' END);
    END LOOP;
  END LOOP;
END $$;

COMMIT;
