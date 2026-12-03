// Admin: địa điểm du lịch & ẩm thực, duyệt đăng ký cơ sở, duyệt đánh giá
import React, { useCallback, useEffect, useState } from "react";
import {
  Box, Typography, Tabs, Tab, Button, Paper, Chip, Stack, Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, MenuItem, FormControlLabel, Switch, Alert, Rating, IconButton, Tooltip,
} from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import AddIcon from "@mui/icons-material/Add";
import { KINDS, KIND_KEYS, slugify, parseLatLng, hasCoords } from "../../features/duLich/places.js";
import {
  adminListPlaces, savePlace, deletePlace, listSubmissions, setSubmission,
  listPendingReviews, setReviewStatus, deleteReview, friendlyError,
} from "../../features/duLich/placesApi";
import { uploadPostImage } from "../../lib/supabaseClient";
import { useGlobalToast } from "../../contexts/ToastContext";

const EMPTY = {
  slug: "", kind: "sight", name: "", name_en: "", summary: "", summary_en: "", description: "", address: "", phone: "",
  website: "", location: "", opening_hours: "", price_range: "", image_url: "", gallery: "", is_business: false,
  is_featured: false, is_published: true, display_order: 0,
};

const toForm = (p) => ({
  ...EMPTY,
  ...Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v ?? (typeof EMPTY[k] === "boolean" ? false : "")])),
  location: hasCoords(p) ? `${p.latitude}, ${p.longitude}` : "",
  gallery: (p.gallery || []).join("\n"),
});

function PlaceDialog({ initial, onClose, onSaved }) {
  const [f, setF] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setF((o) => ({ ...o, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const upload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try { const url = await uploadPostImage(file); setF((o) => ({ ...o, image_url: url })); } catch (err) { setError(friendlyError(err)); }
    setBusy(false);
  };

  const save = async () => {
    setError("");
    const coords = f.location.trim() ? parseLatLng(f.location) : { latitude: null, longitude: null };
    if (!coords) { setError("Tọa độ chưa đúng (vd 10.6385, 105.2343 hoặc link Google Maps có @lat,lng)."); return; }
    const slug = f.slug.trim() || slugify(f.name);
    if (!f.name.trim() || !slug) { setError("Cần tên địa điểm."); return; }
    const { location: _l, submissionId: _s, ...rest } = f;
    const clean = Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, typeof v === "string" ? v.trim() || null : v]));
    const place = {
      ...clean, ...coords, slug,
      gallery: f.gallery.split(/\s+/).map((s) => s.trim()).filter(Boolean),
      display_order: Number(f.display_order) || 0,
    };
    setBusy(true);
    try {
      const saved = await savePlace(place);
      if (initial.submissionId) await setSubmission(initial.submissionId, { status: "approved", place_id: saved.id });
      onSaved(saved);
    } catch (err) {
      setError(friendlyError(err));
    }
    setBusy(false);
  };

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>{f.id ? "Sửa địa điểm" : initial.submissionId ? "Duyệt đăng ký → tạo địa điểm" : "Thêm địa điểm"}</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5} sx={{ pt: 1 }}>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
            <TextField select label="Loại" value={f.kind} onChange={set("kind")} sx={{ minWidth: 200 }}>
              {KIND_KEYS.map((k) => <MenuItem key={k} value={k}>{KINDS[k].emoji} {KINDS[k].vi}</MenuItem>)}
            </TextField>
            <TextField label="Tên *" value={f.name} onChange={set("name")} fullWidth />
          </Stack>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
            <TextField label="Tên tiếng Anh" value={f.name_en} onChange={set("name_en")} fullWidth />
            <TextField label="Slug (đường dẫn)" value={f.slug} onChange={set("slug")} placeholder={slugify(f.name)} fullWidth />
          </Stack>
          <TextField label="Tóm tắt" value={f.summary} onChange={set("summary")} multiline minRows={2} slotProps={{ htmlInput: { maxLength: 500 } }} />
          <TextField label="Tóm tắt tiếng Anh" value={f.summary_en} onChange={set("summary_en")} multiline minRows={2} slotProps={{ htmlInput: { maxLength: 500 } }} />
          <TextField label="Mô tả chi tiết" value={f.description} onChange={set("description")} multiline minRows={3} slotProps={{ htmlInput: { maxLength: 5000 } }} />
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
            <TextField label="Giờ mở cửa" value={f.opening_hours} onChange={set("opening_hours")} fullWidth />
            <TextField label="Giá" value={f.price_range} onChange={set("price_range")} fullWidth />
          </Stack>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
            <TextField label="Địa chỉ" value={f.address} onChange={set("address")} fullWidth />
            <TextField label="SĐT công khai" value={f.phone} onChange={set("phone")} fullWidth />
          </Stack>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
            <TextField label="Tọa độ (lat, lng) hoặc link Google Maps" value={f.location} onChange={set("location")} fullWidth />
            <TextField label="Website (https://…)" value={f.website} onChange={set("website")} fullWidth />
          </Stack>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
            <TextField label="Ảnh chính (URL)" value={f.image_url} onChange={set("image_url")} fullWidth />
            <Button component="label" variant="outlined" disabled={busy} sx={{ flexShrink: 0 }}>
              Tải ảnh<input type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={upload} />
            </Button>
          </Stack>
          <TextField label="Ảnh khác (mỗi dòng 1 URL, tối đa 12)" value={f.gallery} onChange={set("gallery")} multiline minRows={2} />
          <Stack direction="row" spacing={2} sx={{ flexWrap: "wrap", alignItems: "center" }}>
            <FormControlLabel control={<Switch checked={!!f.is_published} onChange={set("is_published")} />} label="Hiển thị" />
            <FormControlLabel control={<Switch checked={!!f.is_featured} onChange={set("is_featured")} />} label="Nổi bật" />
            <FormControlLabel control={<Switch checked={!!f.is_business} onChange={set("is_business")} />} label="Cơ sở kinh doanh" />
            <TextField label="Thứ tự" type="number" size="small" value={f.display_order} onChange={set("display_order")} sx={{ width: 100 }} />
          </Stack>
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Hủy</Button>
        <Button variant="contained" onClick={save} disabled={busy}>Lưu</Button>
      </DialogActions>
    </Dialog>
  );
}

