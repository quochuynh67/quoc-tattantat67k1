// Hàng đợi phản ánh cho admin và cán bộ (role officer): lọc, phân công theo ấp, đổi trạng thái, xuất Excel, thống kê.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Divider, FormControlLabel,
  Grid, IconButton, MenuItem, Paper, Stack, Switch, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TextField, Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import DownloadIcon from "@mui/icons-material/Download";
import RefreshIcon from "@mui/icons-material/Refresh";
import AddAPhotoIcon from "@mui/icons-material/AddAPhoto";
import { useAdminAuth } from "../../contexts/AdminAuthContext";
import {
  CATEGORIES, CATEGORY_BY_KEY, STATUSES, MAX_PHOTOS, computeStats, filterReports, formatDuration,
  reportsToCsv, friendlyReportError,
} from "../../features/phanAnh/reportLogic.js";
import {
  listReports, REPORT_LIST_LIMIT, listReportEvents, listStaff, updateReport, setReportStatus, deleteReport, signPhotoUrls, uploadPhotos,
} from "../../features/phanAnh/reportApi";
import { StatusChip, PhotoStrip } from "../../features/phanAnh/components/ReportLookup";

// Nhóm "Chưa rõ ấp" của thống kê ứng với bộ lọc "__none"
const hamletKey = (h) => (h === "Chưa rõ ấp" ? "__none" : h);
const fmt = (iso) => (iso ? new Date(iso).toLocaleString("vi-VN", { hour12: false, dateStyle: "short", timeStyle: "short" }) : "");

function StatCard({ label, value, hint, color }) {
  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, height: "100%" }}>
      <Typography variant="caption" color="text.secondary">{label}</Typography>
      <Typography variant="h5" fontWeight={800} color={color}>{value}</Typography>
      {hint && <Typography variant="caption" color="text.secondary">{hint}</Typography>}
    </Paper>
  );
}

