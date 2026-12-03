// Trạng thái lỗi dùng chung: hộp báo lỗi (role="alert") + nút "Thử lại" ≥ 44px.
import React from "react";
import { Alert, Button } from "@mui/material";

/**
 * @param {object} props
 * @param {React.ReactNode} props.message     Lời báo lỗi dễ hiểu cho người dân (không in mã lỗi kỹ thuật)
 * @param {() => void} [props.onRetry]        Có thì hiện nút thử lại
 * @param {string} [props.retryLabel="Thử lại"]
 */
export default function ErrorState({ message, onRetry, retryLabel = "Thử lại", sx }) {
  return (
    <Alert severity="error" sx={{ fontSize: "var(--text-body)", alignItems: "center", ...sx }}
      action={onRetry && (
        <Button color="inherit" size="small" onClick={onRetry} sx={{ minHeight: "var(--touch-target)", whiteSpace: "nowrap", fontWeight: 700 }}>
          {retryLabel}
        </Button>
      )}>
      {message}
    </Alert>
  );
}
