// Admin "Thủ tục hành chính" (#13): thêm/sửa/xóa, tải biểu mẫu, xác nhận cán bộ, cảnh báo rà soát > 6 tháng.
// Quyền ghi do RLS kiểm (chỉ admin), xem supabase/procedures_migration.sql. Xuất bản bắt buộc có cán bộ xác nhận.
import React, { useEffect, useMemo, useState } from "react";
import {
  Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem,
  Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import TaskAltIcon from "@mui/icons-material/TaskAlt";
import { CATEGORIES, CATEGORY_BY_KEY, OFFICIAL_PORTALS, reviewState, validateProcedure, plainDate, filterProcedures } from "../../features/thuTuc/procedureLogic.js";
import { listProcedures, saveProcedure, deleteProcedure, markReviewed, uploadForm, friendlyProcedureError, isNotReady } from "../../features/thuTuc/procedureApi";

const EMPTY = {
  title: "", slug: "", category: "ho-tich", summary: "", who: "", documents: "", steps: "", fee: "", duration: "",
  place: "Bộ phận Một cửa UBND xã", legal_basis: "", online_url: "", source_url: "", forms: [], status: "draft",
  verified_by: "", sort_order: 100,
};

function toForm(p) {
  if (!p) return { ...EMPTY };
  return {
    ...EMPTY, ...Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v ?? ""])),
    documents: (p.documents || []).join("\n"), steps: (p.steps || []).join("\n"), forms: p.forms || [],
    verified_by_original: p.verified_by || "", verified_at: p.verified_at, reviewed_at: p.reviewed_at,
  };
}

function ReviewChip({ p }) {
  const r = reviewState(p);
  if (r.state === "never") return <Chip size="small" label="Chưa xác nhận" color="default" />;
  if (r.state === "stale") return <Chip size="small" color="warning" label={`Quá hạn rà soát (${r.days} ngày)`} />;
  return <Chip size="small" color="success" variant="outlined" label={`Rà soát ${r.days} ngày trước`} />;
}

