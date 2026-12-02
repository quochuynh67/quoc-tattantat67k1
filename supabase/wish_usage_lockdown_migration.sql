-- Migration: khóa bảng wish_usage (chứa SĐT), chỉ dùng qua RPC có giới hạn tần suất theo IP
-- Chạy lại được nhiều lần. Chạy trước khi deploy frontend gọi get_wish_usage.
BEGIN;

-- 1. Bộ đếm tần suất dùng chung; schema private không mở qua API
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS private.rate_limits (
  key text NOT NULL,
  window_start timestamptz NOT NULL,
  hits integer NOT NULL DEFAULT 1,
  PRIMARY KEY (key, window_start)
);
ALTER TABLE private.rate_limits ENABLE ROW LEVEL SECURITY;

-- Trả false khi IP gọi quá p_max lần trong một cửa sổ. Gọi SQL trực tiếp (không qua API) thì bỏ qua.
CREATE OR REPLACE FUNCTION private.rate_limit_ok(p_bucket text, p_max integer, p_window_seconds integer)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  h json := nullif(current_setting('request.headers', true), '')::json;
  ip text;
  w timestamptz := to_timestamp(floor(extract(epoch FROM now()) / p_window_seconds) * p_window_seconds);
  n integer;
BEGIN
  IF h IS NULL THEN RETURN true; END IF;
  -- cf-connecting-ip do Cloudflare đặt, client không giả được
  ip := coalesce(h ->> 'cf-connecting-ip', split_part(coalesce(h ->> 'x-forwarded-for', ''), ',', 1), '');
  DELETE FROM private.rate_limits WHERE window_start < now() - interval '2 days';
  INSERT INTO private.rate_limits AS r (key, window_start)
  VALUES (p_bucket || ':' || encode(sha256(ip::bytea), 'hex'), w)
  ON CONFLICT (key, window_start) DO UPDATE SET hits = r.hits + 1
  RETURNING r.hits INTO n;
  RETURN n <= p_max;
END $$;
REVOKE ALL ON FUNCTION private.rate_limit_ok(text, integer, integer) FROM PUBLIC;

-- 2. Khóa bảng
CREATE TABLE IF NOT EXISTS public.wish_usage (
  phone text NOT NULL,
  usage_date date NOT NULL DEFAULT CURRENT_DATE,
  count integer NOT NULL DEFAULT 1,
  created_at timestamptz DEFAULT now(),
  PRIMARY KEY (phone, usage_date)
);
ALTER TABLE public.wish_usage ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS wish_select ON public.wish_usage;
DROP POLICY IF EXISTS wish_insert ON public.wish_usage;
DROP POLICY IF EXISTS wish_update ON public.wish_usage;
REVOKE ALL ON public.wish_usage FROM PUBLIC, anon, authenticated;

-- 3. RPC. Chỉ trả số lượt hôm nay của đúng một số.
CREATE OR REPLACE FUNCTION public.get_wish_usage(p_phone text)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF p_phone IS NULL OR p_phone !~ '^0[3-9][0-9]{8}$' THEN
    RAISE EXCEPTION 'invalid phone' USING ERRCODE = '22023';
  END IF;
  IF NOT private.rate_limit_ok('wish_get', 60, 3600) THEN
    RAISE EXCEPTION 'rate limit exceeded' USING ERRCODE = 'PT429';
  END IF;
  RETURN coalesce((SELECT u.count FROM public.wish_usage u
                   WHERE u.phone = p_phone AND u.usage_date = CURRENT_DATE), 0);
END $$;

CREATE OR REPLACE FUNCTION public.increment_wish_usage(p_phone text)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_count integer;
BEGIN
  IF p_phone IS NULL OR p_phone !~ '^0[3-9][0-9]{8}$' THEN
    RAISE EXCEPTION 'invalid phone' USING ERRCODE = '22023';
  END IF;
  IF NOT private.rate_limit_ok('wish_inc', 20, 3600) THEN
    RAISE EXCEPTION 'rate limit exceeded' USING ERRCODE = 'PT429';
  END IF;
  INSERT INTO public.wish_usage AS u (phone, usage_date, count)
  VALUES (p_phone, CURRENT_DATE, 1)
  ON CONFLICT (phone, usage_date) DO UPDATE SET count = u.count + 1
  RETURNING u.count INTO v_count;
  RETURN v_count;
END $$;

REVOKE ALL ON FUNCTION public.get_wish_usage(text), public.increment_wish_usage(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_wish_usage(text), public.increment_wish_usage(text) TO anon, authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
