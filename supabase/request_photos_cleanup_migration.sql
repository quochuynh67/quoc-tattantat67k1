-- Migration: xóa 4 policy anon tạo tay trên dashboard cho bucket request-photos
-- Đã bị vô hiệu bởi policy RESTRICTIVE của requests_admin_lockdown_migration.sql; xóa để dễ đọc và phòng khi
-- policy RESTRICTIVE bị xóa nhầm. Upload công khai vẫn qua "Public can upload request photos". Chạy lại được.
BEGIN;
DROP POLICY IF EXISTS "allll hnwygv_0" ON storage.objects;
DROP POLICY IF EXISTS "allll hnwygv_1" ON storage.objects;
DROP POLICY IF EXISTS "allll hnwygv_2" ON storage.objects;
DROP POLICY IF EXISTS "allll hnwygv_3" ON storage.objects;
COMMIT;