function EditDialog({ open, initial, onClose, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [shown, setShown] = useState({});
  useEffect(() => { if (open) { setForm(toForm(initial)); setError(""); setShown({}); } }, [open, initial]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const { row, errors } = useMemo(() => validateProcedure(form), [form]);
  const err = (k) => (shown[k] || shown.all ? errors[k] : undefined);

  const addForm = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true); setError("");
    try {
      const url = await uploadForm(file, row.slug);
      setForm((f) => ({ ...f, forms: [...f.forms, { name: file.name.replace(/\.(pdf|docx?)$/i, ""), url }] }));
    } catch (er) { setError(friendlyProcedureError(er)); } finally { setBusy(false); }
  };

  const save = async () => {
    if (Object.keys(errors).length) { setShown({ all: true }); return; }
    setBusy(true); setError("");
    try { onSaved(await saveProcedure({ id: initial?.id, ...row })); } catch (er) { setError(friendlyProcedureError(er)); } finally { setBusy(false); }
  };

  const tf = (k, label, props = {}) => (
    <TextField fullWidth label={label} value={form[k] ?? ""} onChange={set(k)} onBlur={() => setShown((s) => ({ ...s, [k]: true }))}
      error={!!err(k)} helperText={err(k) || props.helperText} {...props} />
  );

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="md">
      <DialogTitle>{initial?.id ? "Sửa thủ tục" : "Thêm thủ tục"}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {error && <Alert severity="error">{error}</Alert>}
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            {tf("title", "Tên thủ tục *")}
            <TextField select label="Nhóm" value={form.category} onChange={set("category")} sx={{ minWidth: 200 }}>
              {CATEGORIES.map((c) => <MenuItem key={c.key} value={c.key}>{c.icon} {c.label}</MenuItem>)}
            </TextField>
          </Stack>
          {tf("slug", "Đường dẫn", { helperText: `/thu-tuc/${row.slug || "…"} (để trống: tự tạo từ tên)` })}
          {tf("summary", "Mô tả ngắn", { multiline: true, minRows: 2 })}
          {tf("who", "Đối tượng thực hiện")}
          {tf("documents", "Hồ sơ cần chuẩn bị (mỗi dòng một giấy tờ)", { multiline: true, minRows: 3 })}
          {tf("steps", "Các bước thực hiện (mỗi dòng một bước)", { multiline: true, minRows: 3 })}
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            {tf("fee", "Lệ phí")}
            {tf("duration", "Thời hạn giải quyết")}
          </Stack>
          {tf("place", "Nơi nộp")}
          {tf("legal_basis", "Căn cứ pháp lý", { multiline: true, minRows: 2 })}
          {tf("online_url", "Link nộp trực tuyến (https://…)", { helperText: `Ví dụ trang thủ tục trên ${OFFICIAL_PORTALS[0].url}` })}
          {tf("source_url", "Nguồn chính thức đã đối chiếu (https://…)")}

          <Box>
            <Typography sx={{ fontWeight: 700, mb: 1 }}>Biểu mẫu tải về</Typography>
            {form.forms.map((f, i) => (
              <Stack key={f.url || i} direction="row" spacing={1} sx={{ mb: 1, alignItems: "center" }}>
                <TextField size="small" label="Tên biểu mẫu" value={f.name} sx={{ flex: 1 }}
                  onChange={(e) => setForm((s) => ({ ...s, forms: s.forms.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) }))} />
                <Button size="small" href={f.url} target="_blank" rel="noopener noreferrer">Xem</Button>
                <IconButton aria-label={`Bỏ biểu mẫu ${f.name}`} onClick={() => setForm((s) => ({ ...s, forms: s.forms.filter((_, j) => j !== i) }))}><DeleteOutlineIcon /></IconButton>
              </Stack>
            ))}
            {err("forms") && <Alert severity="error" sx={{ mb: 1 }}>{err("forms")}</Alert>}
            <Button component="label" startIcon={<UploadFileIcon />} disabled={busy}>
              Tải lên PDF/DOC/DOCX (≤ 10 MB)
              <input hidden type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={addForm} />
            </Button>
          </Box>

          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography sx={{ fontWeight: 700 }}>Xác nhận và xuất bản</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              Người dân chỉ thấy thủ tục khi đã xuất bản VÀ có cán bộ xác nhận. Chỉ ghi tên cán bộ khi cán bộ đã thật sự đọc và đồng ý nội dung.
            </Typography>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              {tf("verified_by", "Cán bộ xác nhận (họ tên, chức vụ)")}
              <TextField select label="Trạng thái" value={form.status} onChange={set("status")} sx={{ minWidth: 180 }}>
                <MenuItem value="draft">Bản nháp</MenuItem>
                <MenuItem value="published">Xuất bản</MenuItem>
              </TextField>
              {tf("sort_order", "Thứ tự", { type: "number", sx: { maxWidth: 120 } })}
            </Stack>
            {form.status === "published" && Object.keys(errors).length > 0 && (
              <Alert severity="warning" sx={{ mt: 1.5 }}>Chưa xuất bản được: {Object.values(errors).join(" ")}</Alert>
            )}
          </Paper>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>Hủy</Button>
        <Button variant="contained" onClick={save} disabled={busy} startIcon={busy ? <CircularProgress size={16} /> : null}>Lưu</Button>
      </DialogActions>
    </Dialog>
  );
}

