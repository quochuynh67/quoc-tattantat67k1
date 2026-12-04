// Admin "Danh bạ xã": thêm/sửa/xóa, ẩn/hiện, ghim vị trí, nhập/xuất CSV.
// Quyền ghi do RLS kiểm (chỉ role admin), xem supabase/directory_migration.sql.
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel,
  IconButton, MenuItem, Paper, Stack, Switch, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TextField, Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import DownloadIcon from "@mui/icons-material/Download";
import {
  CATEGORIES, CATEGORY_BY_KEY, filterEntries, sortEntries, validateEntry, csvToEntries, entriesToCsv, CSV_TEMPLATE, CSV_COLUMNS,
  formatPhone, hasCoords, friendlyDirectoryError,
} from "../../features/danhBa/directoryLogic.js";
import { listDirectory, saveEntry, deleteEntry, importEntries, invalidateDirectoryCache } from "../../features/danhBa/directoryApi";
import LocationPicker from "../../features/phanAnh/components/LocationPicker";
import { useGlobalToast } from "../../contexts/ToastContext";

const BLANK = {
  category: "government", name: "", phone: "", zalo: "", contact_person: "", address: "", hamlet: "",
  working_hours: "", latitude: "", longitude: "", note: "", sort_order: "100", published: true,
};
const toForm = (e) => Object.fromEntries(Object.keys(BLANK).map((k) => [k, e[k] === null || e[k] === undefined ? BLANK[k] : (typeof BLANK[k] === "string" ? String(e[k]) : e[k])]));

