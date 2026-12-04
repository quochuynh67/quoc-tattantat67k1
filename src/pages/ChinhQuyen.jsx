// /chinh-quyen và /chinh-quyen/:slug – Tin tức chính quyền (#15), tách khỏi tin tức chung.
// Chỉ hiện bài đã được cán bộ UBND xác nhận (RLS + isPublicPost); luôn ghi nguồn.
import React, { useEffect, useMemo, useState } from "react";
import { Link as RouterLink, useParams, useSearchParams } from "react-router-dom";
import { Box, Chip, Container, Stack, Tab, Tabs, Typography } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { AppButton, ContentCard, EmptyState, ErrorState, LoadingSkeleton, SectionHeader } from "../components/ui";
import { SeoTags } from "../components/seo/RouteSeo";
import { KINDS, KIND_BY_KEY, filterGovPosts, isPublicPost, shareDescription } from "../features/chinhQuyen/govPostLogic.js";
import { plainDate } from "../features/thuTuc/procedureLogic.js";
import { loadPublicGovPosts, getGovPost, isNotReady } from "../features/chinhQuyen/govPostApi";

function PostList() {
  const [params, setParams] = useSearchParams();
  const kind = KIND_BY_KEY[params.get("loai")] ? params.get("loai") : "";
  const [state, setState] = useState({ loading: true, error: false, items: [] });
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: false }));
    loadPublicGovPosts()
      .then((items) => alive && setState({ loading: false, error: false, items: items.filter((p) => isPublicPost(p)) }))
      .catch(() => alive && setState({ loading: false, error: true, items: [] }));
    return () => { alive = false; };
  }, [reload]);
  const shown = useMemo(() => filterGovPosts(state.items, { kind }), [state.items, kind]);

  return (
    <>
      <SectionHeader level="h1" layout="stacked" title="Tin tức chính quyền"
        subtitle="Thông báo, tin hoạt động, văn bản và bản tin tuần của UBND xã. Mỗi bài ghi rõ nguồn và cán bộ xác nhận." sx={{ mb: 2 }} />
      <Tabs value={kind} onChange={(_, v) => setParams(v ? { loai: v } : {}, { replace: true })} variant="scrollable" allowScrollButtonsMobile aria-label="Loại bài">
        <Tab value="" label="Tất cả" />
        {KINDS.map((k) => <Tab key={k.key} value={k.key} label={`${k.icon} ${k.label}`} />)}
      </Tabs>
      <Box sx={{ mt: 2 }}>
        {state.loading && <LoadingSkeleton rows={4} height={72} label="Đang tải tin chính quyền" />}
        {state.error && <ErrorState message="Không tải được tin chính quyền." onRetry={() => setReload((n) => n + 1)} />}
        {!state.loading && !state.error && shown.length === 0 && (
          <EmptyState icon="🏛️" title={state.items.length ? "Chưa có bài thuộc loại này" : "Chưa có tin chính quyền được xác nhận"}
            description="Bài chỉ đăng khi cán bộ UBND xã đã xác nhận nội dung. Thông báo nhanh (cắt điện, họp dân…) xem ở Phú Tân hôm nay."
            action={<AppButton component={RouterLink} to="/phu-tan-hom-nay" variant="outlined">Xem Phú Tân hôm nay</AppButton>} />
        )}
        {!state.loading && !state.error && shown.length > 0 && (
          <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gap: 1.5, gridTemplateColumns: { md: "1fr 1fr" } }}>
            {shown.map((p) => (
              <li key={p.id}>
                <ContentCard icon={KIND_BY_KEY[p.kind].icon}
                  title={<RouterLink to={`/chinh-quyen/${p.slug}`} style={{ color: "inherit" }}>{p.title}</RouterLink>}>
                  <Typography sx={{ color: "var(--color-text-subtle)", fontSize: "var(--text-caption)" }}>
                    {KIND_BY_KEY[p.kind].label} · {plainDate(p.published_at)}{p.doc_number ? ` · Số ${p.doc_number}` : ""}
                  </Typography>
                  {shareDescription(p) && <Typography sx={{ mt: 0.5, fontSize: "var(--text-body)" }}>{shareDescription(p)}</Typography>}
                </ContentCard>
              </li>
            ))}
          </Box>
        )}
      </Box>
    </>
  );
}

