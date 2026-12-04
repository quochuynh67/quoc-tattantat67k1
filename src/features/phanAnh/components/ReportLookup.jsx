// Tra cứu tiến độ theo mã PA-XXXXXXXX.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Box, Button, Chip, CircularProgress, Paper, Stack, Step, StepContent, StepLabel, Stepper, TextField, Typography } from "@mui/material";
import { CATEGORY_BY_KEY, STATUS_BY_KEY, PROGRESS_STEPS, normalizeCode, isValidCode, friendlyReportError, formatDuration, codeFormatMessage, lookupOutcome, NOT_FOUND_MESSAGE } from "../reportLogic.js";
import { lookupReport, signPhotoUrls } from "../reportApi";
import { myCodes } from "./myCodes";

const fmt = (iso) => (iso ? new Date(iso).toLocaleString("vi-VN", { hour12: false, dateStyle: "short", timeStyle: "short" }) : "");

export function StatusChip({ status, size = "small" }) {
  const s = STATUS_BY_KEY[status] || { label: status, color: "default" };
  return <Chip size={size} label={s.label} color={s.color} variant={status === "new" ? "outlined" : "filled"} />;
}

export function PhotoStrip({ urls }) {
  if (!urls?.length) return null;
  return (
    <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1, mt: 1 }}>
      {urls.map((u, i) => (
        <a key={u} href={u} target="_blank" rel="noopener noreferrer">
          <img src={u} alt={`Ảnh ${i + 1}`} style={{ width: 96, height: 96, objectFit: "cover", borderRadius: 8 }} />
        </a>
      ))}
    </Stack>
  );
}

