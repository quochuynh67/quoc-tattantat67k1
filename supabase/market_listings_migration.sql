-- #16 Chợ quê: tin bán / cần mua / cần thuê / cho tặng, có kiểm duyệt, hết hạn sau 30 ngày.
-- BẢN NHÁP (PR nháp): KHÔNG chạy trên prod cho tới khi #9 (kiểm duyệt + chống spam) xong.
-- Khi chạy: sau roles_rls_migration.sql; rồi chạy lại public_forms_guard_migration.sql để gắn guard cho market_listings,
-- và thêm market_listing vào FORMS của Edge Function submit-form (khách gửi qua Turnstile, không INSERT thẳng).

BEGIN;

CREATE TABLE IF NOT EXISTS public.market_listings (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind         text NOT NULL CHECK (kind IN ('ban','mua','thue','tang')),
  category     text NOT NULL DEFAULT 'khac' CHECK (category IN ('nong-san','thuy-san','dac-san','do-dung','dich-vu','khac')),
  title        text NOT NULL CHECK (length(title) BETWEEN 5 AND 120),
  description  text CHECK (length(description) <= 1500),
  price        integer CHECK (price IS NULL OR price BETWEEN 0 AND 1000000000),   -- đồng; NULL = thỏa thuận
  price_unit   text CHECK (length(price_unit) <= 30),                             -- kg, con, giờ…
  hamlet       text NOT NULL CHECK (length(hamlet) BETWEEN 2 AND 80),             -- ấp/khóm
  photos       text[] NOT NULL DEFAULT '{}' CHECK (cardinality(photos) <= 4),
  seller_name  text NOT NULL CHECK (length(seller_name) BETWEEN 2 AND 80),
  phone        text NOT NULL CHECK (phone ~ '^0[35789][0-9]{8}$'),
  zalo         boolean NOT NULL DEFAULT true,                                    -- SĐT có dùng Zalo
  status       text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','removed')),
  expires_at   timestamptz NOT NULL DEFAULT now() + interval '30 days',
  reviewed_by  uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT market_expiry_max CHECK (expires_at <= created_at + interval '31 days')
);
CREATE INDEX IF NOT EXISTS market_listings_live_idx ON public.market_listings (status, expires_at DESC);

ALTER TABLE public.market_listings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.market_listings FROM PUBLIC, anon;
GRANT SELECT ON public.market_listings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.market_listings TO authenticated;

-- Khách chỉ thấy tin đã duyệt, còn hạn. SĐT của người bán là chủ ý công khai (họ tự đăng để được gọi).
DROP POLICY IF EXISTS market_public_read ON public.market_listings;
CREATE POLICY market_public_read ON public.market_listings FOR SELECT TO anon, authenticated
  USING (status = 'approved' AND expires_at > now());
DROP POLICY IF EXISTS market_admin_all ON public.market_listings;
CREATE POLICY market_admin_all ON public.market_listings FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Người gửi không tự duyệt, không tự kéo dài hạn
CREATE OR REPLACE FUNCTION public.market_listings_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NOT coalesce(public.is_admin(), false) THEN
    NEW.status := 'pending'; NEW.reviewed_by := NULL; NEW.reviewed_at := NULL;
    NEW.created_at := now(); NEW.expires_at := now() + interval '30 days';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS market_listings_guard ON public.market_listings;
CREATE TRIGGER market_listings_guard BEFORE INSERT OR UPDATE ON public.market_listings
  FOR EACH ROW EXECUTE FUNCTION public.market_listings_guard();

COMMIT;
