-- Migration: gỡ mật khẩu admin khỏi bảng đọc công khai
-- Run AFTER schema.sql (schema.sql tạo lại policy này mỗi lần chạy)
DROP POLICY IF EXISTS "Public can read admin setting values" ON public.admin_settings;
REVOKE ALL ON public.admin_settings FROM PUBLIC, anon, authenticated;
