// Admin "Cần giúp đỡ" (#19): xác minh hồ sơ hoàn cảnh trước khi hiện công khai, viết tóm tắt đã bỏ thông tin nhạy cảm,
// chọn ảnh được công khai, xem người đăng ký giúp. Không có tiền/sao kê (chờ UBND/Mặt trận đồng ý).
import React, { useEffect, useState } from "react";
import {
  Alert, Box, Button, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel,
  MenuItem, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography,
} from "@mui/material";
import { URGENCY, STATUS, SUPPORT_TYPES, validateVerify } from "../../features/canGiup/helpLogic.js";
import { plainDate } from "../../features/thuTuc/procedureLogic.js";
import { listRequestsAdmin, listVolunteersAdmin, updateRequestAdmin, friendlyHelpError, isNotReady } from "../../features/canGiup/helpApi";

const SUPPORT_LABEL = { ...Object.fromEntries(SUPPORT_TYPES.map((t) => [t.key, t.label])), money: "Tiền" };

function EditDialog({ request, onClose, onSaved }) {
  const [form, setForm] = useState({});
  const [vols, setVols] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showErr, setShowErr] = useState(false);
  useEffect(() => {
    if (!request) return;
    setForm({ public_summary: request.public_summary || "", public_area: request.public_area || "", public_images: request.public_images || [], verified_by: request.verified_by || "", status: request.status });
    setError(""); setShowErr(false); setVols(null);
    listVolunteersAdmin(request.id).then(setVols).catch(() => setVols([]));
  }, [request]);
  if (!request) return null;
  const errors = validateVerify(form);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const toggleImg = (src) => setForm((f) => ({ ...f, public_images: f.public_images.includes(src) ? f.public_images.filter((x) => x !== src) : [...f.public_images, src] }));

  const save = async (verify) => {
    if (verify && Object.keys(errors).length) { setShowErr(true); return; }
    setBusy(true); setError("");
    const patch = {
      public_summary: form.public_summary.trim() || null, public_area: form.public_area.trim() || null, public_images: form.public_images,
      status: form.status, verified_by: verify ? form.verified_by.trim() : (request.verified_at ? null : form.verified_by.trim() || null),
      verified_at: verify ? (request.verified_at || new Date().toISOString()) : null,
    };
    try { onSaved(await updateRequestAdmin(request.id, patch)); } catch (er) { setError(friendlyHelpError(er)); } finally { setBusy(false); }
  };

  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="md">
      <DialogTitle>{request.title}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {error && <Alert severity="error">{error}</Alert>}
          <Paper variant="outlined" sx={{ p: 2, bgcolor: "action.hover" }}>
            <Typography sx={{ fontWeight: 700 }}>Hồ sơ gốc (chỉ admin thấy)</Typography>
            <Typography variant="body2" sx={{ whiteSpace: "pre-line", mt: 0.5 }}>{request.description}</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {request.location} · Liên hệ: {request.contact_name} – {request.contact_phone} · gửi {plainDate(request.created_at)}
            </Typography>
          </Paper>
          <TextField label="Tóm tắt công khai *" value={form.public_summary} onChange={set("public_summary")} multiline minRows={3}
            error={showErr && !!errors.public_summary} helperText={(showErr && errors.public_summary) || "Viết lại, KHÔNG ghi họ tên, SĐT, số nhà, bệnh án chi tiết."} />
          <TextField label="Khu vực công khai" value={form.public_area} onChange={set("public_area")} helperText="Chỉ ghi tới ấp/khóm, ví dụ: Ấp Phú Hòa." />
          {request.images?.length > 0 && (
            <Box>
              <Typography sx={{ fontWeight: 700 }}>Ảnh được công khai</Typography>
              <Typography variant="caption" color="text.secondary">Chỉ chọn ảnh không lộ mặt, giấy tờ, số nhà.</Typography>
              <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1, mt: 1 }}>
                {request.images.map((src) => (
                  <FormControlLabel key={src} control={<Checkbox checked={form.public_images?.includes(src)} onChange={() => toggleImg(src)} />}
                    label={<Box component="img" src={src} alt="Ảnh hồ sơ" sx={{ height: 80, borderRadius: 1 }} />} />
                ))}
              </Stack>
            </Box>
          )}
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <TextField fullWidth label="Người xác minh (họ tên, đơn vị) *" value={form.verified_by} onChange={set("verified_by")}
              error={showErr && !!errors.verified_by} helperText={showErr && errors.verified_by} />
            <TextField select label="Tình trạng" value={form.status || "pending"} onChange={set("status")} sx={{ minWidth: 200 }}>
              {Object.entries(STATUS).map(([k, v]) => <MenuItem key={k} value={k}>{v}</MenuItem>)}
            </TextField>
          </Stack>
          <Box>
            <Typography sx={{ fontWeight: 700 }}>Người đăng ký giúp</Typography>
            {vols === null ? <CircularProgress size={20} aria-label="Đang tải" /> : vols.length === 0 ? <Typography color="text.secondary">Chưa có.</Typography> : (
              <Box component="ul" sx={{ pl: 2.5, m: 0 }}>
                {vols.map((v) => <li key={v.id}>{v.name} – {v.phone} · {SUPPORT_LABEL[v.support_type]}: {v.description}</li>)}
              </Box>
            )}
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>Đóng</Button>
        <Button onClick={() => save(false)} disabled={busy}>{request.verified_at ? "Gỡ khỏi trang công khai" : "Lưu nháp"}</Button>
        <Button variant="contained" onClick={() => save(true)} disabled={busy}>{request.verified_at ? "Lưu" : "Xác minh và hiện công khai"}</Button>
      </DialogActions>
    </Dialog>
  );
}

