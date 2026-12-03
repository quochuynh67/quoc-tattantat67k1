// Nút dùng chung: MUI Button bảo đảm vùng bấm ≥ 44px và chữ ≥ 16px.
// Dùng y như <Button> của MUI (variant, color, startIcon, component={RouterLink}, href…).
import React, { forwardRef } from "react";
import { Button } from "@mui/material";

const AppButton = forwardRef(function AppButton({ sx, ...props }, ref) {
  return (
    <Button ref={ref} {...props}
      sx={{ minHeight: "var(--touch-target)", minWidth: "var(--touch-target)", fontSize: "var(--text-body)", fontWeight: 700, borderRadius: "var(--radius-sm)", ...sx }} />
  );
});

export default AppButton;
