// Tiêu đề mục dùng chung: tiêu đề (font display, màu chính), dòng phụ, hành động bên phải.
import React from "react";
import { Box, Stack, Typography } from "@mui/material";

/**
 * @param {object} props
 * @param {React.ReactNode} props.title
 * @param {React.ReactNode} [props.subtitle]  Dòng phụ cạnh/dưới tiêu đề
 * @param {React.ReactNode} [props.action]    Nút "Xem tất cả"… bên phải
 * @param {string} [props.id]                 Gắn vào tiêu đề để section dùng aria-labelledby
 * @param {"h1"|"h2"|"h3"} [props.level="h2"]
 * @param {"inline"|"stacked"} [props.layout="inline"]  inline: dòng phụ cùng hàng (xuống dòng khi hẹp)
 * @param {object} [props.sx]
 */
export default function SectionHeader({ title, subtitle, action, id, level = "h2", layout = "inline", sx }) {
  const heading = (
    <Typography id={id} component={level}
      sx={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: { xs: 24, md: 28 }, lineHeight: 1.25, color: "var(--color-primary)" }}>
      {title}
    </Typography>
  );
  const sub = subtitle && (
    <Typography sx={{ fontSize: "var(--text-body)", color: "var(--color-text-subtle)" }}>{subtitle}</Typography>
  );
  return (
    <Stack direction="row" sx={{ alignItems: layout === "inline" ? "baseline" : "flex-end", mb: 1.5, flexWrap: "wrap", columnGap: 1.5, rowGap: 0.5, ...sx }}>
      {layout === "inline" ? <>{heading}{sub}</> : <Box sx={{ minWidth: 0 }}>{heading}{sub}</Box>}
      {action && <Box sx={{ ml: "auto" }}>{action}</Box>}
    </Stack>
  );
}
