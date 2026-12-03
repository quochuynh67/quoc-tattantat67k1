// Thẻ bài dùng chung: khung viền, nền theo theme, tiêu đề + biểu tượng + hành động bên phải.
import React from "react";
import { Box, Paper, Stack, Typography } from "@mui/material";

/**
 * @param {object} props
 * @param {React.ReactNode} [props.title]   Tiêu đề thẻ (bỏ trống nếu thẻ không cần tiêu đề)
 * @param {React.ReactNode} [props.icon]    Emoji hoặc icon MUI, chỉ để trang trí (aria-hidden)
 * @param {React.ReactNode} [props.action]  Nút / chip đặt bên phải tiêu đề
 * @param {"h2"|"h3"|"h4"} [props.headingLevel="h3"]
 * @param {"article"|"section"|"div"} [props.component="div"]
 * @param {object} [props.sx]               Ghi đè kiểu của khung
 */
export default function ContentCard({ title, icon, action, headingLevel = "h3", component = "div", children, sx }) {
  return (
    <Paper
      variant="outlined"
      component={component}
      sx={{
        p: { xs: 1.75, sm: 2.25 },
        borderRadius: "var(--radius-md)",
        bgcolor: "var(--color-surface)",
        borderColor: "var(--color-border)",
        color: "var(--color-text)",
        minWidth: 0,
        ...sx,
      }}
    >
      {(title || action) && (
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1.25, minHeight: 32 }}>
          {icon && <Box component="span" aria-hidden sx={{ fontSize: 22, lineHeight: 1, display: "inline-flex" }}>{icon}</Box>}
          <Typography component={headingLevel} sx={{ fontWeight: 800, fontSize: "var(--text-lead)", flex: 1, color: "var(--color-text)", minWidth: 0 }}>
            {title}
          </Typography>
          {action}
        </Stack>
      )}
      {children}
    </Paper>
  );
}
