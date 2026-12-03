-- Migration: Danh bạ xã (UBND, trạm y tế, trường học, ấp/khóm, đường dây nóng…).
-- Chạy SAU roles_rls_migration.sql (dùng public.is_admin). Chạy lại được nhiều lần.
-- Khách (anon) chỉ ĐỌC dòng đã đăng; chỉ admin thêm/sửa/xóa/nhập CSV.
-- is_sample = true: dữ liệu chưa được UBND xã xác nhận, giao diện gắn nhãn "Chưa xác nhận".
BEGIN;

CREATE OR REPLACE FUNCTION public.directory_touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END $$;

CREATE TABLE IF NOT EXISTS public.directory (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category       text NOT NULL CHECK (category IN ('emergency', 'hotline', 'government', 'health', 'school', 'hamlet', 'utility', 'other')),
  name           text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 160),
  -- Số chỉ gồm chữ số: tổng đài 3–4 số (113, 1022), 1900xxxx, di động 10 số, bàn 11 số
  phone          text CHECK (phone IS NULL OR phone ~ '^[0-9]{3,12}$'),
  zalo           text CHECK (zalo IS NULL OR zalo ~ '^0[0-9]{9}$'),
  contact_person text CHECK (contact_person IS NULL OR char_length(contact_person) <= 120),
  address        text CHECK (address IS NULL OR char_length(address) <= 300),
  hamlet         text CHECK (hamlet IS NULL OR char_length(hamlet) <= 80),
  working_hours  text CHECK (working_hours IS NULL OR char_length(working_hours) <= 200),
  latitude       double precision CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  longitude      double precision CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  note           text CHECK (note IS NULL OR char_length(note) <= 500),
  sort_order     integer NOT NULL DEFAULT 100,
  published      boolean NOT NULL DEFAULT true,
  is_sample      boolean NOT NULL DEFAULT false,
  created_by     uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  -- Nhập CSV lần nữa thì cập nhật dòng cũ thay vì nhân đôi
  CONSTRAINT directory_category_name_key UNIQUE (category, name),
  CONSTRAINT directory_reachable CHECK (phone IS NOT NULL OR zalo IS NOT NULL OR address IS NOT NULL),
  CONSTRAINT directory_coords_pair CHECK ((latitude IS NULL) = (longitude IS NULL))
);
CREATE INDEX IF NOT EXISTS directory_list_idx ON public.directory (published, category, sort_order, name);
DROP TRIGGER IF EXISTS directory_touch ON public.directory;
CREATE TRIGGER directory_touch BEFORE UPDATE ON public.directory
  FOR EACH ROW EXECUTE FUNCTION public.directory_touch_updated_at();

-- Quyền: ai cũng đọc dòng đã đăng; admin đọc tất cả và ghi.
ALTER TABLE public.directory ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.directory FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.directory TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.directory TO authenticated;
GRANT ALL ON public.directory TO service_role;

DROP POLICY IF EXISTS "Public can read published directory" ON public.directory;
CREATE POLICY "Public can read published directory" ON public.directory FOR SELECT TO anon, authenticated
  USING (published);

DROP POLICY IF EXISTS "Admin can manage directory" ON public.directory;
CREATE POLICY "Admin can manage directory" ON public.directory FOR ALL TO authenticated
  USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));

-- Dữ liệu ban đầu: các số tổng đài quốc gia (công khai, đã có trên trang cũ).
-- Số của UBND, trạm y tế, trường, trưởng ấp do UBND xã cung cấp, admin nhập tay hoặc CSV.
INSERT INTO public.directory (category, name, phone, note, working_hours, sort_order)
VALUES
  ('emergency', 'Công an', '113', 'An ninh, trật tự', '24/7', 1),
  ('emergency', 'Cứu hỏa, cứu nạn cứu hộ', '114', 'Cháy nổ, cứu hộ', '24/7', 2),
  ('emergency', 'Cấp cứu y tế', '115', 'Hỗ trợ y tế khẩn cấp', '24/7', 3),
  ('hotline', 'Tổng đài bảo vệ trẻ em', '111', 'Miễn phí', '24/7', 10),
  ('hotline', 'Tổng đài dịch vụ công', '1022', 'Hỏi thủ tục hành chính', NULL, 11),
  ('utility', 'Điện lực miền Nam (CSKH)', '19001006', 'Báo mất điện, sự cố điện', '24/7', 20)
ON CONFLICT ON CONSTRAINT directory_category_name_key DO NOTHING;

COMMIT;