function PostDetail({ slug }) {
  const [state, setState] = useState({ loading: true, error: false, item: null });
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let alive = true;
    setState({ loading: true, error: false, item: null });
    getGovPost(slug)
      .then((item) => alive && setState({ loading: false, error: false, item: isPublicPost(item) ? item : null }))
      .catch((err) => alive && setState({ loading: false, error: !isNotReady(err), item: null }));
    return () => { alive = false; };
  }, [slug, reload]);

  const back = <AppButton component={RouterLink} to="/chinh-quyen" startIcon={<ArrowBackIcon />} sx={{ ml: -1, mb: 1 }}>Tin chính quyền</AppButton>;
  if (state.loading) return <>{back}<LoadingSkeleton rows={6} height={40} label="Đang tải bài" /></>;
  if (state.error) return <>{back}<ErrorState message="Không tải được bài." onRetry={() => setReload((n) => n + 1)} /></>;
  const p = state.item;
  if (!p) return (
    <>
      <SeoTags title="Không tìm thấy bài – Tin chính quyền Phú Tân" path={`/chinh-quyen/${slug}`} robots="noindex, follow" />
      {back}
      <Typography component="h1" sx={{ fontWeight: 800, fontSize: "var(--text-lead)", mb: 1 }}>Không tìm thấy bài này</Typography>
      <EmptyState icon="🔎" description="Bài có thể chưa được xác nhận hoặc đã gỡ." />
    </>
  );

  return (
    <article>
      <SeoTags title={`${p.title} – Tin chính quyền Phú Tân`} description={shareDescription(p) || p.title} path={`/chinh-quyen/${p.slug}`}
        type="article" {...(p.cover_url ? { image: p.cover_url } : {})} />
      {back}
      <Chip size="small" label={`${KIND_BY_KEY[p.kind].icon} ${KIND_BY_KEY[p.kind].label}`} sx={{ mb: 1 }} />
      <Typography component="h1" sx={{ fontWeight: 800, fontSize: { xs: 26, md: 32 }, lineHeight: 1.25, fontFamily: "var(--font-display)" }}>{p.title}</Typography>
      <Typography sx={{ mt: 1, color: "var(--color-text-subtle)", fontSize: "var(--text-caption)" }}>
        {p.issuer} · {plainDate(p.published_at)}{p.doc_number ? ` · Số ${p.doc_number}` : ""}
      </Typography>
      {p.cover_url && <Box component="img" src={p.cover_url} alt="" sx={{ mt: 2, width: "100%", borderRadius: 2, maxHeight: 420, objectFit: "cover" }} />}
      {p.summary && <Typography sx={{ mt: 2, fontSize: "var(--text-lead)", fontWeight: 600 }}>{p.summary}</Typography>}
      {p.body && <Typography sx={{ mt: 2, fontSize: "var(--text-body)", whiteSpace: "pre-line", lineHeight: 1.7 }}>{p.body}</Typography>}
      {p.attachment_url && (
        <AppButton variant="contained" href={p.attachment_url} target="_blank" rel="noopener noreferrer" sx={{ mt: 2 }}>📄 Xem / tải văn bản (PDF)</AppButton>
      )}
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 3 }}>
        <AppButton variant="outlined" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(`https://tattantat67k1.web.app/chinh-quyen/${p.slug}`)}`} target="_blank" rel="noopener noreferrer">Chia sẻ Facebook</AppButton>
        <AppButton variant="outlined" href={`https://zalo.me/share?u=${encodeURIComponent(`https://tattantat67k1.web.app/chinh-quyen/${p.slug}`)}`} target="_blank" rel="noopener noreferrer">Chia sẻ Zalo</AppButton>
      </Stack>
      <Typography sx={{ mt: 3, color: "var(--color-text-subtle)", fontSize: "var(--text-caption)" }}>
        Nguồn: {p.source_url ? <a href={p.source_url} target="_blank" rel="noopener noreferrer">{p.issuer}</a> : p.issuer} · Cán bộ xác nhận: {p.confirmed_by} ({plainDate(p.confirmed_at)})
      </Typography>
    </article>
  );
}

export default function ChinhQuyen() {
  const { slug } = useParams();
  return (
    <div className="list-page">
      <Container maxWidth={false} sx={{ maxWidth: slug ? 800 : 1100, px: { xs: 2, sm: 3 }, py: { xs: 2, md: 4 } }}>
        {slug ? <PostDetail slug={slug} /> : <PostList />}
      </Container>
    </div>
  );
}
