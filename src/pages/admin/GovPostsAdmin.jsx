// Admin "Tin chính quyền" (#15): Thông báo, Tin hoạt động, Văn bản (PDF), Bản tin tuần.
// Xuất bản bắt buộc cán bộ UBND xác nhận + nguồn (CHECK trong DB, RLS chỉ admin ghi).
import React, { useEffect, useMemo, useState } from "react";
import {
  Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem,
  Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import { KINDS, KIND_BY_KEY, validateGovPost, filterGovPosts } from "../../features/chinhQuyen/govPostLogic.js";
import { plainDate } from "../../features/thuTuc/procedureLogic.js";
import { listGovPosts, saveGovPost, deleteGovPost, uploadGovFile, friendlyGovError, isNotReady } from "../../features/chinhQuyen/govPostApi";

const EMPTY = { kind: "thong-bao", title: "", slug: "", summary: "", body: "", cover_url: "", attachment_url: "", doc_number: "", issuer: "UBND xã Phú Tân", source_url: "", status: "draft", confirmed_by: "", published_at: "" };
const toForm = (p) => (p ? { ...EMPTY, ...Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v ?? ""])), confirmed_by_original: p.confirmed_by || "", published_at: p.published_at || "" } : { ...EMPTY });

function EditDialog({ open, initial, onClose, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showErr, setShowErr] = useState(false);
  useEffect(() => { if (open) { setForm(toForm(initial)); setError(""); setShowErr(false); } }, [open, initial]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const { row, errors } = useMemo(() => validateGovPost(form), [form]);
  const err = (k) => (showErr ? errors[k] : undefined);

  const upload = (field) => async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true); setError("");
    try { const url = await uploadGovFile(file, row.slug); setForm((f) => ({ ...f, [field]: url })); } catch (er) { setError(friendlyGovError(er)); } finally { setBusy(false); }
  };
  const save = async () => {
    if (Object.keys(errors).length) { setShowErr(true); return; }
    setBusy(true); setError("");
    try { onSaved(await saveGovPost({ id: initial?.id, ...row })); } catch (er) { setError(friendlyGovError(er)); } finally { setBusy(false); }
  };
  const tf = (k, label, props = {}) => (
    <TextField fullWidth label={label} value={form[k] ?? ""} onChange={set(k)} error={!!err(k)} helperText={err(k) || props.helperText} {...props} />
  );

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="md">
      <DialogTitle>{initial?.id ? "Sửa bài" : "Thêm bài chính quyền"}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {error && <Alert severity="error">{error}</Alert>}
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <TextField select label="Loại bài" value={form.kind} onChange={set("kind")} sx={{ minWidth: 200 }}>
              {KINDS.map((k) => <MenuItem key={k.key} value={k.key}>{k.icon} {k.label}</MenuItem>)}
            </TextField>
            {tf("title", "Tiêu đề *")}
          </Stack>
          {tf("slug", "Đường dẫn", { helperText: `/chinh-quyen/${row.slug || "…"} (để trống: tự tạo)` })}
          {tf("summary", "Tóm tắt (hiện khi chia sẻ Zalo/Facebook)", { multiline: true, minRows: 2 })}
          {tf("body", "Nội dung", { multiline: true, minRows: 6 })}
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: "flex-start" }}>
            {tf("attachment_url", "File PDF văn bản (https://…)")}
            <Button component="label" startIcon={<UploadFileIcon />} disabled={busy} sx={{ whiteSpace: "nowrap", mt: 1 }}>
              Tải PDF<input hidden type="file" accept="application/pdf" onChange={upload("attachment_url")} />
            </Button>
          </Stack>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: "flex-start" }}>
            {tf("cover_url", "Ảnh xem trước khi chia sẻ (https://…)", { helperText: "Nên 1200×630. Để trống: dùng ảnh mặc định của trang." })}
            <Button component="label" startIcon={<UploadFileIcon />} disabled={busy} sx={{ whiteSpace: "nowrap", mt: 1 }}>
              Tải ảnh<input hidden type="file" accept="image/jpeg,image/png,image/webp" onChange={upload("cover_url")} />
            </Button>
          </Stack>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            {tf("doc_number", "Số/ký hiệu văn bản")}
            {tf("issuer", "Nguồn / cơ quan ban hành")}
          </Stack>
          {tf("source_url", "Link nguồn gốc (https://…)")}
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography sx={{ fontWeight: 700 }}>Xác nhận và xuất bản</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              Chỉ ghi tên cán bộ khi UBND xã đã thật sự xác nhận nội dung. Người dân chỉ thấy bài đã xuất bản và có xác nhận. Sau khi xuất bản, trang cần build lại để ảnh xem trước Zalo/Facebook cập nhật.
            </Typography>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              {tf("confirmed_by", "Cán bộ UBND xác nhận (họ tên, chức vụ)")}
              <TextField select label="Trạng thái" value={form.status} onChange={set("status")} sx={{ minWidth: 180 }}>
                <MenuItem value="draft">Bản nháp</MenuItem>
                <MenuItem value="published">Xuất bản</MenuItem>
              </TextField>
            </Stack>
            {showErr && Object.keys(errors).length > 0 && <Alert severity="warning" sx={{ mt: 1.5 }}>{Object.values(errors).join(" ")}</Alert>}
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

