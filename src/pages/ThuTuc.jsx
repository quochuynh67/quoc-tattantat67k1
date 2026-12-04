// /thu-tuc và /thu-tuc/:slug – Hướng dẫn thủ tục hành chính (#13).
// Chỉ hiện thủ tục đã được cán bộ xác nhận (RLS + isPublic). Nộp hồ sơ: dẫn sang Cổng DVC, không làm lại nghiệp vụ.
import React, { useEffect, useMemo, useState } from "react";
import { Link as RouterLink, useParams, useSearchParams } from "react-router-dom";
import { Alert, Box, Chip, Container, InputAdornment, Stack, TextField, Typography } from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { AppButton, ContentCard, EmptyState, ErrorState, LoadingSkeleton, SectionHeader } from "../components/ui";
import { SeoTags } from "../components/seo/RouteSeo";
import AgentChat from "../components/AgentChat";
import { useSiteSettings } from "../contexts/SiteSettingsContext";
import { CATEGORIES, CATEGORY_BY_KEY, OFFICIAL_PORTALS, DISCLAIMER, filterProcedures, isPublic, plainDate } from "../features/thuTuc/procedureLogic.js";
import { loadPublicProcedures, getProcedure, isNotReady } from "../features/thuTuc/procedureApi";

const fieldSx = { "& .MuiInputBase-root": { minHeight: "var(--touch-target)", fontSize: "var(--text-body)", bgcolor: "var(--color-surface)" } };

function Disclaimer() {
  return <Alert severity="info" sx={{ fontSize: "var(--text-body)" }}>{DISCLAIMER}</Alert>;
}

function PortalLinks({ online }) {
  return (
    <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
      {online && <AppButton variant="contained" href={online} target="_blank" rel="noopener noreferrer">Nộp hồ sơ trực tuyến</AppButton>}
      {OFFICIAL_PORTALS.map((p) => (
        <AppButton key={p.url} variant="outlined" href={p.url} target="_blank" rel="noopener noreferrer">{p.name}</AppButton>
      ))}
    </Stack>
  );
}

function NotReady() {
  return (
    <EmptyState icon="🏛️" title="Nội dung đang được cán bộ xã rà soát"
      description="Hướng dẫn thủ tục chỉ đăng khi đã được cán bộ xác nhận. Trong lúc chờ, bà con tra cứu trên Cổng Dịch vụ công hoặc gọi UBND xã."
      action={<Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ justifyContent: "center" }}>
        <AppButton component={RouterLink} to="/danh-ba?q=ubnd" variant="outlined">Số điện thoại UBND xã</AppButton>
        <AppButton href={OFFICIAL_PORTALS[0].url} target="_blank" rel="noopener noreferrer" variant="contained">{OFFICIAL_PORTALS[0].name}</AppButton>
      </Stack>} />
  );
}