export default function AdminPlaces() {
  const toast = useGlobalToast();
  const [tab, setTab] = useState("places");
  const [places, setPlaces] = useState([]);
  const [subs, setSubs] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    Promise.all([adminListPlaces(), listSubmissions(), listPendingReviews()])
      .then(([p, s, r]) => { setPlaces(p); setSubs(s); setReviews(r); setError(""); })
      .catch((err) => setError(friendlyError(err)));
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async (fn, ok) => {
    try { await fn(); toast.show(ok, "success"); load(); } catch (err) { toast.show(friendlyError(err), "error"); }
  };

  const fromSubmission = (s) => setEditing({
    ...EMPTY, submissionId: s.id, kind: s.kind, name: s.name, address: s.address || "", phone: s.phone || "",
    opening_hours: s.opening_hours || "", price_range: s.price_range || "", description: s.description || "",
    summary: (s.description || "").slice(0, 300), location: s.latitude != null ? `${s.latitude}, ${s.longitude}` : "",
    is_business: true,
  });

  return (
    <Box>
      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 2 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Du lịch & ẩm thực</Typography>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setEditing({ ...EMPTY })}>Thêm địa điểm</Button>
      </Stack>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}. Đã chạy supabase/tourism_migration.sql chưa?</Alert>}
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab value="places" label={`Địa điểm (${places.length})`} />
        <Tab value="subs" label={`Đăng ký chờ duyệt (${subs.length})`} />
        <Tab value="reviews" label={`Đánh giá chờ duyệt (${reviews.length})`} />
      </Tabs>

      {tab === "places" && places.map((p) => (
        <Paper key={p.id} variant="outlined" sx={{ p: 1.5, mb: 1, display: "flex", gap: 1.5, alignItems: "center", flexWrap: "wrap" }}>
          <Typography sx={{ fontSize: 22 }}>{KINDS[p.kind]?.emoji}</Typography>
          <Box sx={{ flex: 1, minWidth: 200 }}>
            <Typography sx={{ fontWeight: 700 }}>{p.name}</Typography>
            <Typography variant="caption" sx={{ color: "text.secondary" }}>/du-lich/{p.slug} · {p.rating_count} đánh giá</Typography>
          </Box>
          {!p.is_published && <Chip size="small" label="Ẩn" />}
          {!hasCoords(p) && <Chip size="small" color="warning" variant="outlined" label="Thiếu tọa độ" />}
          {!p.opening_hours && <Chip size="small" color="warning" variant="outlined" label="Thiếu giờ mở cửa" />}
          <Tooltip title="Sửa"><IconButton onClick={() => setEditing(toForm(p))}><EditIcon /></IconButton></Tooltip>
          <Tooltip title="Xóa"><IconButton onClick={() => window.confirm(`Xóa "${p.name}" và toàn bộ đánh giá?`) && run(() => deletePlace(p.id), "Đã xóa")}><DeleteOutlinedIcon /></IconButton></Tooltip>
        </Paper>
      ))}

      {tab === "subs" && (subs.length === 0 ? <Typography color="text.secondary">Không có đăng ký nào đang chờ.</Typography> : subs.map((s) => (
        <Paper key={s.id} variant="outlined" sx={{ p: 2, mb: 1.5 }}>
          <Typography sx={{ fontWeight: 700 }}>{KINDS[s.kind]?.emoji} {s.name}</Typography>
          <Typography variant="body2">{s.address}{s.phone && ` · SĐT cơ sở: ${s.phone}`}</Typography>
          <Typography variant="body2">{[s.opening_hours, s.price_range].filter(Boolean).join(" · ")}</Typography>
          {s.description && <Typography variant="body2" sx={{ color: "text.secondary", whiteSpace: "pre-wrap" }}>{s.description}</Typography>}
          <Typography variant="body2" sx={{ mt: 1 }}>
            Liên hệ xác minh: <b>{s.contact_name}</b> – <a href={`tel:${s.contact_phone}`}>{s.contact_phone}</a> · {new Date(s.created_at).toLocaleString("vi-VN")}
          </Typography>
          <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
            <Button size="small" variant="contained" onClick={() => fromSubmission(s)}>Duyệt & tạo địa điểm</Button>
            <Button size="small" color="error" onClick={() => run(() => setSubmission(s.id, { status: "rejected" }), "Đã từ chối")}>Từ chối</Button>
          </Stack>
        </Paper>
      )))}

      {tab === "reviews" && (reviews.length === 0 ? <Typography color="text.secondary">Không có đánh giá nào đang chờ.</Typography> : reviews.map((r) => (
        <Paper key={r.id} variant="outlined" sx={{ p: 2, mb: 1.5 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
            <Typography sx={{ fontWeight: 700 }}>{r.author_name}</Typography>
            <Rating value={r.rating} readOnly size="small" />
            <Typography variant="caption">về <a href={`/du-lich/${r.places?.slug}`} target="_blank" rel="noopener noreferrer">{r.places?.name}</a> · {new Date(r.created_at).toLocaleString("vi-VN")}</Typography>
          </Stack>
          {r.comment && <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", my: 0.5 }}>{r.comment}</Typography>}
          <Stack direction="row" spacing={1}>
            <Button size="small" variant="contained" onClick={() => run(() => setReviewStatus(r.id, "approved"), "Đã duyệt")}>Duyệt</Button>
            <Button size="small" onClick={() => run(() => setReviewStatus(r.id, "rejected"), "Đã từ chối")}>Từ chối</Button>
            <Button size="small" color="error" onClick={() => run(() => deleteReview(r.id), "Đã xóa")}>Xóa (spam)</Button>
          </Stack>
        </Paper>
      )))}

      {editing && <PlaceDialog initial={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); toast.show("Đã lưu", "success"); load(); }} />}
    </Box>
  );
}
