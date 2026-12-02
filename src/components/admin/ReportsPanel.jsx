// Danh sách báo cáo vi phạm cho admin
import React, { useEffect, useState } from "react";
import { Box, Button, Chip, Paper, Typography } from "@mui/material";
import { supabase } from "../../lib/supabaseClient";
import { REPORT_REASONS } from "../../lib/reportReasons";

export default function ReportsPanel() {
  const [reports, setReports] = useState([]);

  useEffect(() => {
    supabase.from("content_reports").select("*").order("created_at", { ascending: false }).limit(50)
      .then(({ data }) => setReports(data || []));
  }, []);

  const handleResolve = async (id) => {
    const { error } = await supabase.from("content_reports").delete().eq("id", id);
    if (!error) setReports((prev) => prev.filter((r) => r.id !== id));
  };

  if (reports.length === 0) return null;

  return (
    <Paper variant="outlined" sx={{ p: 2.5, mb: 3, borderRadius: 3 }}>
      <Typography variant="h6" fontWeight={700} sx={{ mb: 1.5 }}>Báo cáo vi phạm ({reports.length})</Typography>
      {reports.map((r) => (
        <Box key={r.id} sx={{ display: "flex", alignItems: "center", gap: 1.5, py: 1, borderTop: "1px solid", borderColor: "divider", flexWrap: "wrap" }}>
          <Chip size="small" color="warning" label={REPORT_REASONS[r.reason] || r.reason} />
          <Typography variant="body2" sx={{ flex: 1, minWidth: 200 }}>
            {r.content_type === "post" ? "Bài" : "Vlog"}{" "}
            <a href={r.content_type === "post" ? `/post-detail/${encodeURIComponent(r.content_id)}` : `/vlogs?v=${encodeURIComponent(r.content_id)}`} target="_blank" rel="noopener noreferrer">{r.content_id}</a>
            {r.details ? `: ${r.details}` : ""}
          </Typography>
          <Typography variant="caption" color="text.secondary">{new Date(r.created_at).toLocaleString("vi-VN")}</Typography>
          <Button size="small" onClick={() => handleResolve(r.id)}>Đã xử lý</Button>
        </Box>
      ))}
    </Paper>
  );
}
