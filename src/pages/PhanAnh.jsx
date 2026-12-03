// src/pages/PhanAnh.jsx – Phản ánh, kiến nghị của người dân (/phan-anh, /phan-anh?ma=PA-XXXXXXXX)
import React from "react";
import { Helmet } from "react-helmet-async";
import { useSearchParams } from "react-router-dom";
import { Container, Typography } from "@mui/material";
import PhanAnhPanel from "../features/phanAnh/components/PhanAnhPanel";

const TABS = ["gui", "tra-cuu", "ban-do"];

export default function PhanAnh() {
  const [params, setParams] = useSearchParams();
  const code = params.get("ma") || "";
  const tab = TABS.includes(params.get("tab")) ? params.get("tab") : "gui";

  const sync = ({ tab: t, code: c }) => {
    const next = {};
    if (t !== "gui") next.tab = t;
    if (c) next.ma = c;
    setParams(next, { replace: true });
  };

  return (
    <Container maxWidth="md" sx={{ py: { xs: 2, md: 4 } }}>
      <Helmet>
        <title>Phản ánh, kiến nghị | Phú Tân</title>
        <meta name="description" content="Gửi phản ánh đường sá, rác thải, điện, an ninh… cho chính quyền xã Phú Tân và tra cứu tiến độ xử lý theo mã." />
      </Helmet>
      <Typography variant="h4" component="h1" sx={{ fontWeight: 800 }}>Phản ánh, kiến nghị</Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        Bà con báo việc quanh mình; cán bộ tiếp nhận, xử lý và cập nhật kết quả để ai cũng theo dõi được.
      </Typography>
      <PhanAnhPanel initialTab={tab} initialCode={code} onStateChange={sync} />
    </Container>
  );
}