export default function HelpRequestsAdmin() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);
  const load = () => {
    setError("");
    listRequestsAdmin().then(setItems).catch((er) => { setItems([]); setError(isNotReady(er) ? "Chưa có bảng requests." : friendlyHelpError(er)); });
  };
  useEffect(load, []);

  return (
    <Box>
      <Typography variant="h5" sx={{ fontWeight: 800 }}>Cần giúp đỡ</Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>Hồ sơ chỉ hiện ở /can-giup-do sau khi xác minh. Người dân không đọc được hồ sơ gốc hay SĐT.</Typography>
      {error && <Alert severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" onClick={load}>Thử lại</Button>}>{error}</Alert>}
      {items === null ? <CircularProgress aria-label="Đang tải" /> : (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead><TableRow><TableCell>Hồ sơ</TableCell><TableCell>Mức</TableCell><TableCell>Tình trạng</TableCell><TableCell>Công khai</TableCell><TableCell>Người giúp</TableCell><TableCell /></TableRow></TableHead>
            <TableBody>
              {items.length === 0 && <TableRow><TableCell colSpan={6}><Typography color="text.secondary" sx={{ py: 2 }}>Chưa có hồ sơ.</Typography></TableCell></TableRow>}
              {items.map((r) => (
                <TableRow key={r.id} hover>
                  <TableCell><b>{r.title}</b><br /><Typography variant="caption" color="text.secondary">{plainDate(r.created_at)}</Typography></TableCell>
                  <TableCell><Chip size="small" color={URGENCY[r.urgency]?.color} label={URGENCY[r.urgency]?.label || r.urgency} /></TableCell>
                  <TableCell>{STATUS[r.status]}</TableCell>
                  <TableCell>{r.verified_at ? <Chip size="small" color="success" label="Đã xác minh" /> : <Chip size="small" label="Chưa" />}</TableCell>
                  <TableCell>{r.volunteers_count}</TableCell>
                  <TableCell align="right"><Button size="small" onClick={() => setEditing(r)}>Xem / xác minh</Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      <EditDialog request={editing} onClose={() => setEditing(null)}
        onSaved={(r) => { setItems((l) => l.map((x) => (x.id === r.id ? r : x))); setEditing(null); }} />
    </Box>
  );
}
