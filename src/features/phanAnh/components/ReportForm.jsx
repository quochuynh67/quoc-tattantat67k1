// Form gửi phản ánh: loại, mô tả, ảnh, vị trí (GPS/ghim), ấp, SĐT tùy chọn → mã tra cứu.
import React, { useEffect, useState } from "react";
import { Alert, Box, Button, Chip, IconButton, Paper, Stack, TextField, Typography } from "@mui/material";
import AddAPhotoIcon from "@mui/icons-material/AddAPhoto";
import CloseIcon from "@mui/icons-material/Close";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import Turnstile from "../../../components/Turnstile";
import { CATEGORIES, DESCRIPTION_MAX, MAX_PHOTOS, PHOTO_TYPES, validateReport, friendlyReportError } from "../reportLogic.js";
import { submitReport } from "../reportApi";
import LocationPicker from "./LocationPicker";
import { rememberCode } from "./myCodes";

const EMPTY = { category: "", description: "", locationText: "", hamlet: "", phone: "", position: null };

export default function ReportForm({ onTrack }) {
  const [form, setForm] = useState(EMPTY);
  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [errors, setErrors] = useState({});
  const [state, setState] = useState({ sending: false, error: "", code: "" });
  const [token, setToken] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);

  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [files]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const addFiles = (e) => {
    const picked = Array.from(e.target.files || []).filter((f) => PHOTO_TYPES.includes(f.type) || /\.(heic|heif)$/i.test(f.name));
    setFiles((prev) => [...prev, ...picked].slice(0, MAX_PHOTOS));
    e.target.value = "";
  };

  const submit = async (e) => {
    e.preventDefault();
    const { errors: errs, payload } = validateReport(form);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setState({ sending: true, error: "", code: "" });
    try {
      const code = await submitReport(payload, files, token);
      rememberCode(code);
      setState({ sending: false, error: "", code });
      setForm(EMPTY);
      setFiles([]);
    } catch (err) {
      setState({ sending: false, error: friendlyReportError(err), code: "" });
    } finally {
      setCaptchaKey((k) => k + 1);
    }
  };

  if (state.code) {
    return (
      <Paper variant="outlined" sx={{ p: 3, borderRadius: 3, textAlign: "center" }}>
        <Typography variant="h5" sx={{ mb: 1 }}>✅ Đã gửi phản ánh</Typography>
        <Typography color="text.secondary">Bà con giữ lại mã này để tra cứu tiến độ xử lý:</Typography>
        <Stack direction="row" justifyContent="center" alignItems="center" spacing={1} sx={{ my: 2 }}>
          <Typography component="code" sx={{ fontSize: 28, fontWeight: 800, letterSpacing: 2, fontFamily: "monospace" }}>{state.code}</Typography>
          <IconButton aria-label="Chép mã" onClick={() => navigator.clipboard?.writeText(state.code)}><ContentCopyIcon /></IconButton>
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Mã cũng được lưu trên máy này. Cán bộ sẽ tiếp nhận và cập nhật trạng thái: Mới → Đã tiếp nhận → Đang xử lý → Đã xong.
        </Typography>
        <Stack direction="row" spacing={1} justifyContent="center">
          <Button variant="contained" onClick={() => onTrack?.(state.code)}>Xem tiến độ</Button>
          <Button onClick={() => setState({ sending: false, error: "", code: "" })}>Gửi phản ánh khác</Button>
        </Stack>
      </Paper>
    );
  }

  return (
    <Paper component="form" onSubmit={submit} variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3 }} noValidate>
      <Typography variant="h6" sx={{ mb: 0.5 }}>Gửi phản ánh, kiến nghị</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Việc khẩn cấp xin gọi ngay 113 (công an), 114 (cứu hỏa), 115 (cấp cứu).
      </Typography>

      <Typography variant="subtitle2" sx={{ mb: 1 }}>Loại sự việc *</Typography>
      <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1, mb: 0.5 }}>
        {CATEGORIES.map((c) => (
          <Chip key={c.key} label={`${c.icon} ${c.label}`} clickable
            color={form.category === c.key ? "primary" : "default"} variant={form.category === c.key ? "filled" : "outlined"}
            onClick={() => setForm((f) => ({ ...f, category: c.key }))} />
        ))}
      </Stack>
      {errors.category && <Typography variant="caption" color="error">{errors.category}</Typography>}

      <TextField label="Mô tả sự việc *" value={form.description} onChange={set("description")} multiline minRows={3} fullWidth
        sx={{ mt: 2 }} error={!!errors.description}
        helperText={errors.description || `${form.description.length}/${DESCRIPTION_MAX} · Ghi rõ sự việc, từ khi nào, mức độ ảnh hưởng`}
        slotProps={{ htmlInput: { maxLength: DESCRIPTION_MAX } }} />

      <Typography variant="subtitle2" sx={{ mt: 2, mb: 1 }}>Ảnh hiện trường (tối đa {MAX_PHOTOS}, mỗi ảnh ≤ 5 MB)</Typography>
      <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1 }}>
        {previews.map((url, i) => (
          <Box key={url} sx={{ position: "relative", width: 84, height: 84, borderRadius: 2, overflow: "hidden", bgcolor: "action.hover" }}>
            <img src={url} alt={`Ảnh ${i + 1}`} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            <IconButton size="small" aria-label="Bỏ ảnh" onClick={() => setFiles((f) => f.filter((_, j) => j !== i))}
              sx={{ position: "absolute", top: 2, right: 2, bgcolor: "rgba(0,0,0,.55)", color: "#fff", "&:hover": { bgcolor: "rgba(0,0,0,.75)" } }}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </Box>
        ))}
        {files.length < MAX_PHOTOS && (
          <Button component="label" variant="outlined" sx={{ width: 84, height: 84, borderRadius: 2, flexDirection: "column", fontSize: 12 }}>
            <AddAPhotoIcon />Thêm ảnh
            <input hidden type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple onChange={addFiles} />
          </Button>
        )}
      </Stack>
      <Typography variant="caption" color="text.secondary">Ảnh được thu nhỏ và xóa thông tin vị trí trong ảnh trước khi gửi.</Typography>

      <Typography variant="subtitle2" sx={{ mt: 2, mb: 1 }}>Vị trí *</Typography>
      <LocationPicker value={form.position} onChange={(position) => setForm((f) => ({ ...f, position }))} error={errors.position} />
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ mt: 2 }}>
        <TextField label="Địa điểm, mốc gần nhất" value={form.locationText} onChange={set("locationText")} fullWidth
          error={!!errors.locationText} helperText={errors.locationText || "Ví dụ: trước cổng chợ, gần cầu…"} slotProps={{ htmlInput: { maxLength: 200 } }} />
        <TextField label="Ấp / khóm" value={form.hamlet} onChange={set("hamlet")} fullWidth slotProps={{ htmlInput: { maxLength: 80 } }}
          helperText="Giúp chuyển đúng cán bộ phụ trách" />
      </Stack>

      <TextField label="Số điện thoại (tùy chọn)" value={form.phone} onChange={set("phone")} fullWidth sx={{ mt: 2 }}
        slotProps={{ htmlInput: { inputMode: "tel", maxLength: 16 } }} error={!!errors.phone}
        helperText={errors.phone || "Chỉ cán bộ xử lý thấy, để liên hệ khi cần. Không hiện công khai."} />

      <Box sx={{ mt: 2 }}><Turnstile onToken={setToken} resetKey={captchaKey} /></Box>
      {state.error && <Alert severity="error" sx={{ mt: 2 }}>{state.error}</Alert>}
      <Button type="submit" variant="contained" size="large" fullWidth sx={{ mt: 2 }} disabled={state.sending}>
        {state.sending ? "Đang gửi…" : "Gửi phản ánh"}
      </Button>
      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
        Phản ánh chỉ hiện trên bản đồ công khai sau khi cán bộ duyệt, không kèm số điện thoại.
      </Typography>
    </Paper>
  );
}
