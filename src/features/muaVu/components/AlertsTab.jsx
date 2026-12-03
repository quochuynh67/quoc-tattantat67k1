// Cảnh báo thời tiết / sâu bệnh / nhiễm mặn. Bà con xem; admin & khuyến nông (role "extension") nhập tay.
import React, { useEffect, useState } from "react";
import {
  Box, Paper, Typography, Stack, Chip, Button, Alert, TextField, MenuItem, Switch, FormControlLabel,
  Dialog, DialogTitle, DialogContent, DialogActions, IconButton, CircularProgress,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import { CROPS, CROP_KEYS, todayIso } from "../cropCalendar.js";
import { listAllAlerts, saveAlert, deleteAlert, friendlyError } from "../farmApi";
import { useGlobalToast } from "../../../contexts/ToastContext";

export const ALERT_KIND = {
  weather: { label: "Thời tiết", emoji: "🌦️" },
  pest: { label: "Sâu bệnh", emoji: "🐛" },
  salinity: { label: "Nhiễm mặn", emoji: "🧂" },
  flood: { label: "Lũ / nước nổi", emoji: "🌊" },
  other: { label: "Khác", emoji: "📢" },
};
const SEVERITY = {
  info: { label: "Thông tin", mui: "info" },
  warning: { label: "Cảnh báo", mui: "warning" },
  danger: { label: "Khẩn cấp", mui: "error" },
};
const fmt = (iso) => (iso ? iso.split("-").reverse().join("/") : "");

export function AlertCard({ alert, actions }) {
  const kind = ALERT_KIND[alert.kind] ?? ALERT_KIND.other;
  return (
    <Alert severity={SEVERITY[alert.severity]?.mui ?? "warning"} icon={<span style={{ fontSize: 22 }}>{kind.emoji}</span>} action={actions}
      sx={{ borderRadius: 2, alignItems: "flex-start", "& .MuiAlert-message": { width: "100%" } }}>
      <Stack direction="row" spacing={0.75} sx={{ mb: 0.5, flexWrap: "wrap", gap: 0.5 }}>
        <Chip size="small" label={kind.label} sx={{ height: 20 }} />
        {alert.crops?.map((c) => <Chip key={c} size="small" variant="outlined" label={CROPS[c]?.name ?? c} sx={{ height: 20 }} />)}
        {alert.published === false && <Chip size="small" color="default" label="Nháp" sx={{ height: 20 }} />}
      </Stack>
      <Typography sx={{ fontWeight: 700 }}>{alert.title}</Typography>
      <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>{alert.body}</Typography>
      <Typography variant="caption" sx={{ opacity: 0.8 }}>
        {alert.area ? `${alert.area} · ` : ""}Từ {fmt(alert.valid_from)}{alert.valid_to ? ` đến ${fmt(alert.valid_to)}` : ""}
      </Typography>
    </Alert>
  );
}

function AlertDialog({ open, alert, onClose, onSaved }) {
  const blank = { kind: "pest", severity: "warning", title: "", body: "", crops: [], area: "", valid_from: todayIso(), valid_to: "", published: true };
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (open) { setForm(alert ? { ...blank, ...alert, area: alert.area ?? "", valid_to: alert.valid_to ?? "" } : blank); setError(""); }
  }, [open, alert]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async () => {
    if (form.title.trim().length < 3) { setError("Tiêu đề ít nhất 3 ký tự."); return; }
    if (!form.body.trim()) { setError("Nhập nội dung khuyến cáo."); return; }
    if (form.valid_to && form.valid_to < form.valid_from) { setError("Ngày hết hiệu lực phải sau ngày bắt đầu."); return; }
    setBusy(true);
    try {
      const saved = await saveAlert({
        id: alert?.id, kind: form.kind, severity: form.severity, title: form.title.trim().slice(0, 200), body: form.body.trim().slice(0, 4000),
        crops: form.crops, area: form.area.trim().slice(0, 200) || null, valid_from: form.valid_from, valid_to: form.valid_to || null, published: form.published,
      });
      onSaved(saved);
    } catch (err) { setError(friendlyError(err)); } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>{alert ? "Sửa cảnh báo" : "Thêm cảnh báo"}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Stack spacing={2} sx={{ mt: 1 }}>
          <Stack direction="row" spacing={1}>
            <TextField select label="Loại" value={form.kind} onChange={set("kind")} sx={{ flex: 1 }}>
              {Object.entries(ALERT_KIND).map(([k, v]) => <MenuItem key={k} value={k}>{v.emoji} {v.label}</MenuItem>)}
            </TextField>
            <TextField select label="Mức độ" value={form.severity} onChange={set("severity")} sx={{ flex: 1 }}>
              {Object.entries(SEVERITY).map(([k, v]) => <MenuItem key={k} value={k}>{v.label}</MenuItem>)}
            </TextField>
          </Stack>
          <TextField label="Tiêu đề" value={form.title} onChange={set("title")} placeholder="VD: Rầy nâu tăng mật độ trên lúa Đông Xuân" slotProps={{ htmlInput: { maxLength: 200 } }} />
          <TextField label="Nội dung khuyến cáo" value={form.body} onChange={set("body")} multiline minRows={4} slotProps={{ htmlInput: { maxLength: 4000 } }} />
          <TextField select label="Áp dụng cho" value={form.crops} onChange={(e) => setForm((f) => ({ ...f, crops: e.target.value }))}
            slotProps={{ select: { multiple: true } }} helperText="Bỏ trống = mọi cây/con">
            {CROP_KEYS.map((k) => <MenuItem key={k} value={k}>{CROPS[k].emoji} {CROPS[k].name}</MenuItem>)}
          </TextField>
          <TextField label="Khu vực" value={form.area} onChange={set("area")} placeholder="VD: Xã Phú Thạnh, Phú Bình" slotProps={{ htmlInput: { maxLength: 200 } }} />
          <Stack direction="row" spacing={1}>
            <TextField type="date" label="Hiệu lực từ" value={form.valid_from} onChange={set("valid_from")} sx={{ flex: 1 }} slotProps={{ inputLabel: { shrink: true } }} />
            <TextField type="date" label="Đến (tùy chọn)" value={form.valid_to} onChange={set("valid_to")} sx={{ flex: 1 }} slotProps={{ inputLabel: { shrink: true } }} />
          </Stack>
          <FormControlLabel control={<Switch checked={form.published} onChange={(e) => setForm((f) => ({ ...f, published: e.target.checked }))} />} label="Đăng công khai" />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>Hủy</Button>
        <Button variant="contained" onClick={save} disabled={busy}>Lưu</Button>
      </DialogActions>
    </Dialog>
  );
}

