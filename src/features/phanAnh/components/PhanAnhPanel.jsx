// Ba việc của người dân: gửi phản ánh, tra cứu theo mã, xem bản đồ. Dùng ở /phan-anh và tab "Phản ánh" của /phu-tan-hom-nay.
import React, { useState } from "react";
import { Box, Tab, Tabs } from "@mui/material";
import ReportForm from "./ReportForm";
import ReportLookup from "./ReportLookup";
import PublicReportMap from "./PublicReportMap";

export default function PhanAnhPanel({ initialTab = "gui", initialCode = "", onStateChange }) {
  const [tab, setTab] = useState(initialCode ? "tra-cuu" : initialTab);
  const [code, setCode] = useState(initialCode);

  const go = (nextTab, nextCode = code) => {
    setTab(nextTab);
    setCode(nextCode);
    onStateChange?.({ tab: nextTab, code: nextTab === "tra-cuu" ? nextCode : "" });
  };

  return (
    <Box>
      <Tabs value={tab} onChange={(_, v) => go(v)} variant="fullWidth" sx={{ mb: 2 }}>
        <Tab value="gui" label="📝 Gửi phản ánh" />
        <Tab value="tra-cuu" label="🔎 Tra cứu" />
        <Tab value="ban-do" label="🗺️ Bản đồ" />
      </Tabs>
      {tab === "gui" && <ReportForm onTrack={(c) => go("tra-cuu", c)} />}
      {tab === "tra-cuu" && <ReportLookup initialCode={code} onCodeChange={(c) => { setCode(c); onStateChange?.({ tab: "tra-cuu", code: c }); }} />}
      {tab === "ban-do" && <PublicReportMap />}
    </Box>
  );
}
