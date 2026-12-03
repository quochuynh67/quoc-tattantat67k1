-- Migration: khách không upload thẳng vào vlogs-posts-guest và request-photos nữa.
-- Upload khách chỉ qua Edge Function guest-upload: kiểm Turnstile, giới hạn theo IP, cấp token upload ký.
-- Chạy SAU public_forms_guard_migration.sql, và CHỈ SAU KHI: secret TURNSTILE_SECRET_KEY đã đặt,
-- guest-upload đã deploy, frontend build có VITE_TURNSTILE_SITE_KEY đã live. Chạy lại được.
BEGIN;

DO $$
BEGIN
  IF to_regclass('private.rate_limits') IS NULL THEN
    RAISE EXCEPTION 'Chạy wish_usage_lockdown_migration.sql và public_forms_guard_migration.sql trước';
  END IF;
END $$;

-- 1. Hạn mức theo số file: mỗi IP tối đa 300 file khách / giờ. Chỉ service_role (guest-upload) gọi được.
DROP FUNCTION IF EXISTS public.guest_upload_rate_limit(text);
CREATE OR REPLACE FUNCTION public.guest_upload_rate_limit(p_ip text, p_files integer)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  w timestamptz := to_timestamp(floor(extract(epoch FROM now()) / 3600) * 3600);
  n integer;
BEGIN
  IF p_files IS NULL OR p_files < 1 OR p_files > 300 THEN RETURN false; END IF;
  INSERT INTO private.rate_limits AS r (key, window_start, hits)
  VALUES ('guest_upload:' || encode(sha256(convert_to(coalesce(p_ip, ''), 'UTF8')), 'hex'), w, p_files)
  ON CONFLICT (key, window_start) DO UPDATE SET hits = r.hits + p_files
  RETURNING r.hits INTO n;
  RETURN n <= 300;
END $$;
REVOKE ALL ON FUNCTION public.guest_upload_rate_limit(text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.guest_upload_rate_limit(text, integer) TO service_role;

-- 2. Bỏ các policy cho anon INSERT vào hai bucket khách
DROP POLICY IF EXISTS "Guest can upload to vlogs-posts-guest" ON storage.objects;
DROP POLICY IF EXISTS "Guest can upload post images" ON storage.objects;
DROP POLICY IF EXISTS "Public can upload request photos" ON storage.objects;

-- RESTRICTIVE, chỉ hai bucket này: lỡ ai tạo lại policy cho phép thì anon vẫn bị chặn.
-- Bucket khác (report-photos của phản ánh...) không bị ảnh hưởng.
DROP POLICY IF EXISTS "Guest direct upload disabled" ON storage.objects;
CREATE POLICY "Guest direct upload disabled" ON storage.objects AS RESTRICTIVE FOR INSERT TO anon
  WITH CHECK (bucket_id NOT IN ('vlogs-posts-guest', 'request-photos'));

-- 3. Storage tự cưỡng chế 5MB/file (token upload ký không giới hạn dung lượng). Bỏ mp4: khách chỉ gửi HLS.
UPDATE storage.buckets SET file_size_limit = 5242880, allowed_mime_types = ARRAY[
  'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif',
  'video/mp2t', 'video/MP2T', 'application/vnd.apple.mpegurl', 'application/x-mpegurl', 'audio/mpegurl']
WHERE id = 'vlogs-posts-guest';

COMMIT;

NOTIFY pgrst, 'reload schema';
