// src/pages/DanhBa.jsx – Danh bạ xã Phú Tân (/danh-ba)
import React from "react";
import { Helmet } from "react-helmet-async";
import { useSearchParams } from "react-router-dom";
import { Container, Typography } from "@mui/material";
import DirectoryPanel from "../features/danhBa/components/DirectoryPanel";

export default function DanhBa() {
  // /danh-ba?q=… (từ trang Tìm kiếm #40): điền sẵn ô tìm
  const [params] = useSearchParams();
  return (
    <Container maxWidth="lg" sx={{ py: { xs: 2, md: 4 } }}>
      <Helmet>
        <title>Danh bạ xã | Phú Tân</title>
        <meta name="description" content="Số điện thoại, địa chỉ, giờ làm việc của UBND xã, trạm y tế, trường học, trưởng ấp/khóm và đường dây nóng ở Phú Tân. Bấm gọi, nhắn Zalo, chỉ đường." />
      </Helmet>
      <Typography variant="h4" component="h1" sx={{ fontWeight: 800 }}>Danh bạ xã</Typography>
      <Typography sx={{ mb: 2, color: "var(--color-text-subtle)", fontSize: "var(--text-body)" }}>
        Số điện thoại, địa chỉ và giờ làm việc của cơ quan, trường học, ấp/khóm. Khẩn cấp: gọi 113 (công an), 114 (cứu hỏa), 115 (cấp cứu).
      </Typography>
      <DirectoryPanel initialQuery={params.get("q") || ""} />
    </Container>
  );
}