export default function ReportLookup({ initialCode = "", onCodeChange }) {
  const [input, setInput] = useState(initialCode);
  const [state, setState] = useState({ loading: false, error: "", report: null, searched: "" });
  const [resultUrls, setResultUrls] = useState([]);
  const saved = myCodes();
  const onCodeChangeRef = useRef(onCodeChange);
  onCodeChangeRef.current = onCodeChange;
  const firstCode = useRef(initialCode);
  const seq = useRef(0);

  const search = useCallback(async (raw) => {
    const code = normalizeCode(raw);
    if (!isValidCode(code)) { setState({ loading: false, error: codeFormatMessage(raw), report: null, searched: "" }); return; }
    setInput(code);
    onCodeChangeRef.current?.(code);
    const mine = ++seq.current; // bỏ kết quả của lần tra cứu cũ về muộn
    setState((s) => ({ ...s, loading: true, error: "" }));
    setResultUrls([]);
    try {
      const { report } = lookupOutcome(await lookupReport(code));
      if (mine !== seq.current) return;
      setState({ loading: false, error: "", report, searched: code });
      if (!report?.result_photos.length) return; // không có mã (#41) hoặc không có ảnh kết quả
      // Ảnh kết quả là phần thêm: ký URL lỗi thì vẫn hiện tiến độ
      const urls = await signPhotoUrls(report.result_photos).catch(() => ({}));
      if (mine !== seq.current) return;
      setResultUrls(report.result_photos.map((p) => urls[p]).filter(Boolean));
    } catch (err) {
      if (mine !== seq.current) return;
      setState({ loading: false, error: friendlyReportError(err), report: null, searched: code });
    }
  }, []);

  // Chỉ tự tra cứu một lần với mã trên URL
  useEffect(() => { if (firstCode.current) search(firstCode.current); }, [search]);

  const r = state.report;
  const rejected = r?.status === "rejected";
  const activeStep = r ? (rejected ? 1 : PROGRESS_STEPS.indexOf(r.status)) : 0;
  const eventsFor = (status) => (r?.events || []).filter((e) => e.status === status);
  const stepTime = { new: r?.created_at, received: r?.received_at, processing: r?.processing_at, done: r?.done_at };

  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3 }}>
      <Typography variant="h6" sx={{ mb: 1.5 }}>Tra cứu phản ánh</Typography>
      <Stack component="form" direction="row" spacing={1} onSubmit={(e) => { e.preventDefault(); search(input); }}>
        <TextField size="small" fullWidth label="Mã tra cứu" placeholder="PA-XXXXXXXX" value={input}
          onChange={(e) => setInput(e.target.value)} slotProps={{ htmlInput: { style: { textTransform: "uppercase", fontFamily: "monospace" }, maxLength: 16, autoCapitalize: "characters", autoComplete: "off", spellCheck: false } }} />
        <Button type="submit" variant="contained" disabled={state.loading}>Tra cứu</Button>
      </Stack>
      {saved.length > 0 && (
        <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.5, mt: 1 }} alignItems="center">
          <Typography variant="caption" color="text.secondary">Đã gửi từ máy này:</Typography>
          {saved.map((c) => <Chip key={c} size="small" label={c} onClick={() => search(c)} sx={{ fontFamily: "monospace" }} />)}
        </Stack>
      )}

      {state.loading && <Box sx={{ textAlign: "center", py: 3 }}><CircularProgress size={28} /></Box>}
      {state.error && <Alert severity="warning" sx={{ mt: 2 }}>{state.error}</Alert>}
      {!state.loading && state.searched && !r && !state.error && (
        <Alert severity="info" sx={{ mt: 2 }}><b>{state.searched}</b>: {NOT_FOUND_MESSAGE}</Alert>
      )}

      {r && !state.loading && (
        <Box sx={{ mt: 2 }}>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ flexWrap: "wrap", rowGap: 1 }}>
            <Typography sx={{ fontFamily: "monospace", fontWeight: 700 }}>{r.code}</Typography>
            <StatusChip status={r.status} />
            <Chip size="small" variant="outlined" label={`${CATEGORY_BY_KEY[r.category]?.icon || ""} ${CATEGORY_BY_KEY[r.category]?.label || r.category}`} />
          </Stack>
          <Typography sx={{ mt: 1, whiteSpace: "pre-wrap" }}>{r.description}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            📍 {[r.location_text, r.hamlet].filter(Boolean).join(" · ") || (r.has_location ? "Đã ghim trên bản đồ" : "—")}
            {r.photo_count ? ` · ${r.photo_count} ảnh đính kèm` : ""} · Gửi lúc {fmt(r.created_at)}
          </Typography>

          <Stepper activeStep={activeStep} orientation="vertical" sx={{ mt: 2 }}>
            {(rejected ? ["new", "rejected"] : PROGRESS_STEPS).map((key, i) => (
              <Step key={key} completed={i < activeStep || (i === activeStep && ["done", "rejected"].includes(key))} expanded>
                <StepLabel error={key === "rejected"} optional={stepTime[key] || (key === "rejected" && r.done_at)
                  ? <Typography variant="caption">{fmt(stepTime[key] || r.done_at)}</Typography> : null}>
                  {STATUS_BY_KEY[key].label}
                </StepLabel>
                <StepContent>
                  {eventsFor(key).filter((e) => e.note).map((e, j) => (
                    <Typography key={j} variant="body2" color="text.secondary" sx={{ whiteSpace: "pre-wrap" }}>💬 {e.note}</Typography>
                  ))}
                </StepContent>
              </Step>
            ))}
          </Stepper>

          {["done", "rejected"].includes(r.status) && (
            <Alert severity={rejected ? "warning" : "success"} sx={{ mt: 2 }}>
              <b>{rejected ? "Lý do không xử lý" : "Kết quả xử lý"}:</b> {r.result_note || "—"}
              {r.status === "done" && r.done_at && <> (sau {formatDuration((new Date(r.done_at) - new Date(r.created_at)) / 36e5)})</>}
              <PhotoStrip urls={resultUrls} />
            </Alert>
          )}
        </Box>
      )}
    </Paper>
  );
}