export default function ProceduresAdmin() {
  const [items, setItems] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [notReady, setNotReady] = useState(false);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState(null); // null | {} (mới) | procedure
  const [msg, setMsg] = useState("");

  const load = () => {
    setLoadError("");
    listProcedures().then(setItems).catch((er) => {
      if (isNotReady(er)) { setNotReady(true); setItems([]); } else setLoadError(friendlyProcedureError(er));
    });
  };
  useEffect(load, []);

  const shown = useMemo(() => (items ? filterProcedures(items, { q }) : []), [items, q]);
  const published = items?.filter((p) => p.status === "published" && p.verified_by).length ?? 0;
  const stale = items?.filter((p) => p.status === "published" && reviewState(p).state === "stale").length ?? 0;

  const replace = (p) => setItems((list) => [...(list || []).filter((x) => x.id !== p.id), p]);
  const onDelete = async (p) => {
    if (!window.confirm(`Xóa thủ tục "${p.title}"?`)) return;
    try { await deleteProcedure(p.id); setItems((l) => l.filter((x) => x.id !== p.id)); } catch (er) { setMsg(friendlyProcedureError(er)); }
  };
  const onReviewed = async (p) => {
    try { replace(await markReviewed(p.id)); setMsg(`Đã ghi nhận rà soát "${p.title}".`); } catch (er) { setMsg(friendlyProcedureError(er)); }
  };

  return (
    <Box>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ justifyContent: "space-between", mb: 2 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 800 }}>Thủ tục hành chính</Typography>
          <Typography color="text.secondary">Hiện ở trang /thu-tuc và làm tài liệu cho trợ lý AI. Đã xuất bản: {published} (mục tiêu ≥ 15, có cán bộ xác nhận).</Typography>
        </Box>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setEditing({})} disabled={notReady}>Thêm thủ tục</Button>
      </Stack>
      {notReady && <Alert severity="warning" sx={{ mb: 2 }}>Chưa có bảng dữ liệu: cần chạy <code>supabase/procedures_migration.sql</code> trên Supabase (chủ dự án duyệt).</Alert>}
      {loadError && <Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" onClick={load}>Thử lại</Button>}>{loadError}</Alert>}
      {stale > 0 && <Alert severity="warning" sx={{ mb: 2 }}>{stale} thủ tục quá 6 tháng chưa rà soát. Nhờ cán bộ đọc lại rồi bấm "Đã rà soát".</Alert>}
      {msg && <Alert severity="info" sx={{ mb: 2 }} onClose={() => setMsg("")}>{msg}</Alert>}
      <TextField size="small" label="Tìm" value={q} onChange={(e) => setQ(e.target.value)} sx={{ mb: 2, maxWidth: 360 }} fullWidth />
      {items === null && !loadError ? <CircularProgress aria-label="Đang tải" /> : (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead><TableRow><TableCell>Thủ tục</TableCell><TableCell>Nhóm</TableCell><TableCell>Trạng thái</TableCell><TableCell>Rà soát</TableCell><TableCell>Cập nhật</TableCell><TableCell align="right">Thao tác</TableCell></TableRow></TableHead>
            <TableBody>
              {shown.length === 0 && <TableRow><TableCell colSpan={6}><Typography color="text.secondary" sx={{ py: 2 }}>Chưa có thủ tục nào.</Typography></TableCell></TableRow>}
              {shown.map((p) => (
                <TableRow key={p.id} hover>
                  <TableCell><b>{p.title}</b><br /><Typography variant="caption" color="text.secondary">/thu-tuc/{p.slug}{p.verified_by ? ` · xác nhận: ${p.verified_by}` : ""}</Typography></TableCell>
                  <TableCell>{CATEGORY_BY_KEY[p.category]?.label}</TableCell>
                  <TableCell>{p.status === "published" ? <Chip size="small" color="primary" label="Đã xuất bản" /> : <Chip size="small" label="Nháp" />}</TableCell>
                  <TableCell><ReviewChip p={p} /></TableCell>
                  <TableCell>{plainDate(p.updated_at)}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                    {p.verified_by && <IconButton aria-label={`Đã rà soát ${p.title}`} title="Đã rà soát hôm nay" onClick={() => onReviewed(p)}><TaskAltIcon /></IconButton>}
                    <IconButton aria-label={`Sửa ${p.title}`} onClick={() => setEditing(p)}><EditIcon /></IconButton>
                    <IconButton aria-label={`Xóa ${p.title}`} onClick={() => onDelete(p)}><DeleteOutlineIcon /></IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      <EditDialog open={!!editing} initial={editing?.id ? editing : null} onClose={() => setEditing(null)}
        onSaved={(p) => { replace(p); setEditing(null); setMsg(`Đã lưu "${p.title}".`); }} />
    </Box>
  );
}
