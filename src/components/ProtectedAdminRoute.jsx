import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import { useAdminAuth } from "../contexts/AdminAuthContext";

export default function ProtectedAdminRoute({ children }) {
  const { isLoggedIn, isAdmin, isReportStaff, loading } = useAdminAuth();
  const location = useLocation();

  if (loading) {
    return (
      <Box sx={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!isLoggedIn) {
    return <Navigate to="/admin-login" replace />;
  }

  // Cán bộ (role officer) chỉ dùng trang xử lý phản ánh
  if (!isAdmin && isReportStaff) {
    return location.pathname.startsWith("/admin/phan-anh") ? children : <Navigate to="/admin/phan-anh" replace />;
  }

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  return children;
}
