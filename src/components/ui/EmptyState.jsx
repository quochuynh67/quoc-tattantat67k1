// Trạng thái trống dùng chung.
//  - compact (mặc định): một dòng chữ phụ, đặt trong thẻ.
//  - compact={false}: khối giữa, có biểu tượng, tiêu đề, mô tả và nút hành động (cho cả trang / cả mục).
import React from "react";
import { Box, Stack, Typography } from "@mui/material";

/**
 * @param {object} props
 * @param {React.ReactNode} [props.children]  Lời nhắn (hoặc dùng `title` + `description`)
 * @param {React.ReactNode} [props.title]
 * @param {React.ReactNode} [props.description]
 * @param {React.ReactNode} [props.icon="📭"]
 * @param {React.ReactNode} [props.action]   Ví dụ <AppButton>Gửi bài đầu tiên</AppButton>
 * @param {boolean} [props.compact=true]
 */
export default function EmptyState({ children, title, description, icon = "📭", action, compact = true, sx }) {
  if (compact) {
    return (
      <Typography role="status" sx={{ color: "var(--color-text-subtle)", fontSize: "var(--text-body)", py: 1, ...sx }}>
        {children ?? title}
      </Typography>
    );
  }
  return (
    <Stack role="status" spacing={1} sx={{ alignItems: "center", textAlign: "center", py: 4, px: 2, ...sx }}>
      <Box aria-hidden sx={{ fontSize: 40, lineHeight: 1 }}>{icon}</Box>
      {title && <Typography component="p" sx={{ fontWeight: 700, fontSize: "var(--text-lead)", color: "var(--color-text)" }}>{title}</Typography>}
      {(description || children) && (
        <Typography sx={{ fontSize: "var(--text-body)", color: "var(--color-text-subtle)", maxWidth: 480 }}>{description ?? children}</Typography>
      )}
      {action && <Box sx={{ pt: 1 }}>{action}</Box>}
    </Stack>
  );
}
