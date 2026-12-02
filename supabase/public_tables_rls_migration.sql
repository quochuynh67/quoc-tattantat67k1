-- Migration: khóa ghi công khai trên site_settings, ai_agents, vlog_categories
-- Mọi người vẫn đọc được; chỉ tài khoản đăng nhập (trang admin) ghi được.
-- Bộ đếm lượt xem dùng increment_visitor_count (security definer) nên không bị ảnh hưởng.
BEGIN;

ALTER TABLE public.site_settings   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_agents       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vlog_categories ENABLE ROW LEVEL SECURITY;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.site_settings, public.ai_agents, public.vlog_categories FROM PUBLIC, anon;

DROP POLICY IF EXISTS "Public can read site settings" ON public.site_settings;
CREATE POLICY "Public can read site settings" ON public.site_settings FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public can read ai agents" ON public.ai_agents;
CREATE POLICY "Public can read ai agents" ON public.ai_agents FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public can read vlog categories" ON public.vlog_categories;
CREATE POLICY "Public can read vlog categories" ON public.vlog_categories FOR SELECT USING (true);

DROP POLICY IF EXISTS "Authenticated can manage site_settings" ON public.site_settings;
CREATE POLICY "Authenticated can manage site_settings" ON public.site_settings
  FOR ALL TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Authenticated can manage ai_agents" ON public.ai_agents;
CREATE POLICY "Authenticated can manage ai_agents" ON public.ai_agents
  FOR ALL TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Authenticated can manage vlog_categories" ON public.vlog_categories;
CREATE POLICY "Authenticated can manage vlog_categories" ON public.vlog_categories
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

COMMIT;
