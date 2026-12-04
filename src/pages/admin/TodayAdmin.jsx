// Admin "Phú Tân hôm nay": nhập giá nông sản, đăng thông báo (ghim, hạn hiệu lực), sự kiện.
// Quyền ghi do RLS kiểm (chỉ role admin), xem supabase/phu_tan_today_migration.sql.
import React, { useEffect, useMemo, useState } from "react";
import {
  Box, Paper, Typography, Stack, Tabs, Tab, Button, Alert, TextField, MenuItem, Switch, FormControlLabel,
  Dialog, DialogTitle, DialogContent, DialogActions, IconButton, Chip, CircularProgress, Table, TableHead,
  TableRow, TableCell, TableBody, TableContainer,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import {
  listPrices, savePrice, deletePrice, listNotices, saveNotice, deleteNotice, listEvents, saveEvent, deleteEvent, friendlyError,
} from "../../features/today/todayApi";
import { invalidateTodayCache } from "../../features/today/useTodayData";
import { NOTICE_CATEGORY, EVENT_CATEGORY, noticeIsActive, todayVn, formatVnd, formatDayMonth, formatEventTime } from "../../features/today/todayLogic.js";
import { useGlobalToast } from "../../contexts/ToastContext";
import { VAPID_PUBLIC_KEY, sendBroadcast } from "../../lib/pushClient";

// ── Ngày giờ: <input type="datetime-local"> dùng giờ máy; quy về giờ VN rõ ràng ──
const toLocalInput = (iso) => {
  if (!iso) return "";
  const d = new Date(new Date(iso).getTime() + 7 * 3600000);
  return d.toISOString().slice(0, 16);
};
const fromLocalInput = (v) => (v ? new Date(`${v}:00+07:00`).toISOString() : null);

const COMMODITY_PRESETS = [
  ["lua-ir504", "Lúa IR 50404 (tươi)"], ["lua-om18", "Lúa OM 18 (tươi)"], ["lua-dai-thom8", "Lúa Đài Thơm 8 (tươi)"],
  ["nep", "Nếp tươi"], ["ca-tra", "Cá tra thịt"], ["xoai-cat", "Xoài cát Hòa Lộc"], ["xoai-keo", "Xoài keo"],
];
const slugify = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d")
  .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

function useList(loader) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const reload = () => loader().then((d) => { setItems(d); setError(""); }).catch((e) => setError(friendlyError(e)));
  useEffect(() => { reload(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return { items, error, reload, setItems };
}

function FormDialog({ open, title, busy, error, onClose, onSave, children }) {
  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Stack spacing={2} sx={{ mt: 1 }}>{children}</Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>Hủy</Button>
        <Button variant="contained" onClick={onSave} disabled={busy}>{busy ? <CircularProgress size={20} /> : "Lưu"}</Button>
      </DialogActions>
    </Dialog>
  );
}

function useEditor(blank, toForm, toRow, save, onSaved) {
  const [state, setState] = useState({ open: false, item: null });
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const openWith = (item) => { setForm(item ? toForm(item) : blank()); setError(""); setState({ open: true, item }); };
  const submit = async () => {
    const row = toRow(form);
    if (typeof row === "string") { setError(row); return; }
    setBusy(true);
    try {
      const saved = await save({ id: state.item?.id, ...row });
      invalidateTodayCache();
      onSaved(saved);
      setState({ open: false, item: null });
    } catch (e) { setError(friendlyError(e)); } finally { setBusy(false); }
  };
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  return { ...state, form, setForm, set, busy, error, openWith, close: () => setState({ open: false, item: null }), submit };
}

const SampleFlag = ({ row }) => row.is_sample ? <Chip size="small" label="Mẫu" color="warning" variant="outlined" sx={{ ml: 0.5 }} /> : null;

// ── Giá ─────────────────────────────────────────────────────────────────────

function PricesTab() {
  const toast = useGlobalToast();
  const { items, error, reload } = useList(() => listPrices(30));
  const ed = useEditor(
    () => ({ commodity: "", name: "", unit: "đ/kg", price: "", price_max: "", market: "Phú Tân", price_date: todayVn(), source: "", is_sample: false }),
    (r) => ({ ...r, price_max: r.price_max ?? "", source: r.source ?? "" }),
    (f) => {
      const name = f.name.trim();
      const commodity = f.commodity || slugify(name);
      const price = Number(String(f.price).replace(/[.,\s]/g, ""));
      const priceMax = f.price_max === "" ? null : Number(String(f.price_max).replace(/[.,\s]/g, ""));
      if (name.length < 2 || !/^[a-z0-9-]{2,40}$/.test(commodity)) return "Nhập tên mặt hàng.";
      if (!Number.isFinite(price) || price < 0 || f.price === "") return "Giá không hợp lệ.";
      if (priceMax != null && (!Number.isFinite(priceMax) || priceMax < price)) return "Giá cao nhất phải ≥ giá thấp nhất.";
      return { commodity, name, unit: f.unit.trim() || "đ/kg", price, price_max: priceMax, market: f.market.trim() || "Phú Tân", price_date: f.price_date, source: f.source.trim() || null, is_sample: !!f.is_sample };
    },
    savePrice,
    () => { toast.show("Đã lưu giá", "success"); reload(); },
  );
  const remove = async (r) => {
    if (!window.confirm(`Xóa giá ${r.name} ngày ${formatDayMonth(r.price_date)}?`)) return;
    try { await deletePrice(r.id); invalidateTodayCache(); reload(); } catch (e) { toast.show(friendlyError(e), "error"); }
  };
  const copyYesterday = (r) => { ed.openWith(null); ed.setForm({ ...r, id: undefined, price_max: r.price_max ?? "", source: r.source ?? "", price_date: todayVn(), is_sample: false }); };

  return (
    <Box>
      <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: "wrap", gap: 1 }}>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => ed.openWith(null)}>Nhập giá</Button>
        <Typography sx={{ alignSelf: "center", color: "text.secondary", fontSize: 14 }}>
          Mỗi mặt hàng + chợ + ngày chỉ một giá (nhập lại sẽ ghi đè). Bấm "Chép" để nhập nhanh giá hôm nay từ dòng cũ.
        </Typography>
      </Stack>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {!items ? <CircularProgress /> : items.length === 0 ? <Typography>Chưa có giá nào trong 30 ngày.</Typography> : (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead><TableRow><TableCell>Ngày</TableCell><TableCell>Mặt hàng</TableCell><TableCell align="right">Giá</TableCell><TableCell>Chợ</TableCell><TableCell /></TableRow></TableHead>
            <TableBody>
              {items.map((r) => (
                <TableRow key={r.id} hover>
                  <TableCell>{formatDayMonth(r.price_date)}</TableCell>
                  <TableCell>{r.name}<SampleFlag row={r} /></TableCell>
                  <TableCell align="right">{formatVnd(r.price)}{r.price_max ? `–${formatVnd(r.price_max)}` : ""} {r.unit}</TableCell>
                  <TableCell>{r.market}</TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>
                    <Button size="small" onClick={() => copyYesterday(r)}>Chép</Button>
                    <IconButton size="small" aria-label="Sửa" onClick={() => ed.openWith(r)}><EditIcon fontSize="small" /></IconButton>
                    <IconButton size="small" aria-label="Xóa" onClick={() => remove(r)}><DeleteOutlineIcon fontSize="small" /></IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      <FormDialog open={ed.open} title={ed.item ? "Sửa giá" : "Nhập giá"} busy={ed.busy} error={ed.error} onClose={ed.close} onSave={ed.submit}>
        <TextField select label="Mặt hàng có sẵn" value={COMMODITY_PRESETS.some(([k]) => k === ed.form.commodity) ? ed.form.commodity : ""}
          onChange={(e) => { const p = COMMODITY_PRESETS.find(([k]) => k === e.target.value); ed.setForm((f) => ({ ...f, commodity: p[0], name: p[1] })); }}
          helperText="Hoặc gõ tên mặt hàng mới bên dưới">
          {COMMODITY_PRESETS.map(([k, n]) => <MenuItem key={k} value={k}>{n}</MenuItem>)}
        </TextField>
        <TextField label="Tên mặt hàng" value={ed.form.name} onChange={(e) => ed.setForm((f) => ({ ...f, name: e.target.value, commodity: ed.item ? f.commodity : "" }))} slotProps={{ htmlInput: { maxLength: 80 } }} />
        <Stack direction="row" spacing={1}>
          <TextField label="Giá (thấp)" value={ed.form.price} onChange={ed.set("price")} inputMode="numeric" sx={{ flex: 1 }} />
          <TextField label="Giá cao (tùy chọn)" value={ed.form.price_max} onChange={ed.set("price_max")} inputMode="numeric" sx={{ flex: 1 }} />
          <TextField label="Đơn vị" value={ed.form.unit} onChange={ed.set("unit")} sx={{ width: 100 }} />
        </Stack>
        <Stack direction="row" spacing={1}>
          <TextField type="date" label="Ngày" value={ed.form.price_date} onChange={ed.set("price_date")} sx={{ flex: 1 }} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField label="Chợ / nơi thu mua" value={ed.form.market} onChange={ed.set("market")} sx={{ flex: 1 }} />
        </Stack>
        <TextField label="Nguồn" value={ed.form.source} onChange={ed.set("source")} placeholder="VD: Thương lái ấp Phú Hữu, Sở NN&MT An Giang" />
        <FormControlLabel control={<Switch checked={!!ed.form.is_sample} onChange={ed.set("is_sample")} />} label="Dữ liệu mẫu (chưa chính thức)" />
      </FormDialog>
    </Box>
  );
}

// ── Thông báo ───────────────────────────────────────────────────────────────

function NoticesTab() {
  const toast = useGlobalToast();
  const { items, error, reload } = useList(listNotices);
  const ed = useEditor(
    () => ({ category: "power", title: "", body: "", area: "", issuer: "UBND xã Phú Tân", pinned: false, valid_from: toLocalInput(new Date().toISOString()), valid_to: "", published: true, is_sample: false }),
    (n) => ({ ...n, area: n.area ?? "", issuer: n.issuer ?? "", valid_from: toLocalInput(n.valid_from), valid_to: toLocalInput(n.valid_to) }),
    (f) => {
      if (f.title.trim().length < 3) return "Tiêu đề ít nhất 3 ký tự.";
      if (!f.body.trim()) return "Nhập nội dung thông báo.";
      if (!f.valid_from) return "Chọn thời điểm bắt đầu.";
      if (f.valid_to && f.valid_to <= f.valid_from) return "Hạn hiệu lực phải sau thời điểm bắt đầu.";
      return {
        category: f.category, title: f.title.trim().slice(0, 200), body: f.body.trim().slice(0, 4000), area: f.area.trim() || null, issuer: f.issuer.trim() || null,
        pinned: !!f.pinned, valid_from: fromLocalInput(f.valid_from), valid_to: fromLocalInput(f.valid_to), published: !!f.published, is_sample: !!f.is_sample,
      };
    },
    saveNotice,
    () => { toast.show("Đã lưu thông báo", "success"); reload(); },
  );
  const remove = async (n) => {
    if (!window.confirm(`Xóa thông báo "${n.title}"?`)) return;
    try { await deleteNotice(n.id); invalidateTodayCache(); reload(); } catch (e) { toast.show(friendlyError(e), "error"); }
  };
  const togglePin = async (n) => {
    try { await saveNotice({ id: n.id, pinned: !n.pinned }); invalidateTodayCache(); reload(); } catch (e) { toast.show(friendlyError(e), "error"); }
  };

  return (
    <Box>
      <Button variant="contained" startIcon={<AddIcon />} onClick={() => ed.openWith(null)} sx={{ mb: 2 }}>Đăng thông báo</Button>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {!items ? <CircularProgress /> : items.length === 0 ? <Typography>Chưa có thông báo.</Typography> : (
        <Stack spacing={1}>
          {items.map((n) => {
            const cat = NOTICE_CATEGORY[n.category] ?? NOTICE_CATEGORY.other;
            const live = noticeIsActive(n);
            return (
              <Paper key={n.id} variant="outlined" sx={{ p: 1.5, opacity: live ? 1 : 0.6 }}>
                <Stack direction="row" alignItems="flex-start" spacing={1}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.5, mb: 0.5 }}>
                      {n.pinned && <Chip size="small" color="primary" label="📌 Ghim" />}
                      <Chip size="small" label={`${cat.emoji} ${cat.label}`} />
                      <Chip size="small" label={!n.published ? "Nháp" : live ? "Đang hiển thị" : "Hết hạn / chưa tới"} color={live ? "success" : "default"} variant="outlined" />
                      <SampleFlag row={n} />
                    </Stack>
                    <Typography sx={{ fontWeight: 700 }}>{n.title}</Typography>
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                      {formatEventTime({ starts_at: n.valid_from, ends_at: n.valid_to })}
                    </Typography>
                  </Box>
                  <Button size="small" onClick={() => togglePin(n)}>{n.pinned ? "Bỏ ghim" : "Ghim"}</Button>
                  <IconButton size="small" aria-label="Sửa" onClick={() => ed.openWith(n)}><EditIcon fontSize="small" /></IconButton>
                  <IconButton size="small" aria-label="Xóa" onClick={() => remove(n)}><DeleteOutlineIcon fontSize="small" /></IconButton>
                </Stack>
              </Paper>
            );
          })}
        </Stack>
      )}
      <FormDialog open={ed.open} title={ed.item ? "Sửa thông báo" : "Đăng thông báo"} busy={ed.busy} error={ed.error} onClose={ed.close} onSave={ed.submit}>
        <TextField select label="Loại" value={ed.form.category} onChange={ed.set("category")}>
          {Object.entries(NOTICE_CATEGORY).map(([k, v]) => <MenuItem key={k} value={k}>{v.emoji} {v.label}</MenuItem>)}
        </TextField>
        <TextField label="Tiêu đề" value={ed.form.title} onChange={ed.set("title")} placeholder="VD: Cắt điện ấp Phú Hữu từ 7g–11g ngày 05/12" slotProps={{ htmlInput: { maxLength: 200 } }} />
        <TextField label="Nội dung" value={ed.form.body} onChange={ed.set("body")} multiline minRows={4} slotProps={{ htmlInput: { maxLength: 4000 } }} />
        <Stack direction="row" spacing={1}>
          <TextField label="Khu vực" value={ed.form.area} onChange={ed.set("area")} sx={{ flex: 1 }} />
          <TextField label="Đơn vị ban hành" value={ed.form.issuer} onChange={ed.set("issuer")} sx={{ flex: 1 }} />
        </Stack>
        <Stack direction="row" spacing={1}>
          <TextField type="datetime-local" label="Hiển thị từ (giờ VN)" value={ed.form.valid_from} onChange={ed.set("valid_from")} sx={{ flex: 1 }} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField type="datetime-local" label="Hết hạn (tùy chọn)" value={ed.form.valid_to} onChange={ed.set("valid_to")} sx={{ flex: 1 }} slotProps={{ inputLabel: { shrink: true } }} />
        </Stack>
        <FormControlLabel control={<Switch checked={!!ed.form.pinned} onChange={ed.set("pinned")} />} label="Ghim lên đầu" />
        <FormControlLabel control={<Switch checked={!!ed.form.published} onChange={ed.set("published")} />} label="Đăng công khai" />
        <FormControlLabel control={<Switch checked={!!ed.form.is_sample} onChange={ed.set("is_sample")} />} label="Dữ liệu mẫu (chưa chính thức)" />
      </FormDialog>
    </Box>
  );
}

// ── Sự kiện ─────────────────────────────────────────────────────────────────

function EventsTab() {
  const toast = useGlobalToast();
  const { items, error, reload } = useList(() => listEvents({ includePast: true }));
  const ed = useEditor(
    () => ({ title: "", description: "", location: "", category: "festival", starts_at: "", ends_at: "", all_day: false, published: true, is_sample: false }),
    (e) => ({ ...e, description: e.description ?? "", location: e.location ?? "", starts_at: toLocalInput(e.starts_at), ends_at: toLocalInput(e.ends_at) }),
    (f) => {
      if (f.title.trim().length < 3) return "Tiêu đề ít nhất 3 ký tự.";
      if (!f.starts_at) return "Chọn thời gian bắt đầu.";
      if (f.ends_at && f.ends_at < f.starts_at) return "Thời gian kết thúc phải sau khi bắt đầu.";
      return {
        title: f.title.trim().slice(0, 200), description: f.description.trim() || null, location: f.location.trim() || null, category: f.category,
        starts_at: fromLocalInput(f.starts_at), ends_at: fromLocalInput(f.ends_at), all_day: !!f.all_day, published: !!f.published, is_sample: !!f.is_sample,
      };
    },
    saveEvent,
    () => { toast.show("Đã lưu sự kiện", "success"); reload(); },
  );
  const remove = async (e) => {
    if (!window.confirm(`Xóa sự kiện "${e.title}"?`)) return;
    try { await deleteEvent(e.id); invalidateTodayCache(); reload(); } catch (err) { toast.show(friendlyError(err), "error"); }
  };
  const sorted = useMemo(() => [...(items || [])].sort((a, b) => new Date(b.starts_at) - new Date(a.starts_at)), [items]);

  return (
    <Box>
      <Button variant="contained" startIcon={<AddIcon />} onClick={() => ed.openWith(null)} sx={{ mb: 2 }}>Thêm sự kiện</Button>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {!items ? <CircularProgress /> : sorted.length === 0 ? <Typography>Chưa có sự kiện.</Typography> : (
        <Stack spacing={1}>
          {sorted.map((e) => (
            <Paper key={e.id} variant="outlined" sx={{ p: 1.5 }}>
              <Stack direction="row" alignItems="flex-start" spacing={1}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 700 }}>{(EVENT_CATEGORY[e.category] ?? EVENT_CATEGORY.other).emoji} {e.title}<SampleFlag row={e} />{!e.published && <Chip size="small" label="Nháp" sx={{ ml: 0.5 }} />}</Typography>
                  <Typography variant="body2" sx={{ color: "text.secondary" }}>{formatEventTime(e)}{e.location ? ` · ${e.location}` : ""}</Typography>
                </Box>
                <IconButton size="small" aria-label="Sửa" onClick={() => ed.openWith(e)}><EditIcon fontSize="small" /></IconButton>
                <IconButton size="small" aria-label="Xóa" onClick={() => remove(e)}><DeleteOutlineIcon fontSize="small" /></IconButton>
              </Stack>
            </Paper>
          ))}
        </Stack>
      )}
      <FormDialog open={ed.open} title={ed.item ? "Sửa sự kiện" : "Thêm sự kiện"} busy={ed.busy} error={ed.error} onClose={ed.close} onSave={ed.submit}>
        <TextField label="Tên sự kiện" value={ed.form.title} onChange={ed.set("title")} slotProps={{ htmlInput: { maxLength: 200 } }} />
        <TextField select label="Loại" value={ed.form.category} onChange={ed.set("category")}>
          {Object.entries(EVENT_CATEGORY).map(([k, v]) => <MenuItem key={k} value={k}>{v.emoji} {v.label}</MenuItem>)}
        </TextField>
        <TextField label="Địa điểm" value={ed.form.location} onChange={ed.set("location")} slotProps={{ htmlInput: { maxLength: 200 } }} />
        <Stack direction="row" spacing={1}>
          <TextField type="datetime-local" label="Bắt đầu (giờ VN)" value={ed.form.starts_at} onChange={ed.set("starts_at")} sx={{ flex: 1 }} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField type="datetime-local" label="Kết thúc (tùy chọn)" value={ed.form.ends_at} onChange={ed.set("ends_at")} sx={{ flex: 1 }} slotProps={{ inputLabel: { shrink: true } }} />
        </Stack>
        <TextField label="Mô tả" value={ed.form.description} onChange={ed.set("description")} multiline minRows={3} slotProps={{ htmlInput: { maxLength: 4000 } }} />
        <FormControlLabel control={<Switch checked={!!ed.form.all_day} onChange={ed.set("all_day")} />} label="Diễn ra cả ngày" />
        <FormControlLabel control={<Switch checked={!!ed.form.published} onChange={ed.set("published")} />} label="Đăng công khai" />
        <FormControlLabel control={<Switch checked={!!ed.form.is_sample} onChange={ed.set("is_sample")} />} label="Dữ liệu mẫu (chưa chính thức)" />
      </FormDialog>
    </Box>
  );
}

