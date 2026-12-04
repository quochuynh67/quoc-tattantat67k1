-- #13 Hướng dẫn thủ tục hành chính & biểu mẫu. Chạy MỘT lần trên SQL Editor (cần chủ dự án đồng ý).
-- Nguyên tắc: người dân CHỈ thấy thủ tục đã xuất bản VÀ có cán bộ xác nhận (verified_by + verified_at).
-- Bản nháp (kể cả nội dung soạn từ Cổng DVC) không lộ ra ngoài cho tới khi cán bộ xác nhận.

CREATE TABLE IF NOT EXISTS public.procedures (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug          text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 80),
  title         text NOT NULL CHECK (length(title) BETWEEN 5 AND 200),
  category      text NOT NULL DEFAULT 'khac'
                CHECK (category IN ('ho-tich','cu-tru','chung-thuc','dat-dai','xay-dung','bao-hiem','xa-hoi','kinh-doanh','khac')),
  summary       text CHECK (length(summary) <= 500),
  documents     jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(documents) = 'array'),   -- ["Tờ khai…", …]
  steps         jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(steps) = 'array'),       -- ["Nộp hồ sơ…", …]
  fee           text CHECK (length(fee) <= 300),
  duration      text CHECK (length(duration) <= 300),
  place         text CHECK (length(place) <= 300),
  who           text CHECK (length(who) <= 300),                -- đối tượng thực hiện
  legal_basis   text CHECK (length(legal_basis) <= 1000),
  online_url    text CHECK (online_url IS NULL OR online_url ~ '^https://'),
  source_url    text CHECK (source_url IS NULL OR source_url ~ '^https://'),  -- nguồn chính thức đã đối chiếu
  forms         jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(forms) = 'array'),       -- [{name, url}]
  status        text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  verified_by   text CHECK (length(verified_by) <= 120),       -- họ tên, chức vụ cán bộ xác nhận
  verified_at   timestamptz,
  reviewed_at   timestamptz,                                   -- lần rà soát gần nhất (cảnh báo > 6 tháng)
  sort_order    integer NOT NULL DEFAULT 100,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  -- Không cho xuất bản khi chưa có cán bộ xác nhận
  CONSTRAINT procedures_publish_needs_verify CHECK (status = 'draft' OR (verified_by IS NOT NULL AND verified_at IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS procedures_public_idx ON public.procedures (status, category, sort_order);

CREATE OR REPLACE FUNCTION public.procedures_touch() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END $$;
DROP TRIGGER IF EXISTS procedures_touch ON public.procedures;
CREATE TRIGGER procedures_touch BEFORE UPDATE ON public.procedures FOR EACH ROW EXECUTE FUNCTION public.procedures_touch();

ALTER TABLE public.procedures ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.procedures TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.procedures TO authenticated;

DROP POLICY IF EXISTS procedures_public_read ON public.procedures;
CREATE POLICY procedures_public_read ON public.procedures FOR SELECT TO anon, authenticated
  USING (status = 'published' AND verified_at IS NOT NULL AND verified_by IS NOT NULL);
DROP POLICY IF EXISTS procedures_admin_all ON public.procedures;
CREATE POLICY procedures_admin_all ON public.procedures FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Biểu mẫu tải về: đọc công khai, chỉ admin ghi; PDF/DOC/DOCX ≤ 10 MB
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('procedure-forms', 'procedure-forms', true, 10485760,
        ARRAY['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS procedure_forms_admin_insert ON storage.objects;
CREATE POLICY procedure_forms_admin_insert ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'procedure-forms' AND public.is_admin());
DROP POLICY IF EXISTS procedure_forms_admin_update ON storage.objects;
CREATE POLICY procedure_forms_admin_update ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'procedure-forms' AND public.is_admin()) WITH CHECK (bucket_id = 'procedure-forms' AND public.is_admin());
DROP POLICY IF EXISTS procedure_forms_admin_delete ON storage.objects;
CREATE POLICY procedure_forms_admin_delete ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'procedure-forms' AND public.is_admin());

-- Kiểm sau khi chạy:
--   anon: GET /rest/v1/procedures?select=id,status  → chỉ dòng published + đã xác nhận
--   anon: POST /rest/v1/procedures                  → 401/42501
--   UPDATE ... SET status='published' khi verified_by IS NULL → lỗi procedures_publish_needs_verify
