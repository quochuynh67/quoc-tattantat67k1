// src/pages/MuaVu.jsx – Sổ mùa vụ & cố vấn nông nghiệp (/mua-vu)
import React, { useCallback, useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useSearchParams } from "react-router-dom";
import { Box, Container, Typography, Tabs, Tab, Button, CircularProgress, Alert, Stack } from "@mui/material";
import LogoutIcon from "@mui/icons-material/Logout";
import { useAdminAuth } from "../contexts/AdminAuthContext";
import { listSeasons, listEntries, listLiveAlerts, friendlyError } from "../features/muaVu/farmApi";
import { todayIso } from "../features/muaVu/cropCalendar.js";
import FarmLogin from "../features/muaVu/components/FarmLogin";
import SeasonBook from "../features/muaVu/components/SeasonBook";
import CalendarTab from "../features/muaVu/components/CalendarTab";
import AlertsTab, { AlertCard } from "../features/muaVu/components/AlertsTab";
import AskTab from "../features/muaVu/components/AskTab";
import StatsTab from "../features/muaVu/components/StatsTab";

const TABS = [
  { key: "so", label: "📒 Sổ mùa vụ" },
  { key: "lich", label: "📅 Lịch & nhắc việc" },
  { key: "canh-bao", label: "⚠️ Cảnh báo" },
  { key: "hoi-ai", label: "💬 Hỏi AI" },
  { key: "so-lieu", label: "📈 Số liệu" },
];

export default function MuaVu() {
  const { user, role, loading: authLoading, logout } = useAdminAuth();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.key === params.get("tab")) ? params.get("tab") : "so";
  const setTab = (key) => setParams(key === "so" ? {} : { tab: key }, { replace: true });

  const [seasons, setSeasons] = useState([]);
  const [entries, setEntries] = useState([]);
  const [bookState, setBookState] = useState({ loading: false, error: "" });
  const [alerts, setAlerts] = useState([]);
  const [alertsError, setAlertsError] = useState("");

  const userId = user?.id ?? null;
  useEffect(() => {
    if (!userId) { setSeasons([]); setEntries([]); return; }
    let cancelled = false;
    setBookState({ loading: true, error: "" });
    Promise.all([listSeasons(), listEntries()])
      .then(([s, e]) => { if (!cancelled) { setSeasons(s); setEntries(e); setBookState({ loading: false, error: "" }); } })
      .catch((err) => { if (!cancelled) setBookState({ loading: false, error: friendlyError(err) }); });
    return () => { cancelled = true; };
  }, [userId]);

  const reloadAlerts = useCallback(() => {
    const today = todayIso();
    listLiveAlerts()
      // Admin/khuyến nông đọc được cả bản hết hạn qua RLS: lọc lại theo ngày
      .then((list) => { setAlerts(list.filter((a) => a.valid_from <= today && (!a.valid_to || a.valid_to >= today))); setAlertsError(""); })
      .catch((err) => setAlertsError(friendlyError(err)));
  }, []);
  useEffect(() => { reloadAlerts(); }, [reloadAlerts]);

  const canManageAlerts = role === "admin" || role === "extension";
  const urgent = alerts.filter((a) => a.severity === "danger");
  const needsLogin = tab === "so";

  return (
    <>
      <Helmet>
        <title>Sổ mùa vụ & cố vấn nông nghiệp – Tất tần tật Phú Tân</title>
        <meta name="description" content="Sổ mùa vụ ghi chi phí, thu nhập, nhật ký; lịch thời vụ lúa, xoài, cá tra, bưởi; cảnh báo sâu bệnh và hỏi đáp AI nông nghiệp cho bà con Phú Tân." />
      </Helmet>

      <Box sx={{ background: "linear-gradient(135deg, #2E7D32 0%, #00695C 100%)", py: { xs: 3, md: 4 }, color: "#fff" }}>
        <Container maxWidth="md">
          <Stack sx={{ justifyContent: "space-between", alignItems: "flex-start" }} direction="row" spacing={2}>
            <Box>
              <Typography variant="h4" sx={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: { xs: 26, md: 34 } }}>
                🌾 Sổ mùa vụ
              </Typography>
              <Typography sx={{ opacity: 0.9, fontSize: { xs: 14, md: 16 } }}>
                Ghi chép chi thu, lịch canh tác, cảnh báo sâu bệnh và hỏi Chú Út Khuyến Nông.
              </Typography>
            </Box>
            {user && (
              <Button onClick={logout} startIcon={<LogoutIcon />} sx={{ color: "#fff", flexShrink: 0 }} size="small">Thoát</Button>
            )}
          </Stack>
        </Container>
      </Box>

      <Container maxWidth="md" sx={{ py: 2 }}>
        {urgent.length > 0 && tab !== "canh-bao" && (
          <Box sx={{ mb: 2 }} onClick={() => setTab("canh-bao")} role="button" style={{ cursor: "pointer" }}>
            <AlertCard alert={urgent[0]} />
          </Box>
        )}

        <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto" allowScrollButtonsMobile
          sx={{ mb: 2.5, borderBottom: "1px solid var(--color-border)" }}>
          {TABS.map((t) => (
            <Tab key={t.key} value={t.key} sx={{ textTransform: "none", fontWeight: 600 }}
              label={t.key === "canh-bao" && alerts.length ? `${t.label} (${alerts.length})` : t.label} />
          ))}
        </Tabs>

        {authLoading ? (
          <Box sx={{ textAlign: "center", py: 6 }}><CircularProgress /></Box>
        ) : (
          <>
            {needsLogin && !user && <FarmLogin />}
            {user && bookState.error && (tab === "so" || tab === "lich") && <Alert severity="error" sx={{ mb: 2 }}>{bookState.error}</Alert>}
            {user && bookState.loading && (tab === "so" || tab === "lich" || tab === "so-lieu") ? (
              <Box sx={{ textAlign: "center", py: 6 }}><CircularProgress /></Box>
            ) : (
              <>
                {tab === "so" && user && !bookState.error && (
                  <SeasonBook seasons={seasons} entries={entries} setSeasons={setSeasons} setEntries={setEntries} />
                )}
                {tab === "lich" && (
                  <CalendarTab user={user} seasons={seasons} setSeasons={setSeasons} onGoToBook={() => setTab("so")} />
                )}
                {tab === "so-lieu" && <StatsTab user={user} seasons={seasons} entries={entries} />}
              </>
            )}
            {tab === "canh-bao" && (
              <AlertsTab alerts={alerts} alertsError={alertsError} seasons={seasons} canManage={canManageAlerts} reloadAlerts={reloadAlerts} />
            )}
            {tab === "hoi-ai" && <AskTab seasons={seasons} alerts={alerts} />}
          </>
        )}
      </Container>
    </>
  );
}