function ReportDialog({ report, staff, staffById, isAdmin, onClose, onChanged, onDeleted }) {
  const [edit, setEdit] = useState(() => ({
    category: report.category, hamlet: report.hamlet || "", location_text: report.location_text || "",
    assigned_to: report.assigned_to || "", is_public: report.is_public, internal_note: report.internal_note || "",
  }));
  const [next, setNext] = useState({ status: report.status, note: "", notePublic: true });
  const [resultFiles, setResultFiles] = useState([]);
  const [events, setEvents] = useState([]);
  const [urls, setUrls] = useState({});
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    listReportEvents(report.id).then(setEvents).catch(() => setEvents([]));
    signPhotoUrls([...report.photos, ...report.result_photos]).then(setUrls);
  }, [report]);

  const suggested = staff.filter((s) => edit.hamlet && s.hamlet === edit.hamlet);
  const dirty = edit.category !== report.category || edit.hamlet !== (report.hamlet || "") || edit.location_text !== (report.location_text || "")
    || edit.assigned_to !== (report.assigned_to || "") || edit.is_public !== report.is_public || edit.internal_note !== (report.internal_note || "");

  const run = async (kind, fn) => {
    setBusy(kind); setError("");
    try { await fn(); } catch (err) { setError(friendlyReportError(err)); } finally { setBusy(""); }
  };

  const saveInfo = () => run("info", async () => {
    const updated = await updateReport(report.id, {
      category: edit.category, hamlet: edit.hamlet.trim() || null, location_text: edit.location_text.trim() || null,
      assigned_to: edit.assigned_to || null, is_public: edit.is_public, internal_note: edit.internal_note.trim() || null,
    });
    onChanged(updated);
  });

  const saveStatus = () => run("status", async () => {
    const photos = resultFiles.length ? [...report.result_photos, ...(await uploadPhotos(resultFiles, "results"))].slice(-MAX_PHOTOS) : null;
    await setReportStatus(report.id, next.status, next.note.trim(), next.notePublic, photos);
    setResultFiles([]);
    setNext((n) => ({ ...n, note: "" }));
    // Đã lưu xong; tải lại lỗi thì chỉ nhắc, không báo là cập nhật thất bại
    try {
      setEvents(await listReportEvents(report.id));
      const fresh = (await listReports()).find((r) => r.id === report.id);
      if (fresh) onChanged(fresh);
    } catch {
      setError("Đã cập nhật trạng thái, nhưng chưa tải lại được danh sách. Bấm Tải lại.");
    }
  });

  const remove = () => {
    if (!window.confirm(`Xóa hẳn phản ánh ${report.code}? Không khôi phục được.`)) return;
    run("delete", async () => { await deleteReport(report.id); onDeleted(report.id); });
  };

  const closing = ["done", "rejected"].includes(next.status);
  const mapsUrl = report.latitude != null ? `https://www.google.com/maps?q=${report.latitude},${report.longitude}` : null;

  return (
    <Dialog open onClose={onClose} maxWidth="md" fullWidth scroll="paper">
      <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1, pr: 6 }}>
        <span style={{ fontFamily: "monospace" }}>{report.code}</span> <StatusChip status={report.status} />
        <IconButton onClick={onClose} sx={{ position: "absolute", right: 8, top: 8 }} aria-label="Đóng"><CloseIcon /></IconButton>
      </DialogTitle>
      <DialogContent dividers>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Typography variant="body2" color="text.secondary">Gửi lúc {fmt(report.created_at)} · {CATEGORY_BY_KEY[report.category]?.label}</Typography>
        <Typography sx={{ whiteSpace: "pre-wrap", my: 1 }}>{report.description}</Typography>
        <Typography variant="body2">
          📍 {[report.location_text, report.hamlet].filter(Boolean).join(" · ") || "—"}
          {mapsUrl && <> · <a href={mapsUrl} target="_blank" rel="noopener noreferrer">Mở bản đồ</a></>}
        </Typography>
        <Typography variant="body2">☎️ {report.contact_phone ? <a href={`tel:${report.contact_phone}`}>{report.contact_phone}</a> : "Không để lại SĐT"}</Typography>
        <PhotoStrip urls={report.photos.map((p) => urls[p]).filter(Boolean)} />

        <Divider sx={{ my: 2 }}><Chip size="small" label="Phân loại & phân công" /></Divider>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField select fullWidth size="small" label="Loại" value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}>
              {CATEGORIES.map((c) => <MenuItem key={c.key} value={c.key}>{c.icon} {c.label}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField fullWidth size="small" label="Ấp / khóm" value={edit.hamlet} onChange={(e) => setEdit({ ...edit, hamlet: e.target.value })} slotProps={{ htmlInput: { maxLength: 80 } }} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField fullWidth size="small" label="Địa điểm" value={edit.location_text} onChange={(e) => setEdit({ ...edit, location_text: e.target.value })} slotProps={{ htmlInput: { maxLength: 200 } }} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField select fullWidth size="small" label="Người xử lý" value={edit.assigned_to} onChange={(e) => setEdit({ ...edit, assigned_to: e.target.value })}
              helperText={suggested.length ? `Phụ trách ${edit.hamlet}: ${suggested.map((s) => s.label).join(", ")}` : " "}>
              <MenuItem value="">— Chưa phân công —</MenuItem>
              {staff.map((s) => <MenuItem key={s.user_id} value={s.user_id}>{s.label}{s.hamlet ? ` (${s.hamlet})` : ""}</MenuItem>)}
              {edit.assigned_to && !staffById[edit.assigned_to] && <MenuItem value={edit.assigned_to}>Tài khoản đã thôi phụ trách</MenuItem>}
            </TextField>
          </Grid>
          <Grid size={12}>
            <TextField fullWidth size="small" multiline minRows={2} label="Ghi chú nội bộ (người dân không thấy)" value={edit.internal_note}
              onChange={(e) => setEdit({ ...edit, internal_note: e.target.value })} slotProps={{ htmlInput: { maxLength: 2000 } }} />
          </Grid>
          <Grid size={12}>
            <FormControlLabel control={<Switch checked={edit.is_public} disabled={report.latitude == null || report.status === "rejected"}
              onChange={(e) => setEdit({ ...edit, is_public: e.target.checked })} />}
              label={report.latitude == null ? "Không có tọa độ nên không thể hiện trên bản đồ công khai" : "Duyệt hiện trên bản đồ công khai (ẩn SĐT, vị trí làm tròn ~100 m, kèm ảnh)"} />
          </Grid>
        </Grid>
        <Button variant="outlined" onClick={saveInfo} disabled={!dirty || !!busy} sx={{ mt: 1 }}>{busy === "info" ? "Đang lưu…" : "Lưu phân loại"}</Button>

        <Divider sx={{ my: 2 }}><Chip size="small" label="Cập nhật trạng thái" /></Divider>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
          <TextField select size="small" label="Trạng thái mới" value={next.status} onChange={(e) => setNext({ ...next, status: e.target.value })} sx={{ minWidth: 180 }}>
            {STATUSES.map((s) => <MenuItem key={s.key} value={s.key}>{s.label}</MenuItem>)}
          </TextField>
          <TextField size="small" fullWidth multiline label={closing ? (next.status === "done" ? "Kết quả xử lý *" : "Lý do không xử lý *") : "Ghi chú (tùy chọn)"}
            value={next.note} onChange={(e) => setNext({ ...next, note: e.target.value })} slotProps={{ htmlInput: { maxLength: 2000 } }} />
        </Stack>
        <Stack direction="row" spacing={2} alignItems="center" sx={{ mt: 1, flexWrap: "wrap" }}>
          <FormControlLabel control={<Switch checked={next.notePublic} onChange={(e) => setNext({ ...next, notePublic: e.target.checked })} />} label="Người dân thấy ghi chú này" />
          {next.status === "done" && (
            <Button component="label" size="small" startIcon={<AddAPhotoIcon />}>
              Ảnh kết quả {resultFiles.length ? `(${resultFiles.length})` : ""}
              <input hidden type="file" multiple accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
                onChange={(e) => { setResultFiles(Array.from(e.target.files || []).slice(0, MAX_PHOTOS)); e.target.value = ""; }} />
            </Button>
          )}
          <Button variant="contained" onClick={saveStatus} disabled={!!busy || (closing && !next.note.trim()) || (next.status === report.status && !next.note.trim() && !resultFiles.length)}>
            {busy === "status" ? "Đang cập nhật…" : "Cập nhật"}
          </Button>
        </Stack>
        {report.result_note && <Alert severity="success" sx={{ mt: 2 }}><b>Kết quả:</b> {report.result_note}<PhotoStrip urls={report.result_photos.map((p) => urls[p]).filter(Boolean)} /></Alert>}

        <Divider sx={{ my: 2 }}><Chip size="small" label="Lịch sử" /></Divider>
        {events.map((e) => (
          <Stack key={e.id} direction="row" spacing={1} alignItems="baseline" sx={{ py: 0.5 }}>
            <Typography variant="caption" color="text.secondary" sx={{ minWidth: 110 }}>{fmt(e.created_at)}</Typography>
            <StatusChip status={e.status} />
            <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
              {e.note}{e.note && !e.note_public ? " 🔒" : ""}
              {e.actor ? <Typography component="span" variant="caption" color="text.secondary"> · {staffById[e.actor] || "cán bộ"}</Typography> : null}
            </Typography>
          </Stack>
        ))}
      </DialogContent>
      <DialogActions>
        {isAdmin && <Button color="error" onClick={remove} disabled={!!busy} sx={{ mr: "auto" }}>Xóa</Button>}
        <Button onClick={onClose}>Đóng</Button>
      </DialogActions>
    </Dialog>
  );
}

