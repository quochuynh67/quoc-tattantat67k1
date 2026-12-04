// src/pages/Search.jsx – /tim-kiem?q=…: tìm toàn trang (tin, địa điểm, món ăn, danh bạ), kết quả nhóm theo loại (#40).
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import { Alert, Box, Container, InputAdornment, Link, Stack, TextField, Typography } from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import { AppButton, ContentCard, EmptyState, ErrorState, LoadingSkeleton, SectionHeader } from "../components/ui";
import { loadSearchIndex } from "../features/search/searchApi";
import { searchDocs, tokenize } from "../features/search/searchLogic";
import { responsiveImageProps } from "../utils/imageUrl";

const SUGGESTIONS = ["pho", "cho noi", "tram y te", "lua", "du lich"];

function ResultRow({ doc }) {
  const img = doc.image ? responsiveImageProps(doc.image, "88px", { width: 200, widths: [200] }) : null;
  return (
    <Box component="li" sx={{ position: "relative", display: "flex", gap: 1.5, alignItems: "flex-start", py: 1.25,
      borderTop: "1px solid var(--color-border)", "&:first-of-type": { borderTop: 0 },
      "&:focus-within": { outline: "3px solid var(--color-primary)", outlineOffset: 2, borderRadius: "var(--radius-sm)" } }}>
      {img?.src && (
        <Box component="img" {...img} alt="" loading="lazy" decoding="async"
          sx={{ width: 72, height: 72, flexShrink: 0, objectFit: "cover", borderRadius: "var(--radius-sm)", bgcolor: "var(--color-background-alt)" }} />
      )}
      <Box sx={{ minWidth: 0 }}>
        <Typography component="h3" sx={{ fontWeight: 800, fontSize: "var(--text-body)", lineHeight: 1.35, color: "var(--color-text)" }}>
          <Link component={RouterLink} to={doc.to} underline="hover"
            sx={{ color: "inherit", "&:focus-visible": { outline: "none" }, "&::after": { content: '""', position: "absolute", inset: 0 } }}>
            {doc.title}
          </Link>
        </Typography>
        {doc.snippet && (
          <Typography sx={{ fontSize: "var(--text-caption)", color: "var(--color-text-subtle)", lineHeight: 1.5, mt: 0.25,
            display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
            {doc.snippet}
          </Typography>
        )}
      </Box>
    </Box>
  );
}

export default function Search() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const [text, setText] = useState(q);
  const [index, setIndex] = useState(null); // { docs, failed }
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const inputRef = useRef(null);

  // URL đổi từ ngoài (ô tìm trên header, nút Quay lại) → đồng bộ ô nhập
  useEffect(() => { setText(q); }, [q]);

  useEffect(() => {
    let alive = true;
    setError(false);
    loadSearchIndex({ force: reloadKey > 0 })
      .then((res) => { if (!alive) return; setIndex(res); if (res.docs.length === 0 && res.failed.length) setError(true); })
      .catch(() => { if (alive) setError(true); });
    return () => { alive = false; };
  }, [reloadKey]);

  // Gõ tới đâu cập nhật URL tới đó (trễ 250ms), thay thế mục lịch sử để nút Quay lại không phải bấm nhiều lần
  useEffect(() => {
    const t = setTimeout(() => {
      if (text.trim() === q.trim()) return;
      setParams(text.trim() ? { q: text.trim() } : {}, { replace: true });
    }, 250);
    return () => clearTimeout(t);
  }, [text, q, setParams]);

  const groups = useMemo(() => (index ? searchDocs(index.docs, q) : []), [index, q]);
  const total = groups.reduce((n, g) => n + g.total, 0);
  const hasQuery = tokenize(q).length > 0;

  return (
    <div className="list-page">
      <Helmet>
        <title>{hasQuery ? `Tìm “${q}” | Phú Tân` : "Tìm kiếm | Phú Tân"}</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <Container maxWidth={false} sx={{ maxWidth: 860, px: { xs: 2, sm: 3 } }}>
        <SectionHeader level="h1" title="Tìm kiếm" subtitle="Tin tức, địa điểm, món ăn, danh bạ xã. Gõ không dấu cũng được." layout="stacked" />
        <Box component="form" role="search" onSubmit={(e) => { e.preventDefault(); setParams(text.trim() ? { q: text.trim() } : {}); inputRef.current?.blur(); }} sx={{ mb: 2.5 }}>
          <TextField fullWidth type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Ví dụ: pho, cho noi, tram y te…"
            inputRef={inputRef} autoFocus={!q}
            slotProps={{
              htmlInput: { "aria-label": "Từ khóa tìm kiếm", enterKeyHint: "search", maxLength: 100 },
              input: { startAdornment: <InputAdornment position="start"><SearchIcon aria-hidden /></InputAdornment> },
            }}
            sx={{ "& .MuiInputBase-root": { minHeight: 52, fontSize: "var(--text-lead)", bgcolor: "var(--color-surface)", borderRadius: "var(--radius-sm)" } }} />
        </Box>

        {error ? (
          <ErrorState message="Không tải được dữ liệu tìm kiếm. Bạn kiểm tra mạng rồi bấm Thử lại." onRetry={() => setReloadKey((k) => k + 1)} />
        ) : !index ? (
          <LoadingSkeleton rows={4} height={72} label="Đang tải dữ liệu tìm kiếm" />
        ) : !hasQuery ? (
          <EmptyState compact={false} icon="🔎" title="Bạn muốn tìm gì?"
            description="Gõ tên món ăn, địa điểm, tin tức hoặc cơ quan cần liên hệ."
            action={
              <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 1, justifyContent: "center" }}>
                {SUGGESTIONS.map((s) => (
                  <AppButton key={s} variant="outlined" size="small" onClick={() => setParams({ q: s })}>{s}</AppButton>
                ))}
              </Stack>
            } />
        ) : (
          <>
            {index.failed.length > 0 && (
              <Alert severity="warning" sx={{ mb: 2, fontSize: "var(--text-body)" }}
                action={<AppButton color="inherit" size="small" onClick={() => setReloadKey((k) => k + 1)}>Thử lại</AppButton>}>
                Chưa tải được {index.failed.join(", ")}; kết quả bên dưới có thể thiếu.
              </Alert>
            )}
            <Typography role="status" aria-live="polite" sx={{ mb: 2, color: "var(--color-text-subtle)", fontSize: "var(--text-body)" }}>
              {total > 0 ? `${total} kết quả cho “${q}”` : ""}
            </Typography>
            {total === 0 ? (
              <EmptyState compact={false} icon="🤔" title={`Không thấy kết quả cho “${q}”`}
                description="Thử từ ngắn hơn hoặc từ khác, ví dụ “pho” thay cho “phở bò tái”." />
            ) : (
              <Stack spacing={2}>
                {groups.map((g) => (
                  <ContentCard key={g.type} component="section" title={`${g.label} (${g.total})`} icon={g.icon} headingLevel="h2">
                    <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
                      {g.items.map((doc) => <ResultRow key={doc.id} doc={doc} />)}
                    </Box>
                    {g.total > g.items.length && (
                      <Typography sx={{ mt: 1, fontSize: "var(--text-caption)", color: "var(--color-text-subtle)" }}>
                        Hiện {g.items.length}/{g.total}. Thêm từ khóa để thu hẹp.
                      </Typography>
                    )}
                  </ContentCard>
                ))}
              </Stack>
            )}
          </>
        )}
      </Container>
    </div>
  );
}
