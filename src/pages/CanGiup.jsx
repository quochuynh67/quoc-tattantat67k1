// /can-giup-do – Hoàn cảnh cần giúp đỡ (#19). Chỉ hồ sơ admin đã xác minh; nội dung công khai do admin viết lại,
// không tên/SĐT/địa chỉ của người cần giúp. Chưa nhận tiền qua web (chờ UBND/Mặt trận đồng ý).
import React, { useEffect, useMemo, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Alert, Box, Chip, Container, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography,
} from "@mui/material";
import { AppButton, ContentCard, EmptyState, ErrorState, LoadingSkeleton, SectionHeader } from "../components/ui";
import Turnstile from "../components/Turnstile";
import { URGENCY, STATUS, SUPPORT_TYPES, sortHelp, validateVolunteer } from "../features/canGiup/helpLogic.js";
import { plainDate } from "../features/thuTuc/procedureLogic.js";
import { loadPublicHelp, volunteerFormReady, registerVolunteer, friendlyHelpError } from "../features/canGiup/helpApi";

const EMPTY = { name: "", phone: "", support_type: "", description: "" };

function VolunteerDialog({ request, onClose, onDone }) {
  const [form, setForm] = useState(EMPTY);
  const [showErr, setShowErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [token, setToken] = useState("");
  const [resetKey, setResetKey] = useState(0);
  useEffect(() => { if (request) { setForm(EMPTY); setShowErr(false); setError(""); } }, [request]);
  const { payload, errors } = validateVolunteer(form, request?.id);
  const err = (k) => (showErr ? errors[k] : undefined);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (Object.keys(errors).length) { setShowErr(true); return; }
    setBusy(true); setError("");
    try { await registerVolunteer(payload, token); onDone(request); } catch (er) { setError(friendlyHelpError(er)); setResetKey((k) => k + 1); } finally { setBusy(false); }
  };

  return (
    <Dialog open={!!request} onClose={busy ? undefined : onClose} fullWidth maxWidth="sm" component="form" onSubmit={submit} noValidate>
      <DialogTitle>Đăng ký giúp: {request?.title}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {error && <Alert severity="error">{error}</Alert>}
          <Typography sx={{ fontSize: "var(--text-body)" }}>
            Cán bộ xã hoặc Mặt trận sẽ gọi lại để sắp xếp. Số điện thoại của bà con chỉ admin xem được.
          </Typography>
          <TextField label="Họ tên" value={form.name} onChange={set("name")} error={!!err("name")} helperText={err("name")} required
            slotProps={{ htmlInput: { autoComplete: "name", maxLength: 80 } }} />
          <TextField label="Số điện thoại" value={form.phone} onChange={set("phone")} error={!!err("phone")} helperText={err("phone")} required
            slotProps={{ htmlInput: { inputMode: "tel", autoComplete: "tel", maxLength: 15 } }} />
          <TextField select label="Bà con giúp bằng" value={form.support_type} onChange={set("support_type")} error={!!err("support_type")} helperText={err("support_type")} required>
            {SUPPORT_TYPES.map((t) => <MenuItem key={t.key} value={t.key}>{t.label}</MenuItem>)}
          </TextField>
          <TextField label="Giúp được gì" value={form.description} onChange={set("description")} multiline minRows={3}
            error={!!err("description")} helperText={err("description") || "Ví dụ: phụ lợp mái sáng chủ nhật; 2 bao gạo."} required slotProps={{ htmlInput: { maxLength: 500 } }} />
          <Alert severity="info">Hiện trang chưa nhận đóng góp bằng tiền. Muốn hỗ trợ tiền, bà con liên hệ trực tiếp UBND xã hoặc Mặt trận xã.</Alert>
          <Turnstile onToken={setToken} resetKey={resetKey} />
        </Stack>
      </DialogContent>
      <DialogActions>
        <AppButton onClick={onClose} disabled={busy}>Hủy</AppButton>
        <AppButton type="submit" variant="contained" disabled={busy}>{busy ? "Đang gửi…" : "Gửi đăng ký"}</AppButton>
      </DialogActions>
    </Dialog>
  );
}

