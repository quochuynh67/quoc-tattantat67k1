-- Migration: Sổ mùa vụ (của từng người dùng) + cảnh báo nông nghiệp (khuyến nông nhập tay).
-- Chạy SAU roles_rls_migration.sql (dùng public.profiles và public.has_role). Chạy lại được nhiều lần.
BEGIN;

-- 1. Role mới "extension" (cán bộ khuyến nông): chỉ được quản lý cảnh báo nông nghiệp.
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('user', 'trader', 'admin', 'extension'));

-- 2. Vụ mùa của người dùng
CREATE TABLE IF NOT EXISTS public.farm_seasons (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name        text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  crop_key    text NOT NULL CHECK (char_length(crop_key) BETWEEN 1 AND 40),
  area        numeric(12, 2) CHECK (area IS NULL OR area >= 0),
  area_unit   text NOT NULL DEFAULT 'công' CHECK (char_length(area_unit) <= 20),
  start_date  date NOT NULL,
  end_date    date CHECK (end_date IS NULL OR end_date >= start_date),
  notes       text CHECK (notes IS NULL OR char_length(notes) <= 2000),
  done_tasks  text[] NOT NULL DEFAULT '{}' CHECK (cardinality(done_tasks) <= 200),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS farm_seasons_user_idx ON public.farm_seasons (user_id, start_date DESC);

-- 3. Chi phí / thu nhập / nhật ký của một vụ
CREATE TABLE IF NOT EXISTS public.farm_entries (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  season_id   uuid NOT NULL REFERENCES public.farm_seasons(id) ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('cost', 'income', 'log')),
  entry_date  date NOT NULL DEFAULT current_date,
  category    text CHECK (category IS NULL OR char_length(category) <= 60),
  description text NOT NULL CHECK (char_length(description) BETWEEN 1 AND 1000),
  amount      numeric(14, 0) CHECK (amount IS NULL OR amount >= 0),
  quantity    numeric(12, 2) CHECK (quantity IS NULL OR quantity >= 0),
  unit        text CHECK (unit IS NULL OR char_length(unit) <= 20),
  created_at  timestamptz NOT NULL DEFAULT now(),
  -- Chi phí và thu nhập phải có số tiền
  CHECK (kind = 'log' OR amount IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS farm_entries_season_idx ON public.farm_entries (season_id, entry_date DESC);
CREATE INDEX IF NOT EXISTS farm_entries_user_idx ON public.farm_entries (user_id);

-- Không cho gắn dòng vào vụ của người khác
CREATE OR REPLACE FUNCTION public.farm_entries_check_owner()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.farm_seasons s WHERE s.id = NEW.season_id AND s.user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'season does not belong to user' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.farm_entries_check_owner() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS farm_entries_check_owner ON public.farm_entries;
CREATE TRIGGER farm_entries_check_owner BEFORE INSERT OR UPDATE ON public.farm_entries
  FOR EACH ROW EXECUTE FUNCTION public.farm_entries_check_owner();

CREATE OR REPLACE FUNCTION public.farm_touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END $$;
DROP TRIGGER IF EXISTS farm_seasons_touch ON public.farm_seasons;
CREATE TRIGGER farm_seasons_touch BEFORE UPDATE ON public.farm_seasons
  FOR EACH ROW EXECUTE FUNCTION public.farm_touch_updated_at();

-- RLS: mỗi người chỉ thấy và sửa dữ liệu của chính mình; khách (anon) không có quyền gì.
ALTER TABLE public.farm_seasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.farm_entries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.farm_seasons, public.farm_entries FROM PUBLIC, anon;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON public.farm_seasons, public.farm_entries FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.farm_seasons, public.farm_entries TO authenticated;
GRANT ALL ON public.farm_seasons, public.farm_entries TO service_role;

DROP POLICY IF EXISTS "Owner can manage" ON public.farm_seasons;
CREATE POLICY "Owner can manage" ON public.farm_seasons FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS "Owner can manage" ON public.farm_entries;
CREATE POLICY "Owner can manage" ON public.farm_entries FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

-- 4. Cảnh báo nông nghiệp: ai cũng đọc bản đã đăng còn hiệu lực; admin/khuyến nông quản lý.
CREATE TABLE IF NOT EXISTS public.agri_alerts (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind        text NOT NULL CHECK (kind IN ('weather', 'pest', 'salinity', 'flood', 'other')),
  severity    text NOT NULL DEFAULT 'warning' CHECK (severity IN ('info', 'warning', 'danger')),
  title       text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 200),
  body        text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 4000),
  crops       text[] NOT NULL DEFAULT '{}' CHECK (cardinality(crops) <= 20),
  area        text CHECK (area IS NULL OR char_length(area) <= 200),
  valid_from  date NOT NULL DEFAULT current_date,
  valid_to    date CHECK (valid_to IS NULL OR valid_to >= valid_from),
  published   boolean NOT NULL DEFAULT false,
  created_by  uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agri_alerts_valid_idx ON public.agri_alerts (published, valid_from DESC);
DROP TRIGGER IF EXISTS agri_alerts_touch ON public.agri_alerts;
CREATE TRIGGER agri_alerts_touch BEFORE UPDATE ON public.agri_alerts
  FOR EACH ROW EXECUTE FUNCTION public.farm_touch_updated_at();

ALTER TABLE public.agri_alerts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.agri_alerts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.agri_alerts TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.agri_alerts TO authenticated;
GRANT ALL ON public.agri_alerts TO service_role;

DROP POLICY IF EXISTS "Public can read live alerts" ON public.agri_alerts;
CREATE POLICY "Public can read live alerts" ON public.agri_alerts FOR SELECT TO anon, authenticated
  USING (published AND valid_from <= current_date AND (valid_to IS NULL OR valid_to >= current_date));
DROP POLICY IF EXISTS "Extension can manage" ON public.agri_alerts;
CREATE POLICY "Extension can manage" ON public.agri_alerts FOR ALL TO authenticated
  USING ((SELECT public.has_role(ARRAY['admin', 'extension'])))
  WITH CHECK ((SELECT public.has_role(ARRAY['admin', 'extension'])));

COMMIT;

-- Gán quyền khuyến nông cho một tài khoản (chạy tay, thay email/SĐT):
-- INSERT INTO public.profiles (user_id, role)
--   SELECT id, 'extension' FROM auth.users WHERE email = 'khuyennong@example.com'
--   ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role;