export default function GovPostsAdmin() {
  const [items, setItems] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [notReady, setNotReady] = useState(false);
  const [kind, setKind] = useState("");
  const [editing, setEditing] = useState(null);
  const [msg, setMsg] = useState("");
  const load = () => {
    setLoadError("");
    listGovPosts().then(setItems).catch((er) => { if (isNotReady(er)) { setNotReady(true); setItems([]); } else setLoadError(friendlyGovError(er)); });
  };
  useEffect(load, []);
  const shown = useMemo(() => (items ? filterGovPosts(items, { kind }) : []), [items, kind]);
  const replace = (p) => setItems((l) => [p, ...(l || []).filter((x) => x.id !== p.id)]);
  const onDelete = async (p) => {
    if (!window.confirm(`Xóa bài "${p.title}"?`)) return;
    try { await deleteGovPost(p.id); setItems((l) => l.filter((x) => x.id !== p.id)); } catch (er) { setMsg(friendlyGovError(er)); }
  };

  return (
    <Box>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ justifyContent: "space-between", mb: 2 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 800 }}>Tin chính quyền</Typography>
          <Typography color="text.secondary">Hiện ở /chinh-quyen, tách khỏi tin tức chung. Thông báo nhanh (cắt điện, họp dân) vẫn đăng ở "Phú Tân hôm nay".</Typography>
        </Box>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setEditing({})} disabled={notReady}>Thêm bài</Button>
      </Stack>
      {notReady && <Alert severity="warning" sx={{ mb: 2 }}>Chưa có bảng dữ liệu: cần chạy <code>supabase/gov_posts_migration.sql</code> trên Supabase (chủ dự án duyệt).</Alert>}
      {loadError && <Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" onClick={load}>Thử lại</Button>}>{loadError}</Alert>}
      {msg && <Alert severity="info" sx={{ mb: 2 }} onClose={() => setMsg("")}>{msg}</Alert>}
      <TextField select size="small" label="Loại" value={kind} onChange={(e) => setKind(e.target.value)} sx={{ mb: 2, minWidth: 220 }}>
        <MenuItem value="">Tất cả</MenuItem>
        {KINDS.map((k) => <MenuItem key={k.key} value={k.key}>{k.label}</MenuItem>)}
      </TextField>
      {items === null && !loadError ? <CircularProgress aria-label="Đang tải" /> : (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead><TableRow><TableCell>Bài</TableCell><TableCell>Loại</TableCell><TableCell>Trạng thái</TableCell><TableCell>Ngày đăng</TableCell><TableCell align="right">Thao tác</TableCell></TableRow></TableHead>
            <TableBody>
              {shown.length === 0 && <TableRow><TableCell colSpan={5}><Typography color="text.secondary" sx={{ py: 2 }}>Chưa có bài nào.</Typography></TableCell></TableRow>}
              {shown.map((p) => (
                <TableRow key={p.id} hover>
                  <TableCell><b>{p.title}</b><br /><Typography variant="caption" color="text.secondary">{p.issuer}{p.confirmed_by ? ` · xác nhận: ${p.confirmed_by}` : " · chưa xác nhận"}</Typography></TableCell>
                  <TableCell>{KIND_BY_KEY[p.kind].label}</TableCell>
                  <TableCell>{p.status === "published" ? <Chip size="small" color="primary" label="Đã xuất bản" /> : <Chip size="small" label="Nháp" />}</TableCell>
                  <TableCell>{plainDate(p.published_at)}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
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