export default function CitizenReports() {
  const { user, isAdmin } = useAdminAuth();
  const [rows, setRows] = useState(null);
  const [staff, setStaff] = useState([]);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState({ status: "open", category: "", hamlet: "", assignee: "", q: "" });
  const [openId, setOpenId] = useState(null);

  const load = useCallback(async () => {
    setError("");
    try {
      const [list, people] = await Promise.all([listReports(), listStaff().catch(() => [])]);
      setRows(list);
      setStaff(people);
    } catch (err) {
      setRows([]);
      setError(friendlyReportError(err));
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const staffById = useMemo(() => Object.fromEntries(staff.map((s) => [s.user_id, s.label])), [staff]);
  const hamlets = useMemo(() => [...new Set((rows || []).map((r) => r.hamlet).filter(Boolean))].sort((a, b) => a.localeCompare(b, "vi")), [rows]);
  const shown = useMemo(() => filterReports(rows || [], filters), [rows, filters]);
  const stats = useMemo(() => computeStats(rows || []), [rows]);
  const open = rows?.find((r) => r.id === openId);

  const setF = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));
  const exportCsv = () => {
    const blob = new Blob([reportsToCsv(shown, staffById)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `phan-anh-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  if (rows === null) return <Box sx={{ textAlign: "center", py: 6 }}><CircularProgress /></Box>;

  return (
    <Box>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2, flexWrap: "wrap", rowGap: 1 }}>
        <Typography variant="h5" fontWeight={800} sx={{ flexGrow: 1 }}>Phản ánh của người dân</Typography>
        <Button startIcon={<RefreshIcon />} onClick={load}>Tải lại</Button>
        <Button variant="outlined" startIcon={<DownloadIcon />} onClick={exportCsv} disabled={!shown.length}>Xuất Excel ({shown.length})</Button>
      </Stack>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {rows.length >= REPORT_LIST_LIMIT && (
        <Alert severity="info" sx={{ mb: 2 }}>Đang hiện {REPORT_LIST_LIMIT} phản ánh mới nhất; thống kê và file Excel chỉ tính trong số này.</Alert>
      )}

      <Grid container spacing={1.5} sx={{ mb: 2 }}>
        <Grid size={{ xs: 6, md: 3 }}><StatCard label="Chưa xong" value={stats.total - stats.byStatus.done - stats.byStatus.rejected} hint={`${stats.byStatus.new} mới · ${stats.byStatus.processing} đang xử lý`} /></Grid>
        <Grid size={{ xs: 6, md: 3 }}><StatCard label="Quá 48 giờ chưa tiếp nhận" value={stats.overdue} color={stats.overdue ? "error.main" : undefined} /></Grid>
        <Grid size={{ xs: 6, md: 3 }}><StatCard label="Thời gian tiếp nhận (trung vị)" value={formatDuration(stats.receiveMedianHours)} /></Grid>
        <Grid size={{ xs: 6, md: 3 }}><StatCard label="Thời gian xử lý xong" value={formatDuration(stats.resolveMedianHours)} hint={`Trung vị · TB ${formatDuration(stats.resolveAvgHours)} · ${stats.resolvedCount} việc`} /></Grid>
      </Grid>

      {hamlets.length > 0 && (
        <Paper variant="outlined" sx={{ p: 1.5, mb: 2, borderRadius: 2 }}>
          <Typography variant="caption" color="text.secondary">Theo ấp (tổng / chưa xong / đã xong)</Typography>
          <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.5, mt: 0.5 }}>
            {Object.entries(stats.byHamlet).map(([h, v]) => (
              <Chip key={h} size="small" variant={filters.hamlet === hamletKey(h) ? "filled" : "outlined"} color={v.open ? "warning" : "default"}
                label={`${h}: ${v.total} / ${v.open} / ${v.done}`}
                onClick={() => setFilters((f) => ({ ...f, hamlet: f.hamlet === hamletKey(h) ? "" : hamletKey(h) }))} />
            ))}
          </Stack>
        </Paper>
      )}

      <Stack direction={{ xs: "column", md: "row" }} spacing={1} sx={{ mb: 2 }}>
        <TextField select size="small" label="Trạng thái" value={filters.status} onChange={setF("status")} sx={{ minWidth: 150 }}>
          <MenuItem value="open">Chưa xong</MenuItem>
          <MenuItem value="">Tất cả</MenuItem>
          {STATUSES.map((s) => <MenuItem key={s.key} value={s.key}>{s.label}</MenuItem>)}
        </TextField>
        <TextField select size="small" label="Loại" value={filters.category} onChange={setF("category")} sx={{ minWidth: 170 }}>
          <MenuItem value="">Tất cả</MenuItem>
          {CATEGORIES.map((c) => <MenuItem key={c.key} value={c.key}>{c.icon} {c.label}</MenuItem>)}
        </TextField>
        <TextField select size="small" label="Ấp" value={filters.hamlet} onChange={setF("hamlet")} sx={{ minWidth: 150 }}>
          <MenuItem value="">Tất cả</MenuItem>
          <MenuItem value="__none">Chưa rõ ấp</MenuItem>
          {hamlets.map((h) => <MenuItem key={h} value={h}>{h}</MenuItem>)}
        </TextField>
        <TextField select size="small" label="Người xử lý" value={filters.assignee} onChange={setF("assignee")} sx={{ minWidth: 170 }}>
          <MenuItem value="">Tất cả</MenuItem>
          {user && <MenuItem value={user.id}>Của tôi</MenuItem>}
          <MenuItem value="__none">Chưa phân công</MenuItem>
          {staff.map((s) => <MenuItem key={s.user_id} value={s.user_id}>{s.label}</MenuItem>)}
        </TextField>
        <TextField size="small" label="Tìm mã, nội dung, SĐT" value={filters.q} onChange={setF("q")} fullWidth />
      </Stack>

      {shown.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 4, textAlign: "center", borderRadius: 2 }}>
          <Typography color="text.secondary">{rows.length ? "Không có phản ánh nào khớp bộ lọc." : "Chưa có phản ánh nào."}</Typography>
        </Paper>
      ) : (
        <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2 }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Mã</TableCell><TableCell>Gửi lúc</TableCell><TableCell>Loại</TableCell><TableCell>Nội dung</TableCell>
                <TableCell>Ấp</TableCell><TableCell>Trạng thái</TableCell><TableCell>Người xử lý</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {shown.map((r) => (
                <TableRow key={r.id} hover sx={{ cursor: "pointer" }} onClick={() => setOpenId(r.id)} tabIndex={0}
                  aria-label={`Mở phản ánh ${r.code}`} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpenId(r.id); } }}>
                  <TableCell sx={{ fontFamily: "monospace", whiteSpace: "nowrap" }}>{r.code}{r.is_public ? " 🗺️" : ""}</TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>{fmt(r.created_at)}</TableCell>
                  <TableCell>{CATEGORY_BY_KEY[r.category]?.icon} {CATEGORY_BY_KEY[r.category]?.label}</TableCell>
                  <TableCell sx={{ maxWidth: 320 }}><Typography variant="body2" noWrap>{r.description}</Typography></TableCell>
                  <TableCell>{r.hamlet || "—"}</TableCell>
                  <TableCell><StatusChip status={r.status} /></TableCell>
                  <TableCell>{r.assigned_to ? staffById[r.assigned_to] || "—" : <Typography variant="caption" color="warning.main">Chưa phân công</Typography>}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {open && (
        <ReportDialog key={open.id + open.updated_at} report={open} staff={staff} staffById={staffById} isAdmin={isAdmin}
          onClose={() => setOpenId(null)}
          onChanged={(u) => setRows((list) => list.map((r) => (r.id === u.id ? u : r)))}
          onDeleted={(id) => { setRows((list) => list.filter((r) => r.id !== id)); setOpenId(null); }} />
      )}
    </Box>
  );
}