function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function EntryDialog({ item, onClose, onSaved }) {
  const [form, setForm] = useState(() => (item ? toForm(item) : { ...BLANK }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const pos = form.latitude !== "" && form.longitude !== "" && Number.isFinite(Number(form.latitude)) && Number.isFinite(Number(form.longitude))
    ? { lat: Number(form.latitude), lng: Number(form.longitude) } : null;
  const setPos = (p) => setForm((f) => ({ ...f, latitude: p ? p.lat.toFixed(6) : "", longitude: p ? p.lng.toFixed(6) : "" }));

  const submit = async () => {
    const { row, error: problem } = validateEntry(form);
    if (problem) { setError(`Chưa lưu được: ${problem}.`); return; }
    setBusy(true);
    try {
      onSaved(await saveEntry({ id: item?.id, ...row, ...(item ? {} : { is_sample: false }) }));
    } catch (e) { setError(friendlyDirectoryError(e)); } finally { setBusy(false); }
  };

  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="md">
      <DialogTitle>{item ? "Sửa mục danh bạ" : "Thêm mục danh bạ"}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Stack spacing={2} sx={{ mt: 1 }}>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <TextField select label="Nhóm" value={form.category} onChange={set("category")} sx={{ minWidth: 220 }}>
              {CATEGORIES.map((c) => <MenuItem key={c.key} value={c.key}>{c.icon} {c.label}</MenuItem>)}
            </TextField>
            <TextField label="Tên" required fullWidth value={form.name} onChange={set("name")} placeholder="UBND xã Phú Tân, Trưởng ấp Phú Hữu…" />
          </Stack>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <TextField label="Số điện thoại" fullWidth value={form.phone} onChange={set("phone")} slotProps={{ htmlInput: { inputMode: "tel" } }} helperText="Tổng đài 3–4 số, di động 10 số, máy bàn 11 số" />
            <TextField label="Số Zalo (nếu khác)" fullWidth value={form.zalo} onChange={set("zalo")} slotProps={{ htmlInput: { inputMode: "tel" } }} helperText="Bỏ trống: dùng SĐT nếu là di động" />
            <TextField label="Người liên hệ" fullWidth value={form.contact_person} onChange={set("contact_person")} />
          </Stack>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <TextField label="Địa chỉ" fullWidth value={form.address} onChange={set("address")} />
            <TextField label="Ấp / khóm" value={form.hamlet} onChange={set("hamlet")} sx={{ minWidth: 200 }} />
          </Stack>
          <TextField label="Giờ làm việc" value={form.working_hours} onChange={set("working_hours")} placeholder="T2–T6: 7:00–11:00, 13:00–17:00" />
          <TextField label="Ghi chú" value={form.note} onChange={set("note")} multiline minRows={2} />
          <Box>
            <Typography variant="subtitle2" sx={{ mb: 1 }}>Vị trí trên bản đồ (để hiện ghim và chỉ đường chính xác)</Typography>
            <LocationPicker value={pos} onChange={setPos} />
          </Box>
          <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
            <TextField label="Thứ tự" type="number" value={form.sort_order} onChange={set("sort_order")} sx={{ width: 120 }} helperText="Nhỏ lên trước" />
            <FormControlLabel control={<Switch checked={form.published} onChange={set("published")} />} label="Hiển thị cho bà con" />
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>Hủy</Button>
        <Button variant="contained" onClick={submit} disabled={busy}>{busy ? <CircularProgress size={20} /> : "Lưu"}</Button>
      </DialogActions>
    </Dialog>
  );
}

function ImportDialog({ parsed, existing, onClose, onDone }) {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const keys = useMemo(() => new Set(existing.map((e) => `${e.category}|${e.name}`)), [existing]);
  const updates = parsed.rows.filter((r) => keys.has(`${r.category}|${r.name}`)).length;

  const run = async () => {
    setBusy(true); setError("");
    try { onDone(await importEntries(parsed.rows, setProgress)); } catch (e) { setError(friendlyDirectoryError(e)); setBusy(false); }
  };

  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>Nhập danh bạ từ CSV</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Typography sx={{ mb: 1 }}>
          <b>{parsed.rows.length}</b> dòng hợp lệ: {parsed.rows.length - updates} mục mới, {updates} mục đã có (cùng nhóm và tên) sẽ được cập nhật.
          {parsed.columns && parsed.columns.length < CSV_COLUMNS.length && (
            <> Chỉ cập nhật các cột có trong file: <b>{parsed.columns.map((k) => CSV_COLUMNS.find(([c]) => c === k)?.[1] || k).join(", ")}</b>; cột khác giữ nguyên.</>
          )}
        </Typography>
        {parsed.errors.length > 0 && (
          <Alert severity="warning" sx={{ mb: 1 }}>
            {parsed.errors.length} dòng bị bỏ qua:
            <Box component="ul" sx={{ m: 0, pl: 2, maxHeight: 200, overflow: "auto" }}>
              {parsed.errors.slice(0, 50).map((e) => <li key={e}>{e}</li>)}
              {parsed.errors.length > 50 && <li>… và {parsed.errors.length - 50} dòng khác</li>}
            </Box>
          </Alert>
        )}
        {parsed.rows.length > 0 && (
          <TableContainer component={Paper} variant="outlined" sx={{ maxHeight: 240 }}>
            <Table size="small" stickyHeader>
              <TableHead><TableRow><TableCell>Nhóm</TableCell><TableCell>Tên</TableCell><TableCell>SĐT</TableCell></TableRow></TableHead>
              <TableBody>
                {parsed.rows.slice(0, 100).map((r) => (
                  <TableRow key={`${r.category}|${r.name}`}><TableCell>{CATEGORY_BY_KEY[r.category].label}</TableCell><TableCell>{r.name}</TableCell><TableCell>{formatPhone(r.phone)}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
        {busy && <Typography sx={{ mt: 1 }}>Đang ghi {progress}/{parsed.rows.length}…</Typography>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>Hủy</Button>
        <Button variant="contained" onClick={run} disabled={busy || !parsed.rows.length}>{busy ? <CircularProgress size={20} /> : `Nhập ${parsed.rows.length} dòng`}</Button>
      </DialogActions>
    </Dialog>
  );
}

export default function DirectoryAdmin() {
  const toast = useGlobalToast();
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [editing, setEditing] = useState(null); // null | "new" | entry
  const [parsed, setParsed] = useState(null);
  const fileRef = useRef(null);

  const reload = () => listDirectory().then((d) => { setItems(d); setError(""); }).catch((e) => setError(friendlyDirectoryError(e)));
  useEffect(() => { reload(); }, []);
  const changed = () => { invalidateDirectoryCache(); reload(); };

  const shown = useMemo(() => sortEntries(filterEntries(items || [], { query, category })), [items, query, category]);

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { setError("File quá lớn (tối đa 2 MB)."); return; }
    setParsed(csvToEntries(await file.text()));
  };

  const togglePublished = async (e) => {
    try { await saveEntry({ id: e.id, published: !e.published }); changed(); } catch (err) { setError(friendlyDirectoryError(err)); }
  };

  const remove = async (e) => {
    if (!window.confirm(`Xóa "${e.name}" khỏi danh bạ?`)) return;
    try { await deleteEntry(e.id); changed(); toast.show("Đã xóa", "success"); } catch (err) { setError(friendlyDirectoryError(err)); }
  };

  return (
    <Box>
      <Stack direction={{ xs: "column", md: "row" }} spacing={1} sx={{ mb: 2, justifyContent: "space-between", alignItems: { md: "center" } }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 800 }}>Danh bạ xã</Typography>
          <Typography color="text.secondary">Hiện ở trang /danh-ba và tab "Danh bạ" của /phu-tan-hom-nay.</Typography>
        </Box>
        <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1 }}>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setEditing("new")}>Thêm</Button>
          <Button variant="outlined" startIcon={<UploadFileIcon />} onClick={() => fileRef.current?.click()}>Nhập CSV</Button>
          <Button variant="text" startIcon={<DownloadIcon />} onClick={() => download("danh-ba-mau.csv", CSV_TEMPLATE)}>File mẫu</Button>
          <Button variant="text" startIcon={<DownloadIcon />} disabled={!items?.length} onClick={() => download(`danh-ba-${new Date().toISOString().slice(0, 10)}.csv`, entriesToCsv(items))}>Xuất CSV</Button>
          <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={onFile} />
        </Stack>
      </Stack>

      <Alert severity="info" sx={{ mb: 2 }}>
        CSV: cột <b>Nhóm</b> và <b>Tên</b> bắt buộc; nhóm ghi khóa (government, health, school, hamlet, hotline, emergency, utility, other) hoặc tên tiếng Việt (UBND, Y tế, Trường học, Ấp/khóm…).
        Nhập lại file thì mục cùng nhóm + tên được cập nhật, không nhân đôi. Excel: lưu dạng "CSV UTF-8".
      </Alert>
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>{error}</Alert>}

      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mb: 2 }}>
        <TextField size="small" label="Tìm (không dấu cũng được)" value={query} onChange={(e) => setQuery(e.target.value)} sx={{ minWidth: 260 }} />
        <TextField size="small" select label="Nhóm" value={category} onChange={(e) => setCategory(e.target.value)} sx={{ minWidth: 220 }}>
          <MenuItem value="">Tất cả nhóm</MenuItem>
          {CATEGORIES.map((c) => <MenuItem key={c.key} value={c.key}>{c.icon} {c.label}</MenuItem>)}
        </TextField>
      </Stack>

      {items === null && !error ? <CircularProgress /> : (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow><TableCell>Nhóm</TableCell><TableCell>Tên</TableCell><TableCell>SĐT</TableCell><TableCell>Ấp/khóm</TableCell><TableCell>Bản đồ</TableCell><TableCell>Hiển thị</TableCell><TableCell /></TableRow>
            </TableHead>
            <TableBody>
              {shown.length === 0 && <TableRow><TableCell colSpan={7}><Typography color="text.secondary">Chưa có mục nào. Bấm "Thêm" hoặc "Nhập CSV" (dữ liệu do UBND xã cung cấp).</Typography></TableCell></TableRow>}
              {shown.map((e) => (
                <TableRow key={e.id} hover sx={{ opacity: e.published ? 1 : 0.55 }}>
                  <TableCell>{CATEGORY_BY_KEY[e.category]?.icon} {CATEGORY_BY_KEY[e.category]?.label}</TableCell>
                  <TableCell>{e.name}{e.is_sample && <Chip size="small" label="Chưa xác nhận" color="warning" variant="outlined" sx={{ ml: 0.5 }} />}</TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>{formatPhone(e.phone)}{e.zalo && e.zalo !== e.phone ? ` · Zalo ${formatPhone(e.zalo)}` : ""}</TableCell>
                  <TableCell>{e.hamlet}</TableCell>
                  <TableCell>{hasCoords(e) ? "📍" : "—"}</TableCell>
                  <TableCell><Switch size="small" checked={e.published} onChange={() => togglePublished(e)} slotProps={{ input: { "aria-label": `Hiển thị ${e.name}` } }} /></TableCell>
                  <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                    <IconButton size="small" onClick={() => setEditing(e)} aria-label={`Sửa ${e.name}`}><EditIcon fontSize="small" /></IconButton>
                    <IconButton size="small" onClick={() => remove(e)} aria-label={`Xóa ${e.name}`}><DeleteOutlineIcon fontSize="small" /></IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {editing && (
        <EntryDialog item={editing === "new" ? null : editing} onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); changed(); toast.show("Đã lưu", "success"); }} />
      )}
      {parsed && (
        <ImportDialog parsed={parsed} existing={items || []} onClose={() => setParsed(null)}
          onDone={(n) => { setParsed(null); changed(); toast.show(`Đã nhập ${n} mục`, "success"); }} />
      )}
    </Box>
  );
}
