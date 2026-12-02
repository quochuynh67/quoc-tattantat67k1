-- Migration: hạn mức AI theo IP/ngày cho Edge Function gemini-proxy
-- Run in Supabase SQL editor BEFORE deploying supabase/functions/gemini-proxy

-- ip_hash = SHA-256(IP + salt); '*' = tổng toàn hệ thống trong ngày
CREATE TABLE IF NOT EXISTS public.ai_usage_daily (
  day     date    NOT NULL,
  ip_hash text    NOT NULL,
  count   integer NOT NULL DEFAULT 0,
  PRIMARY KEY (day, ip_hash)
);

-- Không có policy nào: chỉ service_role (Edge Function) truy cập được
ALTER TABLE public.ai_usage_daily ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_usage_daily FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_usage_daily TO service_role;

-- Trừ 1 lượt, nguyên tử. Trả về 'ok' | 'ip_limit' | 'global_limit'
CREATE OR REPLACE FUNCTION public.consume_ai_quota(
  p_ip_hash text, p_ip_limit integer, p_global_limit integer
) RETURNS text
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_day   date := (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
  v_count integer;
BEGIN
  INSERT INTO public.ai_usage_daily AS u (day, ip_hash, count)
  VALUES (v_day, p_ip_hash, 1)
  ON CONFLICT (day, ip_hash) DO UPDATE SET count = u.count + 1 WHERE u.count < p_ip_limit
  RETURNING u.count INTO v_count;
  IF v_count IS NULL THEN RETURN 'ip_limit'; END IF;

  INSERT INTO public.ai_usage_daily AS u (day, ip_hash, count)
  VALUES (v_day, '*', 1)
  ON CONFLICT (day, ip_hash) DO UPDATE SET count = u.count + 1 WHERE u.count < p_global_limit
  RETURNING u.count INTO v_count;
  IF v_count IS NULL THEN RETURN 'global_limit'; END IF;

  -- Lượt đầu tiên trong ngày: dọn dữ liệu cũ
  IF v_count = 1 THEN
    DELETE FROM public.ai_usage_daily WHERE day < v_day - 30;
  END IF;
  RETURN 'ok';
END;
$$;

REVOKE ALL ON FUNCTION public.consume_ai_quota(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_ai_quota(text, integer, integer) TO service_role;
