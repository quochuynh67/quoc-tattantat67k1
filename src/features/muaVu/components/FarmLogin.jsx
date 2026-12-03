// Đăng nhập cho bà con: SĐT + mã OTP (SMS) hoặc Google. Zalo chưa có nhà cung cấp OAuth trên Supabase.
import React, { useState } from "react";
import { Box, Paper, Typography, TextField, Button, Alert, Divider, Stack, Tooltip } from "@mui/material";
import PhoneIphoneIcon from "@mui/icons-material/PhoneIphone";
import GoogleIcon from "@mui/icons-material/Google";
import { supabase, isSupabaseConfigured } from "../../../lib/supabaseClient";
import { toE164, friendlyError } from "../farmApi";

export default function FarmLogin() {
  const [phone, setPhone] = useState("");
  const [sentTo, setSentTo] = useState(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async (fn) => {
    setError("");
    setBusy(true);
    try { await fn(); } catch (err) { setError(friendlyError(err)); } finally { setBusy(false); }
  };

  const sendCode = (e) => {
    e?.preventDefault();
    const e164 = toE164(phone);
    if (!e164) { setError("Số điện thoại chưa đúng (ví dụ 0912 345 678)."); return; }
    run(async () => {
      const { error: err } = await supabase.auth.signInWithOtp({ phone: e164 });
      if (err) throw err;
      setSentTo(e164);
      setCode("");
    });
  };

  const verify = (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code.trim())) { setError("Mã OTP gồm 6 chữ số."); return; }
    run(async () => {
      const { error: err } = await supabase.auth.verifyOtp({ phone: sentTo, token: code.trim(), type: "sms" });
      if (err) throw err;
    });
  };

  const google = () => run(async () => {
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/mua-vu` },
    });
    if (err) throw err;
  });

  return (
    <Paper variant="outlined" sx={{ p: { xs: 2.5, sm: 4 }, maxWidth: 440, mx: "auto", borderRadius: 3, bgcolor: "var(--color-surface)" }}>
      <Typography variant="h6" sx={{ fontWeight: 700, mb: 0.5 }}>Đăng nhập để dùng Sổ mùa vụ</Typography>
      <Typography variant="body2" sx={{ color: "var(--color-text-subtle)", mb: 2.5 }}>
        Sổ được lưu theo tài khoản: đổi điện thoại vẫn còn nguyên số liệu. Chỉ mình bà con xem được.
      </Typography>

      {!isSupabaseConfigured && <Alert severity="warning" sx={{ mb: 2 }}>Máy chủ chưa được cấu hình.</Alert>}
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {!sentTo ? (
        <Box component="form" onSubmit={sendCode}>
          <TextField
            label="Số điện thoại" value={phone} onChange={(e) => setPhone(e.target.value)} fullWidth
            inputMode="tel" autoComplete="tel" placeholder="0912 345 678" sx={{ mb: 1.5 }}
            slotProps={{ htmlInput: { maxLength: 15 } }}
          />
          <Button type="submit" variant="contained" fullWidth size="large" startIcon={<PhoneIphoneIcon />} disabled={busy}>
            Gửi mã OTP qua SMS
          </Button>
        </Box>
      ) : (
        <Box component="form" onSubmit={verify}>
          <Typography variant="body2" sx={{ mb: 1.5 }}>Đã gửi mã tới <b>{sentTo.replace("+84", "0")}</b>.</Typography>
          <TextField
            label="Mã OTP (6 số)" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} fullWidth autoFocus
            inputMode="numeric" autoComplete="one-time-code" sx={{ mb: 1.5 }} slotProps={{ htmlInput: { maxLength: 6 } }}
          />
          <Button type="submit" variant="contained" fullWidth size="large" disabled={busy}>Xác nhận</Button>
          <Stack direction="row" sx={{ justifyContent: "space-between", mt: 1 }}>
            <Button size="small" onClick={() => { setSentTo(null); setError(""); }} disabled={busy}>Đổi số</Button>
            <Button size="small" onClick={sendCode} disabled={busy}>Gửi lại mã</Button>
          </Stack>
        </Box>
      )}

      <Divider sx={{ my: 2.5, color: "var(--color-text-subtle)", fontSize: 13 }}>hoặc</Divider>
      <Stack spacing={1.2}>
        <Button variant="outlined" fullWidth size="large" startIcon={<GoogleIcon />} onClick={google} disabled={busy}>
          Đăng nhập bằng Google
        </Button>
        <Tooltip title="Đang chờ đăng ký ứng dụng Zalo">
          <span><Button variant="outlined" fullWidth size="large" disabled>Đăng nhập bằng Zalo (sắp có)</Button></span>
        </Tooltip>
      </Stack>
    </Paper>
  );
}
