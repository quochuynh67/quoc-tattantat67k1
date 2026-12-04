// Meta theo trang khi chuyển trang trong app (#21). HTML dựng sẵn lúc build đã có meta đúng cho lần tải
// đầu (bot không chạy JS); thẻ tĩnh mang data-seo bị gỡ để Helmet không tạo bản trùng (2 canonical...).
import React, { useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { useLocation } from "react-router-dom";
import { ROUTE_META, SITE_NAME, DEFAULT_OG_IMAGE, canonicalPath, absoluteUrl } from "../../lib/seoRoutes";

export function SeoTags({ title, description, path, image = DEFAULT_OG_IMAGE, type = "website", robots }) {
  const url = absoluteUrl(path);
  return (
    <Helmet>
      <title>{title}</title>
      {description && <meta name="description" content={description} />}
      {robots && <meta name="robots" content={robots} />}
      <link rel="canonical" href={url} />
      <meta property="og:type" content={type} />
      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:title" content={title} />
      {description && <meta property="og:description" content={description} />}
      <meta property="og:url" content={url} />
      <meta property="og:image" content={image} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      {description && <meta name="twitter:description" content={description} />}
      <meta name="twitter:image" content={image} />
    </Helmet>
  );
}

export default function RouteSeo() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.querySelectorAll("head [data-seo]").forEach((el) => el.remove());
  }, []);
  const path = canonicalPath(pathname);
  const meta = ROUTE_META[path];
  if (!meta) return null; // trang chi tiết tự đặt meta (bài viết, địa điểm)
  return <SeoTags title={meta.title} description={meta.description} path={path} robots={meta.robots} />;
}
