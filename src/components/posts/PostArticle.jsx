// Thân bài viết của trang bài (VlogReview: /tin-tuc/:slug, /post-detail/:id; /detail/:id chuyển về đây):
// nhãn mục, tiêu đề, ngày / địa chỉ / đánh giá, ảnh không tràn khung, nội dung HTML ĐÃ LỌC (sanitizeHtml),
// nút chia sẻ Zalo / sao chép link và nút báo cáo vi phạm.
import React from "react";
import { Alert, Box, Rating, Stack, Typography } from "@mui/material";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { sanitizeHtml } from "../../lib/sanitizeHtml";
import { responsiveImageProps } from "../../utils/imageUrl";
import { formatPostDate } from "../../features/posts/postLogic";
import ReportButton from "../ReportButton";
import ShareButtons from "./ShareButtons";
import { SeverityBadge } from "./PostCard";

const isHtmlContent = (str) => typeof str === "string" && /<[a-zA-Z][^>]*>/.test(str);

/** Nội dung bài: HTML thì lọc qua sanitizeHtml rồi mới render; chữ thuần thì giữ xuống dòng. */
export function RichContent({ html, className = "", sx }) {
  if (!html) return null;
  if (isHtmlContent(html)) {
    return <Box className={`quill-content post-body${className ? ` ${className}` : ""}`} sx={sx}
      dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }} />;
  }
  return <Box component="p" className={`plain-content post-body${className ? ` ${className}` : ""}`} sx={sx}>{html}</Box>;
}

const SECTION_LABELS = {
  news: "Tin tức", places: "Địa điểm", food: "Ẩm thực", beautyHealth: "Làm đẹp & Sức khỏe",
  agriculture: "Nông nghiệp", health: "Cảnh báo dịch bệnh",
};

/**
 * @param {object} props
 * @param {object} props.post   { id, title, excerpt, description, content, image, category, address, rating, severity, date, section }
 * @param {"h1"|"h2"} [props.headingLevel="h1"]
 * @param {boolean} [props.showImage=true]
 */
export default function PostArticle({ post, headingLevel = "h1", showImage = true }) {
  const isHealth = post.section === "health";
  const date = formatPostDate(post.date);
  const kicker = post.category || SECTION_LABELS[post.section] || "Bài viết";
  const img = post.image ? responsiveImageProps(post.image, "(min-width: 800px) 760px, 100vw", { width: 828 }) : null;
  const hasDescription = !!post.description;

  return (
    <Box component="article" sx={{ minWidth: 0, maxWidth: "100%", overflowWrap: "anywhere" }}>
      <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: "wrap", alignItems: "center", mb: 1 }}>
        <Typography component="span" sx={{ fontSize: "var(--text-caption)", fontWeight: 800, letterSpacing: ".04em",
          textTransform: "uppercase", color: "var(--color-primary)" }}>
          {kicker}
        </Typography>
        <SeverityBadge severity={post.severity} />
      </Stack>

      <Typography component={headingLevel}
        sx={{ fontFamily: "var(--font-display)", fontWeight: 800, color: "var(--color-text)",
          fontSize: { xs: 26, sm: 32, md: 36 }, lineHeight: 1.25, mb: 1.5 }}>
        {post.title || "Bài viết"}
      </Typography>

      {(date || post.address || post.rating !== undefined) && (
        <Stack direction="row" useFlexGap sx={{ gap: { xs: 1, sm: 2.5 }, flexWrap: "wrap", alignItems: "center", mb: 2,
          color: "var(--color-text-subtle)", fontSize: "var(--text-caption)" }}>
          {date && (
            <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
              <CalendarTodayIcon sx={{ fontSize: 18 }} aria-hidden />
              <Typography component="time" dateTime={post.date} sx={{ fontSize: "inherit" }}>{date}</Typography>
            </Stack>
          )}
          {post.address && (
            <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", minWidth: 0 }}>
              <LocationOnIcon sx={{ fontSize: 18 }} aria-hidden />
              <Typography component="span" sx={{ fontSize: "inherit" }}>{post.address}</Typography>
            </Stack>
          )}
          {post.rating !== undefined && (
            <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
              <Rating value={post.rating} precision={0.5} readOnly size="small" />
              <Typography component="span" sx={{ fontSize: "inherit", fontWeight: 700, color: "var(--color-text)" }}>{post.rating}</Typography>
            </Stack>
          )}
        </Stack>
      )}

      {isHealth && (
        <Alert severity={post.severity === "urgent" ? "error" : post.severity === "warning" ? "warning" : "info"}
          sx={{ fontSize: "var(--text-body)", borderRadius: "var(--radius-sm)", mb: 2 }}>
          Cảnh báo dịch bệnh{post.severity === "urgent" ? " – mức khẩn cấp" : post.severity === "warning" ? " – mức quan trọng" : ""}.
        </Alert>
      )}

      {showImage && img?.src && (
        <Box component="figure" sx={{ m: 0, mb: 2.5, borderRadius: "var(--radius-md)", overflow: "hidden", bgcolor: "var(--color-background-alt)" }}>
          <Box component="img" {...img} alt={post.title || ""} decoding="async"
            sx={{ display: "block", width: "100%", maxWidth: "100%", height: "auto", maxHeight: { xs: 320, md: 480 }, objectFit: "cover" }} />
        </Box>
      )}

      {hasDescription ? (
        <RichContent html={post.description} sx={{ mb: 2 }} />
      ) : post.excerpt ? (
        <Typography sx={{ fontSize: "var(--text-lead)", lineHeight: 1.7, color: "var(--color-text)", mb: 2 }}>{post.excerpt}</Typography>
      ) : null}
      {post.content && post.content !== post.description && <RichContent html={post.content} sx={{ mb: 2 }} />}

      <Stack direction={{ xs: "column", sm: "row" }} useFlexGap
        sx={{ gap: 1.5, mt: 3, pt: 2, borderTop: "1px solid var(--color-border)", alignItems: { xs: "stretch", sm: "center" }, justifyContent: "space-between" }}>
        <ShareButtons title={post.title} />
        <Box sx={{ alignSelf: { xs: "flex-start", sm: "center" } }}>
          <ReportButton contentType="post" contentId={post.id} />
        </Box>
      </Stack>
    </Box>
  );
}
