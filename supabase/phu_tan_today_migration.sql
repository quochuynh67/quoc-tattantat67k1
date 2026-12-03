-- Migration: "Phú Tân hôm nay" – giá nông sản, thông báo chính quyền, sự kiện địa phương.
-- Chạy SAU roles_rls_migration.sql (dùng public.has_role). Chạy lại được nhiều lần.
-- Khách (anon) chỉ ĐỌC bản đã đăng; chỉ admin được thêm/sửa/xóa.
-- Cột is_sample = true: dữ liệu mẫu, giao diện ghi rõ "Dữ liệu mẫu" (chưa có từ UBND).
BEGIN;

CREATE OR REPLACE FUNCTION public.today_touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END $$;

-- 1. Giá nông sản theo ngày (một dòng / mặt hàng / ngày / nơi)
CREATE TABLE IF NOT EXISTS public.commodity_prices (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  commodity   text NOT NULL CHECK (commodity ~ '^[a-z0-9-]{2,40}$'),
  name        text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 80),
  unit        text NOT NULL DEFAULT 'đ/kg' CHECK (char_length(unit) BETWEEN 1 AND 20),
  price       numeric(14, 0) NOT NULL CHECK (price >= 0),
  price_max   numeric(14, 0) CHECK (price_max IS NULL OR price_max >= price),
  market      text NOT NULL DEFAULT 'Phú Tân' CHECK (char_length(market) BETWEEN 1 AND 80),
  price_date  date NOT NULL DEFAULT current_date,
  source      text CHECK (source IS NULL OR char_length(source) <= 200),
  is_sample   boolean NOT NULL DEFAULT false,
  created_by  uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (commodity, market, price_date)
);
CREATE INDEX IF NOT EXISTS commodity_prices_date_idx ON public.commodity_prices (price_date DESC, commodity);
DROP TRIGGER IF EXISTS commodity_prices_touch ON public.commodity_prices;
CREATE TRIGGER commodity_prices_touch BEFORE UPDATE ON public.commodity_prices
  FOR EACH ROW EXECUTE FUNCTION public.today_touch_updated_at();

-- 2. Thông báo chính quyền (cắt điện/nước, họp dân, tiêm chủng, triều cường…)
CREATE TABLE IF NOT EXISTS public.gov_notices (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category    text NOT NULL CHECK (category IN ('power', 'water', 'meeting', 'health', 'flood', 'other')),
  title       text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 200),
  body        text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 4000),
  area        text CHECK (area IS NULL OR char_length(area) <= 200),
  issuer      text CHECK (issuer IS NULL OR char_length(issuer) <= 120),
  pinned      boolean NOT NULL DEFAULT false,
  valid_from  timestamptz NOT NULL DEFAULT now(),
  valid_to    timestamptz CHECK (valid_to IS NULL OR valid_to > valid_from),
  published   boolean NOT NULL DEFAULT true,
  is_sample   boolean NOT NULL DEFAULT false,
  created_by  uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS gov_notices_live_idx ON public.gov_notices (published, pinned DESC, valid_from DESC);
DROP TRIGGER IF EXISTS gov_notices_touch ON public.gov_notices;
CREATE TRIGGER gov_notices_touch BEFORE UPDATE ON public.gov_notices
  FOR EACH ROW EXECUTE FUNCTION public.today_touch_updated_at();

-- 3. Sự kiện / lễ hội địa phương
CREATE TABLE IF NOT EXISTS public.local_events (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title       text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 200),
  description text CHECK (description IS NULL OR char_length(description) <= 4000),
  location    text CHECK (location IS NULL OR char_length(location) <= 200),
  category    text NOT NULL DEFAULT 'community' CHECK (category IN ('festival', 'community', 'market', 'sport', 'religion', 'other')),
  starts_at   timestamptz NOT NULL,
  ends_at     timestamptz CHECK (ends_at IS NULL OR ends_at >= starts_at),
  all_day     boolean NOT NULL DEFAULT false,
  published   boolean NOT NULL DEFAULT true,
  is_sample   boolean NOT NULL DEFAULT false,
  created_by  uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS local_events_start_idx ON public.local_events (published, starts_at);
DROP TRIGGER IF EXISTS local_events_touch ON public.local_events;
CREATE TRIGGER local_events_touch BEFORE UPDATE ON public.local_events
  FOR EACH ROW EXECUTE FUNCTION public.today_touch_updated_at();

-- 4. Quyền: ai cũng đọc bản đã đăng; chỉ admin ghi.
ALTER TABLE public.commodity_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gov_notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.local_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.commodity_prices, public.gov_notices, public.local_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.commodity_prices, public.gov_notices, public.local_events TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.commodity_prices, public.gov_notices, public.local_events TO authenticated;
GRANT ALL ON public.commodity_prices, public.gov_notices, public.local_events TO service_role;

