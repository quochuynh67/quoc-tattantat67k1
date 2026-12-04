// Chợ quê (#16): xem tin đã duyệt (lọc loại/nhóm/ấp/giá), gian hàng đặc sản, gọi/Zalo.
// Đăng tin công khai chỉ hiện khi MARKET_SUBMIT_ENABLED (chờ #9).
import React, { useEffect, useMemo, useState } from "react";
import { Box, Chip, MenuItem, Stack, Tab, Tabs, TextField, Typography } from "@mui/material";
import { AppButton, ContentCard, EmptyState, ErrorState, LoadingSkeleton } from "../../components/ui";
import { KINDS, KIND_BY_KEY, CATEGORIES, CATEGORY_BY_KEY, filterListings, hamletsOf, sellerStalls, formatPrice, daysLeft, contactLinks } from "./marketLogic.js";
import { loadListings, MARKET_SUBMIT_ENABLED } from "./marketApi";

function ListingCard({ l }) {
  const c = contactLinks(l);
  return (
    <ContentCard title={l.title}>
      <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.75, mb: 1 }}>
        <Chip size="small" color="primary" label={KIND_BY_KEY[l.kind]?.label} />
        <Chip size="small" variant="outlined" label={CATEGORY_BY_KEY[l.category]?.label} />
        <Chip size="small" variant="outlined" label={`📍 ${l.hamlet}`} />
      </Stack>
      {l.photos?.length > 0 && (
        <Box sx={{ display: "flex", gap: 1, overflowX: "auto", mb: 1 }}>
          {l.photos.map((src) => <Box key={src} component="img" src={src} alt={l.title} loading="lazy" sx={{ height: 110, borderRadius: 1, flex: "0 0 auto" }} />)}
        </Box>
      )}
      {l.description && <Typography sx={{ fontSize: "var(--text-body)", whiteSpace: "pre-line" }}>{l.description}</Typography>}
      <Typography sx={{ mt: 1, fontWeight: 800, fontSize: "var(--text-lead)" }}>{formatPrice(l)}</Typography>
      <Typography sx={{ color: "var(--color-text-subtle)", fontSize: "var(--text-caption)" }}>{l.seller_name} · còn {daysLeft(l)} ngày</Typography>
      <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
        {c.tel && <AppButton variant="contained" href={c.tel}>Gọi</AppButton>}
        {c.zalo && <AppButton variant="outlined" href={c.zalo} target="_blank" rel="noopener noreferrer">Zalo</AppButton>}
      </Stack>
    </ContentCard>
  );
}

