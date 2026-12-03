// Sổ mùa vụ: danh sách vụ, chi phí / thu nhập / nhật ký của vụ đang chọn, xuất Excel.
import React, { useMemo, useState } from "react";
import {
  Box, Paper, Typography, Button, Stack, Chip, TextField, MenuItem, ToggleButtonGroup, ToggleButton,
  Dialog, DialogTitle, DialogContent, DialogActions, IconButton, Alert, Grid,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import EditIcon from "@mui/icons-material/Edit";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import { CROPS, CROP_KEYS, todayIso } from "../cropCalendar.js";
import {
  KIND_LABEL, COST_CATEGORIES, INCOME_CATEGORIES, LOG_CATEGORIES,
  summarize, formatVnd, parseAmount, entriesToCsv, downloadText,
} from "../ledger.js";
import { createSeason, updateSeason, deleteSeason, createEntry, deleteEntry, friendlyError } from "../farmApi";
import { useGlobalToast } from "../../../contexts/ToastContext";

const CATEGORIES = { cost: COST_CATEGORIES, income: INCOME_CATEGORIES, log: LOG_CATEGORIES };
const KIND_COLOR = { cost: "#b45309", income: "#15803d", log: "#475569" };

function SeasonDialog({ open, season, onClose, onSaved }) {
  const toast = useGlobalToast();
  const blank = { name: "", crop_key: "lua", area: "", area_unit: "công", start_date: todayIso(), end_date: "", notes: "" };
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  React.useEffect(() => {
    if (open) {
      setForm(season ? { ...blank, ...season, area: season.area ?? "", end_date: season.end_date ?? "", notes: season.notes ?? "" } : blank);
      setError("");
    }
  }, [open, season]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async () => {
    const name = form.name.trim() || `${CROPS[form.crop_key].name} ${form.start_date.slice(0, 4)}`;
    if (!form.start_date) { setError("Chọn ngày bắt đầu."); return; }
    if (form.end_date && form.end_date < form.start_date) { setError("Ngày kết thúc phải sau ngày bắt đầu."); return; }
    const area = form.area === "" ? null : Number(String(form.area).replace(",", "."));
    if (area !== null && !(area >= 0)) { setError("Diện tích không hợp lệ."); return; }
    const payload = {
      name: name.slice(0, 120), crop_key: form.crop_key, area, area_unit: form.area_unit.slice(0, 20) || "công",
      start_date: form.start_date, end_date: form.end_date || null, notes: form.notes.trim().slice(0, 2000) || null,
    };
    setBusy(true);
    try {
      const saved = season ? await updateSeason(season.id, payload) : await createSeason(payload);
      onSaved(saved);
      toast.show(season ? "Đã lưu vụ" : "Đã tạo vụ mới", "success");
    } catch (err) { setError(friendlyError(err)); } finally { setBusy(false); }
  };

  const crop = CROPS[form.crop_key];
  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle>{season ? "Sửa vụ" : "Thêm vụ mới"}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField select label="Cây / con" value={form.crop_key} onChange={set("crop_key")}>
            {CROP_KEYS.map((k) => <MenuItem key={k} value={k}>{CROPS[k].emoji} {CROPS[k].name}</MenuItem>)}
          </TextField>
          <TextField label="Tên vụ" value={form.name} onChange={set("name")} placeholder={`VD: ${crop.name} Đông Xuân 2026–2027`} slotProps={{ htmlInput: { maxLength: 120 } }} />
          <TextField type="date" label={crop.anchor} value={form.start_date} onChange={set("start_date")} slotProps={{ inputLabel: { shrink: true } }}
            helperText="Lịch nhắc việc tính theo ngày này" />
          <Stack direction="row" spacing={1}>
            <TextField label="Diện tích" value={form.area} onChange={set("area")} inputMode="decimal" sx={{ flex: 2 }} />
            <TextField label="Đơn vị" value={form.area_unit} onChange={set("area_unit")} sx={{ flex: 1 }} slotProps={{ htmlInput: { maxLength: 20 } }} />
          </Stack>
          <TextField type="date" label="Ngày kết thúc (nếu đã xong vụ)" value={form.end_date} onChange={set("end_date")} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField label="Ghi chú" value={form.notes} onChange={set("notes")} multiline minRows={2} slotProps={{ htmlInput: { maxLength: 2000 } }} />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>Hủy</Button>
        <Button variant="contained" onClick={save} disabled={busy}>Lưu</Button>
      </DialogActions>
    </Dialog>
  );
}

function EntryForm({ season, onAdded }) {
  const [kind, setKind] = useState("cost");
  const [form, setForm] = useState({ entry_date: todayIso(), category: "", description: "", amount: "", quantity: "", unit: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    const description = form.description.trim() || form.category;
    if (!description) { setError("Nhập nội dung."); return; }
    const amount = parseAmount(form.amount);
    if (kind !== "log" && amount === null) { setError("Nhập số tiền, ví dụ 1.500.000 hoặc 1,5tr."); return; }
    if (kind === "log" && form.amount.trim() && amount === null) { setError("Số tiền không hợp lệ."); return; }
    const quantity = form.quantity.trim() === "" ? null : Number(form.quantity.replace(",", "."));
    if (quantity !== null && !(quantity >= 0)) { setError("Số lượng không hợp lệ."); return; }
    setBusy(true);
    try {
      const saved = await createEntry({
        season_id: season.id, kind, entry_date: form.entry_date || todayIso(), category: form.category || null,
        description: description.slice(0, 1000), amount, quantity, unit: form.unit.trim().slice(0, 20) || null,
      });
      onAdded(saved);
      setForm((f) => ({ ...f, description: "", amount: "", quantity: "" }));
    } catch (err) { setError(friendlyError(err)); } finally { setBusy(false); }
  };

  return (
    <Box component="form" onSubmit={submit}>
      <ToggleButtonGroup exclusive size="small" value={kind} onChange={(_, v) => v && (setKind(v), setForm((f) => ({ ...f, category: "" })))} sx={{ mb: 1.5, flexWrap: "wrap" }}>
        {Object.entries(KIND_LABEL).map(([k, label]) => <ToggleButton key={k} value={k}>{label}</ToggleButton>)}
      </ToggleButtonGroup>
      {error && <Alert severity="error" sx={{ mb: 1.5 }}>{error}</Alert>}
      <Grid container spacing={1.5}>
        <Grid size={{ xs: 6, sm: 3 }}>
          <TextField type="date" label="Ngày" value={form.entry_date} onChange={set("entry_date")} fullWidth size="small" slotProps={{ inputLabel: { shrink: true } }} />
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <TextField select label="Hạng mục" value={form.category} onChange={set("category")} fullWidth size="small">
            <MenuItem value="">—</MenuItem>
            {CATEGORIES[kind].map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField label={kind === "log" ? "Ghi chép (đã làm gì, thấy gì)" : "Nội dung"} value={form.description} onChange={set("description")} fullWidth size="small"
            multiline={kind === "log"} slotProps={{ htmlInput: { maxLength: 1000 } }} />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <TextField label={kind === "log" ? "Số tiền (nếu có)" : "Số tiền"} value={form.amount} onChange={set("amount")} fullWidth size="small"
            placeholder="1.500.000 hoặc 1,5tr" inputMode="decimal" />
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <TextField label="Số lượng" value={form.quantity} onChange={set("quantity")} fullWidth size="small" inputMode="decimal" />
        </Grid>
        <Grid size={{ xs: 6, sm: 2 }}>
          <TextField label="Đơn vị" value={form.unit} onChange={set("unit")} fullWidth size="small" placeholder="kg, bao…" slotProps={{ htmlInput: { maxLength: 20 } }} />
        </Grid>
        <Grid size={{ xs: 12, sm: 3 }}>
          <Button type="submit" variant="contained" fullWidth startIcon={<AddIcon />} disabled={busy} sx={{ height: "100%" }}>Ghi sổ</Button>
        </Grid>
      </Grid>
    </Box>
  );
}

export default function SeasonBook({ seasons, entries, setSeasons, setEntries }) {
  const toast = useGlobalToast();
  const [selectedId, setSelectedId] = useState(null);
  const [dialog, setDialog] = useState({ open: false, season: null });
  const [filter, setFilter] = useState("all");

  const selected = seasons.find((s) => s.id === selectedId) || seasons[0] || null;
  const seasonEntries = useMemo(() => entries.filter((e) => e.season_id === selected?.id), [entries, selected?.id]);
  const total = useMemo(() => summarize(seasonEntries), [seasonEntries]);
  const shown = filter === "all" ? seasonEntries : seasonEntries.filter((e) => e.kind === filter);

  const onSeasonSaved = (saved) => {
    setSeasons((list) => {
      const exists = list.some((s) => s.id === saved.id);
      return (exists ? list.map((s) => (s.id === saved.id ? saved : s)) : [saved, ...list])
        .sort((a, b) => b.start_date.localeCompare(a.start_date));
    });
    setSelectedId(saved.id);
    setDialog({ open: false, season: null });
  };

  const removeSeason = async () => {
    if (!selected || !window.confirm(`Xóa vụ "${selected.name}" và toàn bộ ${seasonEntries.length} dòng ghi chép? Không khôi phục được.`)) return;
    try {
      await deleteSeason(selected.id);
      setSeasons((list) => list.filter((s) => s.id !== selected.id));
      setEntries((list) => list.filter((e) => e.season_id !== selected.id));
      setSelectedId(null);
      toast.show("Đã xóa vụ", "success");
    } catch (err) { toast.show(friendlyError(err), "error"); }
  };

  const removeEntry = async (entry) => {
    if (!window.confirm("Xóa dòng này?")) return;
    try {
      await deleteEntry(entry.id);
      setEntries((list) => list.filter((e) => e.id !== entry.id));
    } catch (err) { toast.show(friendlyError(err), "error"); }
  };

  const exportExcel = (all) => {
    const ss = all ? seasons : [selected];
    const ids = new Set(ss.map((s) => s.id));
    const name = all ? "so-mua-vu" : `so-mua-vu-${selected.name}`;
    downloadText(`${name.replace(/[^\p{L}\p{N}-]+/gu, "-")}-${todayIso()}.csv`, entriesToCsv(ss, entries.filter((e) => ids.has(e.season_id))), "text/csv;charset=utf-8");
  };

  if (seasons.length === 0) {
    return (
      <Paper variant="outlined" sx={{ p: 4, textAlign: "center", borderRadius: 3, bgcolor: "var(--color-surface)" }}>
        <Typography sx={{ fontSize: 44 }}>📒</Typography>
        <Typography variant="h6" sx={{ fontWeight: 700 }}>Chưa có vụ nào</Typography>
        <Typography variant="body2" sx={{ color: "var(--color-text-subtle)", mb: 2 }}>
          Tạo vụ đầu tiên để ghi chi phí, thu nhập, nhật ký và nhận lịch nhắc việc.
        </Typography>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setDialog({ open: true, season: null })}>Thêm vụ</Button>
        <SeasonDialog open={dialog.open} season={null} onClose={() => setDialog({ open: false, season: null })} onSaved={onSeasonSaved} />
      </Paper>
    );
  }

  return (
    <Box>
      <Stack direction="row" spacing={1} sx={{ mb: 2, overflowX: "auto", pb: 0.5 }}>
        {seasons.map((s) => (
          <Chip key={s.id} label={`${CROPS[s.crop_key]?.emoji ?? "🌱"} ${s.name}${s.end_date ? " ✓" : ""}`}
            color={s.id === selected?.id ? "primary" : "default"} variant={s.id === selected?.id ? "filled" : "outlined"}
            onClick={() => setSelectedId(s.id)} sx={{ flexShrink: 0 }} />
        ))}
        <Chip icon={<AddIcon />} label="Thêm vụ" variant="outlined" onClick={() => setDialog({ open: true, season: null })} sx={{ flexShrink: 0 }} />
      </Stack>

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3, mb: 2, bgcolor: "var(--color-surface)" }}>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ justifyContent: "space-between", mb: 2 }}>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>{selected.name}</Typography>
            <Typography variant="body2" sx={{ color: "var(--color-text-subtle)" }}>
              {CROPS[selected.crop_key]?.name} · {CROPS[selected.crop_key]?.anchor ?? "Bắt đầu"}: {selected.start_date.split("-").reverse().join("/")}
              {selected.area ? ` · ${Number(selected.area).toLocaleString("vi-VN")} ${selected.area_unit}` : ""}
              {selected.end_date ? ` · Kết thúc ${selected.end_date.split("-").reverse().join("/")}` : ""}
            </Typography>
          </Box>
          <Stack sx={{ alignItems: "center" }} direction="row" spacing={0.5}>
            <IconButton aria-label="Sửa vụ" onClick={() => setDialog({ open: true, season: selected })}><EditIcon /></IconButton>
            <IconButton aria-label="Xóa vụ" onClick={removeSeason}><DeleteOutlineIcon /></IconButton>
          </Stack>
        </Stack>

        <Grid container spacing={1.5} sx={{ mb: 2.5 }}>
          {[["Tổng chi", total.cost, KIND_COLOR.cost], ["Tổng thu", total.income, KIND_COLOR.income],
            [total.profit >= 0 ? "Lãi" : "Lỗ", Math.abs(total.profit), total.profit >= 0 ? KIND_COLOR.income : "#b91c1c"]].map(([label, v, color]) => (
            <Grid key={label} size={{ xs: 4 }}>
              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: "var(--color-background-alt)" }}>
                <Typography variant="caption" sx={{ color: "var(--color-text-subtle)" }}>{label}</Typography>
                <Typography sx={{ fontWeight: 800, color, fontSize: { xs: 15, sm: 20 } }}>{formatVnd(v)}</Typography>
              </Box>
            </Grid>
          ))}
        </Grid>

        <EntryForm key={selected.id} season={selected} onAdded={(e) => setEntries((list) => [e, ...list])} />
      </Paper>

      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 1, flexWrap: "wrap", gap: 1 }}>
        <ToggleButtonGroup exclusive size="small" value={filter} onChange={(_, v) => v && setFilter(v)}>
          <ToggleButton value="all">Tất cả ({seasonEntries.length})</ToggleButton>
          {Object.entries(KIND_LABEL).map(([k, label]) => <ToggleButton key={k} value={k}>{label}</ToggleButton>)}
        </ToggleButtonGroup>
        <Stack direction="row" spacing={1}>
          <Button size="small" startIcon={<FileDownloadIcon />} onClick={() => exportExcel(false)}>Excel vụ này</Button>
          <Button size="small" startIcon={<FileDownloadIcon />} onClick={() => exportExcel(true)}>Excel tất cả</Button>
        </Stack>
      </Stack>

      {shown.length === 0 ? (
        <Typography variant="body2" sx={{ color: "var(--color-text-subtle)", py: 3, textAlign: "center" }}>Chưa có ghi chép.</Typography>
      ) : (
        <Stack spacing={1}>
          {shown.map((e) => (
            <Paper key={e.id} variant="outlined" sx={{ p: 1.5, display: "flex", gap: 1.5, alignItems: "flex-start", borderRadius: 2, bgcolor: "var(--color-surface)" }}>
              <Box sx={{ minWidth: 52, textAlign: "center" }}>
                <Typography sx={{ fontWeight: 700, lineHeight: 1.1 }}>{e.entry_date.slice(8, 10)}/{e.entry_date.slice(5, 7)}</Typography>
                <Typography variant="caption" sx={{ color: "var(--color-text-subtle)" }}>{e.entry_date.slice(0, 4)}</Typography>
              </Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Stack direction="row" spacing={0.75} sx={{ mb: 0.25, flexWrap: "wrap" }}>
                  <Chip size="small" label={KIND_LABEL[e.kind]} sx={{ bgcolor: KIND_COLOR[e.kind], color: "#fff", height: 20 }} />
                  {e.category && <Chip size="small" variant="outlined" label={e.category} sx={{ height: 20 }} />}
                </Stack>
                <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{e.description}</Typography>
                {e.quantity != null && <Typography variant="caption" sx={{ color: "var(--color-text-subtle)" }}>{Number(e.quantity).toLocaleString("vi-VN")} {e.unit ?? ""}</Typography>}
              </Box>
              {e.amount != null && (
                <Typography sx={{ fontWeight: 700, color: KIND_COLOR[e.kind], whiteSpace: "nowrap" }}>
                  {e.kind === "cost" ? "−" : e.kind === "income" ? "+" : ""}{formatVnd(e.amount)}
                </Typography>
              )}
              <IconButton size="small" aria-label="Xóa dòng" onClick={() => removeEntry(e)}><DeleteOutlineIcon fontSize="small" /></IconButton>
            </Paper>
          ))}
        </Stack>
      )}

      <SeasonDialog open={dialog.open} season={dialog.season} onClose={() => setDialog({ open: false, season: null })} onSaved={onSeasonSaved} />
    </Box>
  );
}