// ── Thông báo khẩn qua Web Push (#22): chỉ tới máy người dân đã tự bật; server kiểm quyền admin ──
function PushTab() {
  const [msg, setMsg] = useState({ title: "", body: "", url: "/phu-tan-hom-nay" });
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const ready = !!VAPID_PUBLIC_KEY;

  const send = async () => {
    setBusy(true); setError(""); setResult(null);
    try {
      setResult(await sendBroadcast(msg));
      setMsg((m) => ({ ...m, title: "", body: "" }));
    } catch (e) {
      setError(/PUSH_NOT_CONFIGURED|503/.test(String(e?.message || e)) ? "Máy chủ chưa có khóa VAPID: chưa gửi được." : "Gửi không được. Kiểm tra mạng hoặc quyền admin.");
    } finally { setBusy(false); setConfirm(false); }
  };

  return (
    <Stack spacing={2} sx={{ maxWidth: 560 }}>
      {!ready && (
        <Alert severity="warning">
          Chưa cấu hình Web Push (thiếu VITE_VAPID_PUBLIC_KEY ở web và VAPID_* ở Edge Function web-push). Người dân chưa bật được thông báo; nút gửi bị khóa.
        </Alert>
      )}
      <Typography sx={{ color: "text.secondary" }}>
        Chỉ dùng cho tin khẩn (bão, lũ, cắt điện). Thông báo tới mọi máy đã bật, không hoàn tác được.
      </Typography>
      <TextField label="Tiêu đề (≤ 80 ký tự)" value={msg.title} onChange={(e) => setMsg({ ...msg, title: e.target.value })} slotProps={{ htmlInput: { maxLength: 80 } }} />
      <TextField label="Nội dung (≤ 240 ký tự)" value={msg.body} multiline minRows={3} onChange={(e) => setMsg({ ...msg, body: e.target.value })} slotProps={{ htmlInput: { maxLength: 240 } }} />
      <TextField label="Mở trang khi bấm" value={msg.url} onChange={(e) => setMsg({ ...msg, url: e.target.value })} helperText="Đường dẫn trong trang, ví dụ /phu-tan-hom-nay" />
      {error && <Alert severity="error">{error}</Alert>}
      {result && <Alert severity="success">Đã gửi {result.sent}/{result.total} máy{result.removed ? `, bỏ ${result.removed} đăng ký hết hạn` : ""}{result.failed ? `, ${result.failed} lỗi` : ""}.</Alert>}
      <Box>
        <Button variant="contained" color="error" disabled={!ready || busy || !msg.title.trim() || !msg.body.trim()} onClick={() => setConfirm(true)}>
          Gửi thông báo khẩn
        </Button>
      </Box>
      <Dialog open={confirm} onClose={busy ? undefined : () => setConfirm(false)}>
        <DialogTitle>Gửi tới mọi máy đã bật?</DialogTitle>
        <DialogContent><Typography sx={{ fontWeight: 700 }}>{msg.title}</Typography><Typography>{msg.body}</Typography></DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm(false)} disabled={busy}>Hủy</Button>
          <Button color="error" variant="contained" onClick={send} disabled={busy}>{busy ? <CircularProgress size={20} /> : "Gửi"}</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

export default function TodayAdmin() {
  const [tab, setTab] = useState(0);
  return (
    <Box>
      <Typography variant="h5" sx={{ mb: 1, fontWeight: 700 }}>Phú Tân hôm nay</Typography>
      <Typography sx={{ mb: 2, color: "text.secondary" }}>
        Dữ liệu hiện trên trang chủ và trang /phu-tan-hom-nay. Số liệu chưa có từ UBND hãy bật "Dữ liệu mẫu" để bà con biết.
      </Typography>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }} variant="scrollable" allowScrollButtonsMobile>
        <Tab label="Giá nông sản" /><Tab label="Thông báo" /><Tab label="Sự kiện" /><Tab label="Gửi thông báo khẩn" />
      </Tabs>
      {tab === 0 && <PricesTab />}
      {tab === 1 && <NoticesTab />}
      {tab === 2 && <EventsTab />}
      {tab === 3 && <PushTab />}
    </Box>
  );
}