export default function MarketBoard() {
  const [state, setState] = useState({ loading: true, error: false, items: [] });
  const [reload, setReload] = useState(0);
  const [view, setView] = useState("tin");
  const [f, setF] = useState({ q: "", kind: "", category: "", hamlet: "", minPrice: "", maxPrice: "" });
  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: false }));
    loadListings().then((items) => alive && setState({ loading: false, error: false, items })).catch(() => alive && setState({ loading: false, error: true, items: [] }));
    return () => { alive = false; };
  }, [reload]);
  const shown = useMemo(() => filterListings(state.items, f), [state.items, f]);
  const stalls = useMemo(() => sellerStalls(state.items), [state.items]);
  const hamlets = useMemo(() => hamletsOf(state.items), [state.items]);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  return (
    <Box>
      <Typography sx={{ mb: 1.5, fontSize: "var(--text-body)" }}>
        Tin đã được kiểm duyệt, tự hết hạn sau 30 ngày. Bà con gọi trực tiếp, <b>không chuyển tiền trước khi thấy hàng</b>.
      </Typography>
      <Tabs value={view} onChange={(_, v) => setView(v)} aria-label="Chợ quê">
        <Tab value="tin" label="Tin mua bán" />
        <Tab value="dac-san" label="Gian hàng đặc sản" />
      </Tabs>
      {state.loading && <LoadingSkeleton rows={3} height={110} label="Đang tải tin chợ quê" sx={{ mt: 2 }} />}
      {state.error && <ErrorState sx={{ mt: 2 }} message="Không tải được tin chợ quê." onRetry={() => setReload((n) => n + 1)} />}
      {!state.loading && !state.error && view === "tin" && (
        <>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 2, flexWrap: "wrap" }} useFlexGap>
            <TextField size="small" label="Tìm" value={f.q} onChange={set("q")} sx={{ minWidth: 180, flex: 1 }} slotProps={{ htmlInput: { enterKeyHint: "search" } }} />
            <TextField size="small" select label="Loại tin" value={f.kind} onChange={set("kind")} sx={{ minWidth: 140 }}>
              <MenuItem value="">Tất cả</MenuItem>{KINDS.map((k) => <MenuItem key={k.key} value={k.key}>{k.label}</MenuItem>)}
            </TextField>
            <TextField size="small" select label="Nhóm hàng" value={f.category} onChange={set("category")} sx={{ minWidth: 160 }}>
              <MenuItem value="">Tất cả</MenuItem>{CATEGORIES.map((c) => <MenuItem key={c.key} value={c.key}>{c.label}</MenuItem>)}
            </TextField>
            <TextField size="small" select label="Ấp/khóm" value={f.hamlet} onChange={set("hamlet")} sx={{ minWidth: 150 }} disabled={!hamlets.length}>
              <MenuItem value="">Tất cả</MenuItem>{hamlets.map((h) => <MenuItem key={h} value={h}>{h}</MenuItem>)}
            </TextField>
            <TextField size="small" label="Giá từ (đ)" value={f.minPrice} onChange={set("minPrice")} sx={{ width: 120 }} slotProps={{ htmlInput: { inputMode: "numeric" } }} />
            <TextField size="small" label="Đến (đ)" value={f.maxPrice} onChange={set("maxPrice")} sx={{ width: 120 }} slotProps={{ htmlInput: { inputMode: "numeric" } }} />
          </Stack>
          {shown.length === 0
            ? <EmptyState sx={{ mt: 2 }} icon="🧺" title={state.items.length ? "Không có tin phù hợp" : "Chưa có tin nào được duyệt"}
                description={MARKET_SUBMIT_ENABLED ? "Thử bỏ bớt bộ lọc." : "Chợ quê đang chuẩn bị kiểm duyệt tin, sắp mở đăng tin cho bà con."} />
            : <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, mt: 2, display: "grid", gap: 1.5, gridTemplateColumns: { md: "1fr 1fr" } }}>
                {shown.map((l) => <li key={l.id}><ListingCard l={l} /></li>)}
              </Box>}
        </>
      )}
      {!state.loading && !state.error && view === "dac-san" && (
        stalls.length === 0
          ? <EmptyState sx={{ mt: 2 }} icon="🥭" title="Chưa có gian hàng đặc sản" description="Cá, mắm, xoài, hàng thủ công của bà con Phú Tân sẽ hiện ở đây khi có tin bán đặc sản được duyệt." />
          : <Stack spacing={2} sx={{ mt: 2 }}>
              {stalls.map((s) => (
                <Box key={s.key} component="section" aria-label={`Gian hàng ${s.name}`}>
                  <Typography component="h3" sx={{ fontWeight: 800, fontSize: "var(--text-lead)" }}>🏪 {s.name} <Typography component="span" sx={{ color: "var(--color-text-subtle)" }}>· {s.hamlet}</Typography></Typography>
                  <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, mt: 1, display: "grid", gap: 1.5, gridTemplateColumns: { md: "1fr 1fr" } }}>
                    {s.listings.map((l) => <li key={l.id}><ListingCard l={l} /></li>)}
                  </Box>
                </Box>
              ))}
            </Stack>
      )}
    </Box>
  );
}
