// Khung tải dùng chung: các thanh skeleton, báo cho trình đọc màn hình là đang tải.
import React from "react";
import { Skeleton, Stack } from "@mui/material";

/**
 * @param {object} props
 * @param {number} [props.rows=3]       Số thanh
 * @param {number} [props.height=44]    Chiều cao mỗi thanh (px)
 * @param {string} [props.label="Đang tải"]
 */
export default function LoadingSkeleton({ rows = 3, height = 44, label = "Đang tải", sx }) {
  return (
    <Stack spacing={1} role="status" aria-busy="true" aria-label={label} sx={sx}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} variant="rounded" height={height} animation="wave" sx={{ borderRadius: "var(--radius-sm)" }} />
      ))}
    </Stack>
  );
}
