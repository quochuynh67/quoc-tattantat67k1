// src/pages/DuLich.jsx – Du lịch & ẩm thực (/du-lich, bản tiếng Anh /en/travel)
import React, { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import { Box, Container, Typography, Tabs, Tab, Chip, Stack, TextField, InputAdornment, Alert, Button } from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import { T, KINDS, KIND_KEYS, basePathFor, filterPlaces, hasCoords } from "../features/duLich/places.js";
import { listPlaces, friendlyError } from "../features/duLich/placesApi";
import PlacesMap from "../features/duLich/components/PlacesMap";
import PlaceCard from "../features/duLich/components/PlaceCard";
import ItineraryView from "../features/duLich/components/ItineraryView";
import BusinessForm from "../features/duLich/components/BusinessForm";
import { CardSkeletonGrid } from "../components/CardSkeleton";

export default function DuLich({ lang = "vi" }) {
  const t = T[lang];
  const basePath = basePathFor(lang);
  const [params, setParams] = useSearchParams();
  const tabs = ["dia-diem", "lo-trinh", "dang-ky"];
  const tab = tabs.includes(params.get("tab")) ? params.get("tab") : "dia-diem";
  const kind = KINDS[params.get("loai")] ? params.get("loai") : "all";
  const update = (patch) => {
    const next = Object.fromEntries([...params.entries()]);
    Object.entries(patch).forEach(([k, v]) => { if (v == null) delete next[k]; else next[k] = v; });
    setParams(next, { replace: true });
  };

  const [places, setPlaces] = useState(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");

  useEffect(() => {
    let cancelled = false;
    listPlaces()
      .then((p) => { if (!cancelled) setPlaces(p); })
      .catch((err) => { if (!cancelled) { setPlaces([]); setError(friendlyError(err)); } });
    return () => { cancelled = true; };
  }, []);

  const shown = useMemo(() => filterPlaces(places || [], { kind, q }), [places, kind, q]);
  const counts = useMemo(() => Object.fromEntries(KIND_KEYS.map((k) => [k, (places || []).filter((p) => p.kind === k).length])), [places]);
  const unmapped = shown.filter((p) => !hasCoords(p)).length;

  return (
    <>
      <Helmet>
        <html lang={lang} />
        <title>{t.title} – Tất tần tật Phú Tân</title>
        <meta name="description" content={t.intro} />
        <link rel="alternate" hrefLang="vi" href={`${window.location.origin}/du-lich`} />
        <link rel="alternate" hrefLang="en" href={`${window.location.origin}/en/travel`} />
      </Helmet>

      <Box sx={{ background: "linear-gradient(135deg, #0f766e 0%, #b45309 100%)", py: { xs: 3, md: 4 }, color: "#fff" }}>
        <Container maxWidth="lg">
          <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "flex-start", gap: 2 }}>
            <Box>
              <Typography variant="h4" component="h1" sx={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: { xs: 26, md: 34 } }}>
                🛶 {t.title}
              </Typography>
              <Typography sx={{ opacity: 0.92, fontSize: { xs: 14, md: 16 }, maxWidth: 720 }}>{t.intro}</Typography>
            </Box>
            <Button component={RouterLink} to={lang === "en" ? "/du-lich" : "/en/travel"} size="small" sx={{ color: "#fff", flexShrink: 0, border: "1px solid rgba(255,255,255,.6)" }}>
              {lang === "en" ? "🇻🇳 Tiếng Việt" : "🇬🇧 English"}
            </Button>
          </Stack>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ py: 2 }}>
        <Tabs value={tab} onChange={(_, v) => update({ tab: v === "dia-diem" ? null : v })} variant="scrollable" scrollButtons="auto" allowScrollButtonsMobile
          sx={{ mb: 2.5, borderBottom: "1px solid var(--color-border)" }}>
          <Tab value="dia-diem" label={t.tabPlaces} sx={{ textTransform: "none", fontWeight: 600 }} />
          <Tab value="lo-trinh" label={t.tabRoute} sx={{ textTransform: "none", fontWeight: 600 }} />
          <Tab value="dang-ky" label={t.tabRegister} sx={{ textTransform: "none", fontWeight: 600 }} />
        </Tabs>

        {error && <Alert severity="error" sx={{ mb: 2 }}>{t.loadError} ({error})</Alert>}

        {tab === "dia-diem" && (
          <>
            <Stack direction="row" spacing={1} sx={{ mb: 1.5, overflowX: "auto", pb: 0.5 }}>
              <Chip label={`${t.all} (${places?.length ?? 0})`} color={kind === "all" ? "primary" : "default"} onClick={() => update({ loai: null })} sx={{ flexShrink: 0 }} />
              {KIND_KEYS.filter((k) => counts[k] > 0).map((k) => (
                <Chip key={k} label={`${KINDS[k].emoji} ${KINDS[k][lang]} (${counts[k]})`} color={kind === k ? "primary" : "default"}
                  onClick={() => update({ loai: k })} sx={{ flexShrink: 0 }} />
              ))}
            </Stack>
            <TextField value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.search} size="small" fullWidth sx={{ mb: 2, maxWidth: 420 }}
              slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }, htmlInput: { "aria-label": t.search } }} />

            {places === null ? <CardSkeletonGrid count={6} /> : (
              <>
                <PlacesMap places={shown} lang={lang} basePath={basePath} />
                {unmapped > 0 && (
                  <Typography variant="caption" sx={{ display: "block", mt: 0.5, color: "var(--color-text-subtle)" }}>
                    {unmapped} {lang === "en" ? "place(s) not on the map yet" : "địa điểm chưa có vị trí trên bản đồ"}
                  </Typography>
                )}
                {shown.length === 0 ? (
                  <Typography sx={{ py: 4, textAlign: "center", color: "var(--color-text-subtle)" }}>{t.empty}</Typography>
                ) : (
                  <Box sx={{ display: "grid", gap: 2, mt: 2, gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", md: "repeat(3, 1fr)" } }}>
                    {shown.map((p) => <PlaceCard key={p.id} place={p} lang={lang} basePath={basePath} />)}
                  </Box>
                )}
              </>
            )}
          </>
        )}

        {tab === "lo-trinh" && (
          <ItineraryView places={places || []} lang={lang} basePath={basePath} onPickKind={(k) => update({ tab: null, loai: k })} />
        )}

        {tab === "dang-ky" && <BusinessForm lang={lang} />}
      </Container>
    </>
  );
}