export default function CanGiup() {
  const [state, setState] = useState({ loading: true, error: false, items: [] });
  const [formReady, setFormReady] = useState(false);
  const [reload, setReload] = useState(0);
  const [urgency, setUrgency] = useState("");
  const [helping, setHelping] = useState(null);
  const [thanks, setThanks] = useState("");

  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: false }));
    loadPublicHelp()
      .then((items) => alive && setState({ loading: false, error: false, items }))
      .catch(() => alive && setState({ loading: false, error: true, items: [] }));
    volunteerFormReady().then((ok) => alive && setFormReady(ok)).catch(() => {});
    return () => { alive = false; };
  }, [reload]);
  const shown = useMemo(() => sortHelp(state.items, { urgency }), [state.items, urgency]);

  return (
    <div className="list-page">
      <Container maxWidth={false} sx={{ maxWidth: 1100, px: { xs: 2, sm: 3 }, py: { xs: 2, md: 4 } }}>
        <SectionHeader level="h1" layout="stacked" title="Cần giúp đỡ"
          subtitle="Hoàn cảnh khó khăn ở Phú Tân đã được xác minh. Bà con đăng ký giúp công sức, thời gian hoặc hàng hóa." sx={{ mb: 2 }} />
        {thanks && <Alert severity="success" onClose={() => setThanks("")} sx={{ mb: 2 }}>{thanks}</Alert>}
        {state.items.length > 0 && (
          <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1, mb: 2 }} role="group" aria-label="Lọc theo mức khẩn cấp">
            <Chip label="Tất cả" color={!urgency ? "primary" : "default"} onClick={() => setUrgency("")} aria-pressed={!urgency} />
            {Object.entries(URGENCY).map(([k, u]) => (
              <Chip key={k} label={u.label} color={urgency === k ? "primary" : "default"} onClick={() => setUrgency(urgency === k ? "" : k)} aria-pressed={urgency === k} />
            ))}
          </Stack>
        )}
        {state.loading && <LoadingSkeleton rows={3} height={120} label="Đang tải hoàn cảnh cần giúp" />}
        {state.error && <ErrorState message="Không tải được danh sách." onRetry={() => setReload((n) => n + 1)} />}
        {!state.loading && !state.error && shown.length === 0 && (
          <EmptyState icon="🤝" title={state.items.length ? "Không có hoàn cảnh ở mức này" : "Chưa có hoàn cảnh nào được xác minh"}
            description="Hồ sơ chỉ đăng khi cán bộ xã hoặc Mặt trận đã xác minh. Biết hoàn cảnh cần giúp, bà con báo UBND xã."
            action={<AppButton component={RouterLink} to="/danh-ba?q=ubnd" variant="outlined">Số điện thoại UBND xã</AppButton>} />
        )}
        {!state.loading && !state.error && shown.length > 0 && (
          <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gap: 1.5, gridTemplateColumns: { md: "1fr 1fr" } }}>
            {shown.map((r) => (
              <li key={r.id}>
                <ContentCard title={r.title}>
                  <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.75, mb: 1 }}>
                    <Chip size="small" color={URGENCY[r.urgency].color} label={URGENCY[r.urgency].label} />
                    <Chip size="small" variant="outlined" label={STATUS[r.status]} />
                    {r.area && <Chip size="small" variant="outlined" label={`📍 ${r.area}`} />}
                  </Stack>
                  {r.images.length > 0 && (
                    <Box sx={{ display: "flex", gap: 1, overflowX: "auto", mb: 1 }}>
                      {r.images.map((src) => <Box key={src} component="img" src={src} alt="" loading="lazy" sx={{ height: 120, borderRadius: 1, flex: "0 0 auto" }} />)}
                    </Box>
                  )}
                  <Typography sx={{ fontSize: "var(--text-body)", whiteSpace: "pre-line" }}>{r.summary}</Typography>
                  <Typography sx={{ mt: 1, color: "var(--color-text-subtle)", fontSize: "var(--text-caption)" }}>
                    {r.volunteers > 0 ? `${r.volunteers} người đã đăng ký giúp` : "Chưa có ai đăng ký giúp"} · đăng {plainDate(r.created_at)}
                  </Typography>
                  {r.status !== "completed" && (formReady
                    ? <AppButton variant="contained" sx={{ mt: 1.5 }} onClick={() => setHelping(r)}>Đăng ký giúp</AppButton>
                    : <Typography sx={{ mt: 1.5, fontSize: "var(--text-body)" }}>Muốn giúp, bà con liên hệ UBND xã hoặc Mặt trận xã.</Typography>)}
                </ContentCard>
              </li>
            ))}
          </Box>
        )}
      </Container>
      <VolunteerDialog request={helping} onClose={() => setHelping(null)}
        onDone={(r) => { setHelping(null); setThanks(`Cảm ơn bà con! Đã ghi nhận đăng ký giúp "${r.title}". Cán bộ sẽ gọi lại sớm.`); }} />
    </div>
  );
}
