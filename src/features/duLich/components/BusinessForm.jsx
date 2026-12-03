// Form đăng ký cơ sở dịch vụ địa phương (homestay, quán ăn, xe đò…). Admin duyệt rồi mới hiện.
import React, { useState } from "react";
import { Paper, Typography, TextField, MenuItem, Button, Alert, Stack } from "@mui/material";
import Turnstile from "../../../components/Turnstile";
import { KINDS, KIND_KEYS, validateSubmission, parseLatLng } from "../places.js";
import { submitBusiness } from "../placesApi";

const EMPTY = { kind: "food", name: "", address: "", phone: "", opening_hours: "", price_range: "", description: "", location: "", contact_name: "", contact_phone: "" };

export default function BusinessForm({ lang = "vi" }) {
  const [f, setF] = useState(EMPTY);
  const [token, setToken] = useState("");
  const [resetKey, setResetKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);
  const set = (k) => (e) => setF((o) => ({ ...o, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const coords = f.location.trim() ? parseLatLng(f.location) : null;
    if (f.location.trim() && !coords) { setStatus({ severity: "error", text: "Vị trí chưa đúng: dán tọa độ (10.63, 105.23) hoặc link Google Maps có tọa độ, hoặc bỏ trống." }); return; }
    const { location: _l, ...rest } = f;
    const payload = Object.fromEntries(Object.entries({ ...rest, ...(coords || {}) }).map(([k, v]) => [k, typeof v === "string" ? v.trim() || null : v]));
    const err = validateSubmission({ ...payload, latitude: coords?.latitude ?? "", longitude: coords?.longitude ?? "" });
    if (err) { setStatus({ severity: "error", text: err }); return; }
    setBusy(true);
    const { error } = await submitBusiness(payload, token);
    setBusy(false);
    setResetKey((k) => k + 1);
    if (error) { setStatus({ severity: "error", text: error.message }); return; }
    setStatus({ severity: "success", text: "Đã gửi đăng ký! Ban quản trị sẽ gọi xác minh rồi đăng lên trang trong vài ngày." });
    setF(EMPTY);
  };

  return (
    <Paper variant="outlined" component="form" onSubmit={submit} sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3, maxWidth: 640, bgcolor: "var(--color-surface)" }}>
      <Typography variant="h6" sx={{ fontWeight: 700 }}>Đăng ký cơ sở dịch vụ địa phương</Typography>
      <Typography variant="body2" sx={{ color: "var(--color-text-subtle)", mb: 2 }}>
        {lang === "en" ? "For local businesses (form in Vietnamese). " : ""}
        Homestay, quán ăn, cà phê, xe đò, đò ngang, cửa hàng đặc sản… đăng ký miễn phí. SĐT người liên hệ chỉ ban quản trị thấy, dùng để xác minh.
      </Typography>
      <Stack spacing={1.5}>
        <TextField select label="Loại hình *" value={f.kind} onChange={set("kind")}>
          {KIND_KEYS.map((k) => <MenuItem key={k} value={k}>{KINDS[k].emoji} {KINDS[k].vi}</MenuItem>)}
        </TextField>
        <TextField label="Tên cơ sở *" value={f.name} onChange={set("name")} slotProps={{ htmlInput: { maxLength: 120 } }} />
        <TextField label="Địa chỉ *" value={f.address} onChange={set("address")} placeholder="Số nhà, ấp/khóm, xã/thị trấn" slotProps={{ htmlInput: { maxLength: 200 } }} />
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
          <TextField label="SĐT của cơ sở (hiện công khai)" value={f.phone} onChange={set("phone")} fullWidth inputMode="tel" slotProps={{ htmlInput: { maxLength: 20 } }} />
          <TextField label="Giờ mở cửa" value={f.opening_hours} onChange={set("opening_hours")} fullWidth placeholder="6:00–21:00, nghỉ thứ Hai" slotProps={{ htmlInput: { maxLength: 200 } }} />
        </Stack>
        <TextField label="Giá tham khảo" value={f.price_range} onChange={set("price_range")} placeholder="30.000–60.000đ/món; phòng 250.000đ/đêm" slotProps={{ htmlInput: { maxLength: 100 } }} />
        <TextField label="Giới thiệu ngắn" value={f.description} onChange={set("description")} multiline minRows={3} slotProps={{ htmlInput: { maxLength: 2000 } }} />
        <TextField label="Vị trí (không bắt buộc)" value={f.location} onChange={set("location")} placeholder="Dán link Google Maps hoặc 10.6385, 105.2343" />
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
          <TextField label="Người liên hệ *" value={f.contact_name} onChange={set("contact_name")} fullWidth slotProps={{ htmlInput: { maxLength: 80 } }} />
          <TextField label="SĐT liên hệ (không công khai) *" value={f.contact_phone} onChange={set("contact_phone")} fullWidth inputMode="tel" slotProps={{ htmlInput: { maxLength: 20 } }} />
        </Stack>
        <Turnstile onToken={setToken} resetKey={resetKey} />
        {status && <Alert severity={status.severity}>{status.text}</Alert>}
        <Button type="submit" variant="contained" size="large" disabled={busy}>Gửi đăng ký</Button>
      </Stack>
    </Paper>
  );
}