DROP POLICY IF EXISTS "Public can read prices" ON public.commodity_prices;
CREATE POLICY "Public can read prices" ON public.commodity_prices FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public can read live notices" ON public.gov_notices;
CREATE POLICY "Public can read live notices" ON public.gov_notices FOR SELECT TO anon, authenticated
  USING (published AND valid_from <= now() AND (valid_to IS NULL OR valid_to >= now()));

DROP POLICY IF EXISTS "Public can read published events" ON public.local_events;
CREATE POLICY "Public can read published events" ON public.local_events FOR SELECT TO anon, authenticated
  USING (published);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['commodity_prices', 'gov_notices', 'local_events'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Admin can manage" ON public.%I', t);
    EXECUTE format('CREATE POLICY "Admin can manage" ON public.%I FOR ALL TO authenticated '
      'USING ((SELECT public.has_role(ARRAY[''admin'']))) WITH CHECK ((SELECT public.has_role(ARRAY[''admin''])))', t);
  END LOOP;
END $$;

-- 5. Dữ liệu MẪU (is_sample = true) để trang không trống khi chưa có số liệu từ UBND.
--    Admin xóa hoặc thay bằng số liệu thật; giao diện luôn gắn nhãn "Dữ liệu mẫu".
INSERT INTO public.commodity_prices (commodity, name, unit, price, price_max, market, price_date, source, is_sample)
SELECT c.commodity, c.name, c.unit,
       round((c.base * (1 + 0.04 * sin(d.n / 4.0)))::numeric, -2),
       round((c.base * (1 + 0.04 * sin(d.n / 4.0)) * 1.06)::numeric, -2),
       'Phú Tân', current_date - d.n, 'Dữ liệu mẫu – chưa có nguồn chính thức', true
FROM (VALUES
  ('lua-ir504', 'Lúa IR 50404 (tươi)', 'đ/kg', 6500),
  ('lua-om18',  'Lúa OM 18 (tươi)',    'đ/kg', 7200),
  ('ca-tra',    'Cá tra thịt',          'đ/kg', 27000),
  ('xoai-cat',  'Xoài cát Hòa Lộc',     'đ/kg', 38000),
  ('nep',       'Nếp tươi',             'đ/kg', 7600)
) AS c(commodity, name, unit, base)
CROSS JOIN generate_series(0, 29) AS d(n)
WHERE NOT EXISTS (SELECT 1 FROM public.commodity_prices WHERE is_sample = false)
ON CONFLICT (commodity, market, price_date) DO NOTHING;

INSERT INTO public.gov_notices (category, title, body, area, issuer, pinned, valid_from, valid_to, is_sample)
SELECT * FROM (VALUES
  ('power', 'Tạm ngưng cấp điện để bảo trì lưới (mẫu)',
   'Ví dụ cách hiển thị thông báo cắt điện: thời gian, khu vực, đơn vị thực hiện. Đây là dữ liệu mẫu.',
   'Ấp Phú Hữu', 'Điện lực (mẫu)', true, now() - interval '1 hour', now() + interval '3 days', true),
  ('meeting', 'Họp dân lấy ý kiến tuyến đường liên ấp (mẫu)',
   'Ví dụ thông báo họp dân. Thời gian, địa điểm sẽ do UBND xã đăng chính thức.',
   'Nhà văn hóa ấp', 'UBND xã (mẫu)', false, now() - interval '1 hour', now() + interval '7 days', true),
  ('health', 'Tiêm chủng mở rộng cho trẻ dưới 5 tuổi (mẫu)',
   'Ví dụ thông báo tiêm chủng. Mang theo sổ tiêm chủng và thẻ BHYT của trẻ.',
   'Trạm y tế xã', 'Trạm y tế (mẫu)', false, now() - interval '1 hour', now() + interval '10 days', true)
) AS v(category, title, body, area, issuer, pinned, valid_from, valid_to, is_sample)
WHERE NOT EXISTS (SELECT 1 FROM public.gov_notices);

INSERT INTO public.local_events (title, description, location, category, starts_at, ends_at, all_day, is_sample)
SELECT * FROM (VALUES
  ('Chợ phiên nông sản cuối tuần (mẫu)', 'Ví dụ sự kiện: bà con mang nông sản, đặc sản địa phương đến bán.',
   'Chợ xã Phú Tân', 'market', ((current_date + 3) + time '06:00') AT TIME ZONE 'Asia/Ho_Chi_Minh', ((current_date + 3) + time '11:00') AT TIME ZONE 'Asia/Ho_Chi_Minh', false, true),
  ('Giải bóng chuyền thanh niên các ấp (mẫu)', 'Ví dụ sự kiện thể thao địa phương.',
   'Sân vận động xã', 'sport', ((current_date + 10) + time '07:00') AT TIME ZONE 'Asia/Ho_Chi_Minh', ((current_date + 10) + time '17:00') AT TIME ZONE 'Asia/Ho_Chi_Minh', false, true)
) AS v(title, description, location, category, starts_at, ends_at, all_day, is_sample)
WHERE NOT EXISTS (SELECT 1 FROM public.local_events);

COMMIT;
