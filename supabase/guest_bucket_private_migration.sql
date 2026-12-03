-- Migration: bucket bài khách (vlogs-posts-guest) thành private; giới hạn dung lượng tantantat-assets.
-- Chạy SAU storage_lockdown_migration.sql (admin có quyền SELECT trên bucket khách) VÀ SAU KHI
-- deploy frontend xem trước bằng signed URL (getGuestPreviewUrl) và chuyển ảnh khi duyệt bài.
--
-- Bài/vlog đã công bố mà còn trỏ vào bucket khách sẽ vỡ ảnh khi bucket thành private. Trước khi
-- chạy, chép các file đó sang vlogs-posts với CÙNG đường dẫn (Storage API: POST
-- /storage/v1/object/copy {bucketId, sourceKey, destinationBucket: "vlogs-posts"}).
-- Bước 1 chỉ đổi URL của file đã có trong vlogs-posts; bước 2 dừng migration nếu còn tham chiếu.
-- Chạy lại được.
BEGIN;

-- 1. Đổi URL sang bucket chính cho file đã được chép
CREATE OR REPLACE FUNCTION pg_temp.guest_to_main(url text) RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT CASE
    WHEN url LIKE '%/object/public/vlogs-posts-guest/%' AND EXISTS (
      SELECT 1 FROM storage.objects o
      WHERE o.bucket_id = 'vlogs-posts'
        AND o.name = split_part(split_part(url, '/object/public/vlogs-posts-guest/', 2), '?', 1))
    THEN replace(url, '/object/public/vlogs-posts-guest/', '/object/public/vlogs-posts/')
    ELSE url END;
$$;

UPDATE public.content_items SET image_url = pg_temp.guest_to_main(image_url)
  WHERE image_url LIKE '%/object/public/vlogs-posts-guest/%';
UPDATE public.vlog_reviews SET video_url = pg_temp.guest_to_main(video_url), poster_url = pg_temp.guest_to_main(poster_url)
  WHERE video_url LIKE '%/object/public/vlogs-posts-guest/%' OR poster_url LIKE '%/object/public/vlogs-posts-guest/%';
UPDATE public.vlog_locations SET image_url = pg_temp.guest_to_main(image_url)
  WHERE image_url LIKE '%/object/public/vlogs-posts-guest/%';

-- 2. Còn tham chiếu nào tới bucket khách thì dừng (file chưa được chép)
DO $$
DECLARE n int;
BEGIN
  SELECT
    (SELECT count(*) FROM public.content_items
      WHERE concat(image_url, description, content) LIKE '%/object/public/vlogs-posts-guest/%')
  + (SELECT count(*) FROM public.vlog_reviews
      WHERE concat(video_url, poster_url) LIKE '%/object/public/vlogs-posts-guest/%')
  + (SELECT count(*) FROM public.vlog_locations
      WHERE image_url LIKE '%/object/public/vlogs-posts-guest/%')
  INTO n;
  IF n > 0 THEN
    RAISE EXCEPTION '% dòng đã công bố còn trỏ vào vlogs-posts-guest: chép file sang vlogs-posts trước', n;
  END IF;
END $$;

-- 3. Bucket khách private: URL public trả lỗi, admin đọc qua signed URL (policy SELECT chỉ admin)
UPDATE storage.buckets SET public = false WHERE id = 'vlogs-posts-guest';

-- 4. tantantat-assets: chưa có policy ghi; thêm giới hạn dung lượng phòng khi mở ghi sau này
-- (file lớn nhất hiện có ~11MB)
UPDATE storage.buckets SET file_size_limit = 15728640
WHERE id = 'tantantat-assets' AND (file_size_limit IS NULL OR file_size_limit > 15728640);

COMMIT;