function AlertsManager({ onChanged }) {
  const toast = useGlobalToast();
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState({ open: false, alert: null });

  useEffect(() => {
    listAllAlerts().then(setItems).catch((err) => setError(friendlyError(err)));
  }, []);

  const onSaved = (saved) => {
    setItems((list) => [saved, ...(list || []).filter((a) => a.id !== saved.id)]);
    setDialog({ open: false, alert: null });
    toast.show("Đã lưu cảnh báo", "success");
    onChanged();
  };
  const remove = async (a) => {
    if (!window.confirm(`Xóa cảnh báo "${a.title}"?`)) return;
    try {
      await deleteAlert(a.id);
      setItems((list) => list.filter((x) => x.id !== a.id));
      onChanged();
    } catch (err) { toast.show(friendlyError(err), "error"); }
  };

  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3, mt: 3, bgcolor: "var(--color-surface)" }}>
      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 2 }}>
        <Typography variant="h6" sx={{ fontWeight: 700 }}>🛠️ Quản lý cảnh báo (khuyến nông)</Typography>
        <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={() => setDialog({ open: true, alert: null })}>Thêm</Button>
      </Stack>
      {error && <Alert severity="error">{error}</Alert>}
      {!items && !error && <CircularProgress size={24} />}
      <Stack spacing={1.5}>
        {items?.map((a) => (
          <AlertCard key={a.id} alert={a} actions={
            <Stack direction="row">
              <IconButton size="small" aria-label="Sửa" onClick={() => setDialog({ open: true, alert: a })}><EditIcon fontSize="small" /></IconButton>
              <IconButton size="small" aria-label="Xóa" onClick={() => remove(a)}><DeleteOutlineIcon fontSize="small" /></IconButton>
            </Stack>
          } />
        ))}
        {items?.length === 0 && <Typography variant="body2" sx={{ color: "var(--color-text-subtle)" }}>Chưa có cảnh báo nào.</Typography>}
      </Stack>
      <AlertDialog open={dialog.open} alert={dialog.alert} onClose={() => setDialog({ open: false, alert: null })} onSaved={onSaved} />
    </Paper>
  );
}

export default function AlertsTab({ alerts, alertsError, seasons, canManage, reloadAlerts }) {
  const [onlyMine, setOnlyMine] = useState(false);
  const myCrops = new Set(seasons.map((s) => s.crop_key));
  const shown = onlyMine ? alerts.filter((a) => !a.crops?.length || a.crops.some((c) => myCrops.has(c))) : alerts;

  return (
    <Box>
      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 2, flexWrap: "wrap", gap: 1 }}>
        <Typography variant="body2" sx={{ color: "var(--color-text-subtle)" }}>
          Do cán bộ khuyến nông địa phương cập nhật theo mùa.
        </Typography>
        {myCrops.size > 0 && (
          <FormControlLabel control={<Switch checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} />} label="Chỉ cây/con của tôi" />
        )}
      </Stack>
      {alertsError && <Alert severity="error" sx={{ mb: 2 }}>{alertsError}</Alert>}
      {!alertsError && shown.length === 0 && (
        <Paper variant="outlined" sx={{ p: 3, textAlign: "center", borderRadius: 3, bgcolor: "var(--color-surface)" }}>
          <Typography sx={{ fontSize: 36 }}>✅</Typography>
          <Typography>Hiện chưa có cảnh báo nào.</Typography>
        </Paper>
      )}
      <Stack spacing={1.5}>{shown.map((a) => <AlertCard key={a.id} alert={a} />)}</Stack>
      {canManage && <AlertsManager onChanged={reloadAlerts} />}
    </Box>
  );
}
