-- Migration: bảng xếp hạng người đóng góp, SĐT đã che ở server
-- Chỉ thêm hàm mới, an toàn chạy TRƯỚC khi deploy frontend. Chạy lại được nhiều lần.
CREATE OR REPLACE FUNCTION public.get_public_contributors()
RETURNS TABLE (phone text, posts bigint, vlogs bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT
    CASE WHEN length(s.p) < 8 THEN '...' ELSE left(s.p, 4) || '...' || right(s.p, 3) END,
    count(*) FILTER (WHERE s.kind = 'post'),
    count(*) FILTER (WHERE s.kind = 'vlog')
  FROM (
    SELECT uploader_phone AS p, 'post' AS kind FROM public.content_items
      WHERE is_published IS TRUE AND hide IS NOT TRUE
    UNION ALL
    SELECT uploader_phone, 'vlog' FROM public.vlog_reviews WHERE is_published IS TRUE
  ) s
  WHERE s.p IS NOT NULL AND s.p <> ''
  GROUP BY s.p
  ORDER BY count(*) DESC
  LIMIT 10;
$$;

REVOKE ALL ON FUNCTION public.get_public_contributors() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_contributors() TO anon, authenticated;
