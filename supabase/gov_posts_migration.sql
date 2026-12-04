-- #15 Tin tức chính quyền: Thông báo, Tin hoạt động, Văn bản (PDF), Bản tin tuần — tách khỏi tin tức chung.
-- Chạy MỘT lần trên SQL Editor (cần chủ dự án đồng ý).
-- Nguyên tắc pháp lý: chỉ hiện công khai khi đã xuất bản VÀ có người của UBND xác nhận (confirmed_by + confirmed_at) + ghi nguồn.

CREATE TABLE IF NOT EXISTS public.gov_posts (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug          text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 100),
  kind          text NOT NULL CHECK (kind IN ('thong-bao','tin-hoat-dong','van-ban','ban-tin-tuan')),
  title         text NOT NULL CHECK (length(title) BETWEEN 5 AND 200),
  summary       text CHECK (length(summary) <= 400),
  body          text NOT NULL DEFAULT '' CHECK (length(body) <= 20000),   -- văn bản thuần, hiển thị giữ xuống dòng
  cover_url     text CHECK (cover_url IS NULL OR cover_url ~ '^https://'),           -- ảnh xem trước khi chia sẻ (OG)
  attachment_url text CHECK (attachment_url IS NULL OR attachment_url ~ '^https://'), -- văn bản PDF
  doc_number    text CHECK (length(doc_number) <= 80),                 -- số/ký hiệu văn bản
  issuer        text CHECK (length(issuer) <= 120),                    -- cơ quan ban hành / nguồn
  source_url    text CHECK (source_url IS NULL OR source_url ~ '^https://'),
  status        text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  confirmed_by  text CHECK (length(confirmed_by) <= 120),              -- cán bộ UBND xác nhận nội dung
  confirmed_at  timestamptz,
  published_at  timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT gov_posts_publish_needs_confirm CHECK (
    status = 'draft' OR (confirmed_by IS NOT NULL AND confirmed_at IS NOT NULL AND published_at IS NOT NULL AND issuer IS NOT NULL)
  ),
  CONSTRAINT gov_posts_doc_needs_file CHECK (kind <> 'van-ban' OR status = 'draft' OR attachment_url IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS gov_posts_public_idx ON public.gov_posts (status, kind, published_at DESC);

CREATE OR REPLACE FUNCTION public.gov_posts_touch() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END $$;
DROP TRIGGER IF EXISTS gov_posts_touch ON public.gov_posts;
CREATE TRIGGER gov_posts_touch BEFORE UPDATE ON public.gov_posts FOR EACH ROW EXECUTE FUNCTION public.gov_posts_touch();

ALTER TABLE public.gov_posts ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.gov_posts TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.gov_posts TO authenticated;

DROP POLICY IF EXISTS gov_posts_public_read ON public.gov_posts;
CREATE POLICY gov_posts_public_read ON public.gov_posts FOR SELECT TO anon, authenticated
  USING (status = 'published' AND confirmed_by IS NOT NULL AND confirmed_at IS NOT NULL AND published_at <= now());
DROP POLICY IF EXISTS gov_posts_admin_all ON public.gov_posts;
CREATE POLICY gov_posts_admin_all ON public.gov_posts FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Văn bản PDF + ảnh xem trước: đọc công khai, chỉ admin ghi
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('gov-docs', 'gov-docs', true, 15728640, ARRAY['application/pdf','image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS gov_docs_admin_insert ON storage.objects;
CREATE POLICY gov_docs_admin_insert ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'gov-docs' AND public.is_admin());
DROP POLICY IF EXISTS gov_docs_admin_delete ON storage.objects;
CREATE POLICY gov_docs_admin_delete ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'gov-docs' AND public.is_admin());

-- Kiểm sau khi chạy:
--   anon GET /rest/v1/gov_posts?select=id → chỉ bài đã xuất bản + đã xác nhận + đến ngày đăng
--   UPDATE ... SET status='published' khi confirmed_by IS NULL → lỗi gov_posts_publish_needs_confirm
