// Thẻ bài trong danh sách (tin tức, địa điểm, ẩm thực…): ảnh tải lười, nhãn, tiêu đề, tóm tắt, ngày / đánh giá.
// Cả thẻ bấm được, nhưng chỉ tiêu đề là link (một điểm dừng Tab cho mỗi thẻ, trình đọc màn hình đọc tên bài).
import React from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Link, Rating, Skeleton, Stack, Typography } from "@mui/material";
import { ContentCard } from "../ui";
import { responsiveImageProps } from "../../utils/imageUrl";
import { formatPostDate } from "../../features/posts/postLogic";

const SIZES = "(min-width: 1000px) 25vw, (min-width: 640px) 50vw, 100vw";

export function SeverityBadge({ severity }) {
  if (severity === "urgent") return <span className="severity-badge urgent">Khẩn cấp</span>;
  if (severity === "warning") return <span className="severity-badge warning">Quan trọng</span>;
  if (severity === "normal") return <span className="severity-badge normal">Bình thường</span>;
  return null;
}

/**
 * @param {object} props
 * @param {object} props.item         Bài đã chuẩn hóa (fromContentItem)
 * @param {string} props.to           Đường dẫn chi tiết
 * @param {string} [props.description] Tóm tắt (chữ thuần)
 * @param {boolean} [props.showRating]
 * @param {boolean} [props.compact]   Thẻ ngang nhỏ (bài liên quan)
 */
export default function PostCard({ item, to, description, showRating, compact = false, headingLevel = "h2" }) {
  const title = item.title || item.name || "Bài viết";
  const date = formatPostDate(item.date);
  const img = item.image
    ? responsiveImageProps(item.image, compact ? "120px" : SIZES, compact ? { width: 400, widths: [200, 400] } : { width: 640, widths: [400, 640, 828] })
    : null;

  return (
    <ContentCard component="article"
      sx={{
        p: 0, overflow: "hidden", position: "relative", display: "flex",
        flexDirection: compact ? "row" : "column", height: "100%",
        transition: "box-shadow .2s, transform .2s",
        "&:hover": { boxShadow: "var(--shadow-medium)" },
        "&:focus-within": { outline: "3px solid var(--color-primary)", outlineOffset: 2 },
      }}>
      <Box sx={{
        flexShrink: 0, bgcolor: "var(--color-background-alt)", overflow: "hidden",
        ...(compact ? { width: 112, alignSelf: "stretch", minHeight: 96 } : { aspectRatio: "16 / 10", width: "100%" }),
      }}>
        {img?.src ? (
          <Box component="img" {...img} alt="" loading="lazy" decoding="async"
            sx={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        ) : (
          <Box aria-hidden sx={{ width: "100%", height: "100%", display: "grid", placeItems: "center", fontSize: 32, opacity: 0.5 }}>📰</Box>
        )}
      </Box>
      <Stack spacing={0.75} sx={{ p: compact ? 1.5 : 2, flex: 1, minWidth: 0 }}>
        {(item.isFeatured || item.severity) && !compact && (
          <Stack direction="row" useFlexGap sx={{ gap: 0.5, flexWrap: "wrap" }}>
            {item.isFeatured && <span className="featured-badge">★ Nổi bật</span>}
            <SeverityBadge severity={item.severity} />
          </Stack>
        )}
        <Typography component={headingLevel}
          sx={{ fontWeight: 800, fontSize: compact ? "var(--text-body)" : "var(--text-lead)", lineHeight: 1.35, color: "var(--color-text)",
            display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
          <Link component={RouterLink} to={to} underline="hover"
            sx={{ color: "inherit", "&:focus-visible": { outline: "none" }, "&::after": { content: '""', position: "absolute", inset: 0 } }}>
            {title}
          </Link>
        </Typography>
        {description && !compact && (
          <Typography sx={{ fontSize: "var(--text-body)", color: "var(--color-text-subtle)", lineHeight: 1.5,
            display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
            {description}
          </Typography>
        )}
        <Box sx={{ mt: "auto !important", pt: 0.5 }}>
          {item.address && !compact && (
            <Typography sx={{ fontSize: "var(--text-caption)", color: "var(--color-text-subtle)", mb: 0.5 }}>📍 {item.address}</Typography>
          )}
          {showRating && item.rating ? (
            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <Rating value={item.rating} precision={0.5} readOnly size="small" />
              <Typography component="span" sx={{ fontSize: "var(--text-caption)", fontWeight: 700, color: "var(--color-text)" }}>{item.rating}</Typography>
            </Stack>
          ) : date ? (
            <Typography component="time" dateTime={item.date} sx={{ fontSize: "var(--text-caption)", color: "var(--color-text-subtle)" }}>
              {date}
            </Typography>
          ) : null}
        </Box>
      </Stack>
    </ContentCard>
  );
}

/** Khung tải có hình dạng giống PostCard, để trang không nhảy khi dữ liệu về. */
export function PostCardSkeleton() {
  return (
    <ContentCard sx={{ p: 0, overflow: "hidden" }}>
      <Skeleton variant="rectangular" animation="wave" sx={{ aspectRatio: "16 / 10", height: "auto", width: "100%" }} />
      <Stack spacing={1} sx={{ p: 2 }}>
        <Skeleton variant="text" animation="wave" sx={{ fontSize: "var(--text-lead)" }} />
        <Skeleton variant="text" animation="wave" width="80%" />
        <Skeleton variant="text" animation="wave" width="40%" />
      </Stack>
    </ContentCard>
  );
}
