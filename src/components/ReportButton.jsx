// Nút "Báo cáo vi phạm" cho bài viết và vlog
import React, { useState } from "react";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, TextField } from "@mui/material";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";
import Turnstile from "./Turnstile";
import { submitPublicForm } from "../lib/publicForms";
import { REPORT_REASONS } from "../lib/reportReasons";

export function ReportDialog({ open, onClose, contentType, contentId }) {
  const [reason, setReason] = useState("spam");
  const [details, setDetails] = useState("");
  const [token, setToken] = useState("");
  const [resetKey, setResetKey] = useState(0);
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState(null);

  const handleSend = async () => {
    setSending(true);
    const { error } = await submitPublicForm("report", {
      content_type: contentType,
      content_id: String(contentId),
      reason,
      details: details.trim() || null,
    }, token);
    setSending(false);
    setResetKey((k) => k + 1);
    setStatus(error ? { severity: "error", text: error.message } : { severity: "success", text: "Đã gửi báo cáo. Cảm ơn bạn!" });
    if (!error) setDetails("");
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Báo cáo vi phạm</DialogTitle>
      <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2, pt: "8px !important" }}>
        <TextField select label="Lý do" value={reason} onChange={(e) => setReason(e.target.value)}>
          {Object.entries(REPORT_REASONS).map(([key, label]) => <MenuItem key={key} value={key}>{label}</MenuItem>)}
        </TextField>
        <TextField label="Chi tiết (không bắt buộc)" value={details} onChange={(e) => setDetails(e.target.value)} multiline minRows={3} slotProps={{ htmlInput: { maxLength: 1000 } }} />
        <Turnstile onToken={setToken} resetKey={resetKey} />
        {status && <Alert severity={status.severity}>{status.text}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Đóng</Button>
        <Button variant="contained" onClick={handleSend} disabled={sending || status?.severity === "success"}>Gửi</Button>
      </DialogActions>
    </Dialog>
  );
}

export default function ReportButton({ contentType, contentId }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="small" color="inherit" startIcon={<FlagOutlinedIcon />} onClick={() => setOpen(true)} sx={{ textTransform: "none", opacity: 0.7 }}>
        Báo cáo vi phạm
      </Button>
      {open && <ReportDialog open onClose={() => setOpen(false)} contentType={contentType} contentId={contentId} />}
    </>
  );
}