function ProcedureList() {
  const [params, setParams] = useSearchParams();
  const [state, setState] = useState({ loading: true, error: false, items: [] });
  const [reload, setReload] = useState(0);
  const q = params.get("q") || "";
  const category = params.get("nhom") || "";
  const setParam = (k, v) => setParams((p) => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); return n; }, { replace: true });

  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: false }));
    loadPublicProcedures()
      .then((items) => alive && setState({ loading: false, error: false, items: items.filter(isPublic) }))
      .catch(() => alive && setState({ loading: false, error: true, items: [] }));
    return () => { alive = false; };
  }, [reload]);

  const shown = useMemo(() => filterProcedures(state.items, { q, category }), [state.items, q, category]);
  const usedCats = CATEGORIES.filter((c) => state.items.some((p) => p.category === c.key));

  return (
    <>
      <SectionHeader level="h1" layout="stacked" title="Thủ tục hành chính"
        subtitle="Giấy tờ cần chuẩn bị, lệ phí, thời hạn, nơi nộp và biểu mẫu tải về. Nộp trực tuyến qua Cổng Dịch vụ công." sx={{ mb: 2 }} />
      <Disclaimer />
      {state.loading && <LoadingSkeleton rows={4} height={72} label="Đang tải thủ tục" sx={{ mt: 2 }} />}
      {state.error && <ErrorState sx={{ mt: 2 }} message="Không tải được danh sách thủ tục." onRetry={() => setReload((n) => n + 1)} />}
      {!state.loading && !state.error && state.items.length === 0 && <Box sx={{ mt: 2 }}><NotReady /></Box>}
      {!state.loading && !state.error && state.items.length > 0 && (
        <>
          <TextField fullWidth sx={{ ...fieldSx, mt: 2 }} value={q} onChange={(e) => setParam("q", e.target.value)}
            label="Tìm thủ tục" placeholder="khai sinh, kết hôn, sổ đỏ, BHYT…"
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> }, htmlInput: { enterKeyHint: "search" } }} />
          {usedCats.length > 1 && (
            <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1, mt: 1.5 }} role="group" aria-label="Lọc theo nhóm">
              <Chip label="Tất cả" color={!category ? "primary" : "default"} onClick={() => setParam("nhom", "")} aria-pressed={!category} />
              {usedCats.map((c) => (
                <Chip key={c.key} label={`${c.icon} ${c.label}`} color={category === c.key ? "primary" : "default"}
                  onClick={() => setParam("nhom", category === c.key ? "" : c.key)} aria-pressed={category === c.key} />
              ))}
            </Stack>
          )}
          <Typography aria-live="polite" sx={{ mt: 2, color: "var(--color-text-subtle)", fontSize: "var(--text-body)" }}>{shown.length} thủ tục</Typography>
          {shown.length === 0
            ? <EmptyState title="Không thấy thủ tục phù hợp" description="Thử từ khóa khác, hoặc hỏi bộ phận Một cửa UBND xã." sx={{ mt: 1 }} />
            : (
              <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, mt: 1, display: "grid", gap: 1.5, gridTemplateColumns: { md: "1fr 1fr" } }}>
                {shown.map((p) => (
                  <li key={p.id}>
                    <ContentCard title={<RouterLink to={`/thu-tuc/${p.slug}`} style={{ color: "inherit" }}>{p.title}</RouterLink>}
                      icon={CATEGORY_BY_KEY[p.category]?.icon}>
                      {p.summary && <Typography sx={{ fontSize: "var(--text-body)" }}>{p.summary}</Typography>}
                      <Typography sx={{ mt: 0.5, color: "var(--color-text-subtle)", fontSize: "var(--text-caption)" }}>
                        {[p.fee && `Lệ phí: ${p.fee}`, p.duration && `Thời hạn: ${p.duration}`].filter(Boolean).join(" · ")}
                      </Typography>
                    </ContentCard>
                  </li>
                ))}
              </Box>
            )}
        </>
      )}
      <Box sx={{ mt: 3 }}><PortalLinks /></Box>
    </>
  );
}

function Section({ title, children }) {
  return (
    <Box component="section" sx={{ mt: 3 }}>
      <Typography component="h2" sx={{ fontWeight: 800, fontSize: "var(--text-lead)", mb: 1 }}>{title}</Typography>
      {children}
    </Box>
  );
}

function ProcedureDetail({ slug }) {
  const [state, setState] = useState({ loading: true, error: false, item: null });
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let alive = true;
    setState({ loading: true, error: false, item: null });
    getProcedure(slug)
      .then((item) => alive && setState({ loading: false, error: false, item: isPublic(item) ? item : null }))
      .catch((err) => alive && setState({ loading: false, error: !isNotReady(err), item: null }));
    return () => { alive = false; };
  }, [slug, reload]);

  const back = <AppButton component={RouterLink} to="/thu-tuc" startIcon={<ArrowBackIcon />} sx={{ ml: -1, mb: 1 }}>Tất cả thủ tục</AppButton>;
  if (state.loading) return <>{back}<LoadingSkeleton rows={6} height={40} label="Đang tải thủ tục" /></>;
  if (state.error) return <>{back}<ErrorState message="Không tải được thủ tục." onRetry={() => setReload((n) => n + 1)} /></>;
  const p = state.item;
  if (!p) return (
    <>
      <SeoTags title="Không tìm thấy thủ tục – Phú Tân" path={`/thu-tuc/${slug}`} robots="noindex, follow" />
      {back}
      <Typography component="h1" sx={{ fontWeight: 800, fontSize: "var(--text-lead)", mb: 1 }}>Không tìm thấy thủ tục này</Typography>
      <EmptyState icon="🔎" description="Thủ tục có thể chưa được cán bộ xác nhận hoặc đã đổi tên. Bà con xem danh sách thủ tục hoặc Cổng Dịch vụ công." action={<PortalLinks />} />
    </>
  );

  return (
    <article>
      <SeoTags title={`${p.title} – Thủ tục hành chính Phú Tân`} description={p.summary || `Hồ sơ, lệ phí, thời hạn, nơi nộp thủ tục ${p.title}.`} path={`/thu-tuc/${p.slug}`} />
      {back}
      <Chip size="small" label={`${CATEGORY_BY_KEY[p.category]?.icon} ${CATEGORY_BY_KEY[p.category]?.label}`} sx={{ mb: 1 }} />
      <Typography component="h1" sx={{ fontWeight: 800, fontSize: { xs: 26, md: 32 }, lineHeight: 1.25, fontFamily: "var(--font-display)" }}>{p.title}</Typography>
      {p.summary && <Typography sx={{ mt: 1, fontSize: "var(--text-lead)" }}>{p.summary}</Typography>}
      <Box sx={{ mt: 2 }}><Disclaimer /></Box>

      <Box component="dl" sx={{ mt: 2, display: "grid", gridTemplateColumns: { xs: "1fr", sm: "160px 1fr" }, gap: { xs: 0.25, sm: 1 }, "& dt": { fontWeight: 800 }, "& dd": { m: 0, mb: { xs: 1.5, sm: 0 } }, fontSize: "var(--text-body)" }}>
        {[["Đối tượng", p.who], ["Lệ phí", p.fee], ["Thời hạn giải quyết", p.duration], ["Nơi nộp", p.place]].filter(([, v]) => v).map(([k, v]) => (
          <React.Fragment key={k}><dt>{k}</dt><dd>{v}</dd></React.Fragment>
        ))}
      </Box>

      {p.documents.length > 0 && (
        <Section title="Hồ sơ cần chuẩn bị">
          <Box component="ul" sx={{ pl: 3, m: 0, fontSize: "var(--text-body)", "& li": { mb: 0.75 } }}>{p.documents.map((d) => <li key={d}>{d}</li>)}</Box>
        </Section>
      )}
      {p.steps.length > 0 && (
        <Section title="Các bước thực hiện">
          <Box component="ol" sx={{ pl: 3, m: 0, fontSize: "var(--text-body)", "& li": { mb: 0.75 } }}>{p.steps.map((s) => <li key={s}>{s}</li>)}</Box>
        </Section>
      )}
      {p.forms.length > 0 && (
        <Section title="Biểu mẫu tải về">
          <Stack spacing={1}>
            {p.forms.map((f) => (
              <AppButton key={f.url} variant="outlined" href={f.url} target="_blank" rel="noopener noreferrer" download sx={{ justifyContent: "flex-start" }}>⬇️ {f.name}</AppButton>
            ))}
          </Stack>
        </Section>
      )}
      <Section title="Nộp hồ sơ">
        <PortalLinks online={p.online_url} />
      </Section>
      {(p.legal_basis || p.source_url) && (
        <Section title="Căn cứ và nguồn">
          {p.legal_basis && <Typography sx={{ fontSize: "var(--text-body)", whiteSpace: "pre-line" }}>{p.legal_basis}</Typography>}
          {p.source_url && <Typography sx={{ mt: 0.5, fontSize: "var(--text-caption)" }}>Nguồn: <a href={p.source_url} target="_blank" rel="noopener noreferrer">{new URL(p.source_url).hostname}</a></Typography>}
        </Section>
      )}
      <Typography sx={{ mt: 3, color: "var(--color-text-subtle)", fontSize: "var(--text-caption)" }}>
        Cán bộ xác nhận: {p.verified_by} · ngày {plainDate(p.verified_at)}{p.reviewed_at ? ` · rà soát gần nhất ${plainDate(p.reviewed_at)}` : ""}
      </Typography>
    </article>
  );
}

export default function ThuTuc() {
  const { slug } = useParams();
  const { canChatWithAi } = useSiteSettings();
  return (
    <div className="list-page">
      <Container maxWidth={false} sx={{ maxWidth: slug ? 800 : 1100, px: { xs: 2, sm: 3 }, py: { xs: 2, md: 4 } }}>
        {slug ? <ProcedureDetail slug={slug} /> : <ProcedureList />}
      </Container>
      {canChatWithAi && <AgentChat section="thuTuc" />}
    </div>
  );
}
