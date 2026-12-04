// src/pages/SectionList.jsx – danh sách bài của một mục (/news, /places, /food, /beauty-health, /agriculture, /health).
// Dùng thành phần chung (#37): SectionHeader, ContentCard (qua PostCard), EmptyState, ErrorState, AppButton.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link as RouterLink, useParams } from "react-router-dom";
import { Alert, Box, Container, MenuItem, TextField, Typography } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { fetchSectionItems, getSectionItemsSync } from "../lib/phuTanApi";
import { stripHtml } from "../utils/stripHtml";
import AgentChat from "../components/AgentChat";
import { useSiteSettings } from "../contexts/SiteSettingsContext";
import { AppButton, EmptyState, ErrorState, SectionHeader } from "../components/ui";
import PostCard, { PostCardSkeleton } from "../components/posts/PostCard";
import { DATE_RANGES, filterByDateRange, sortItems, sortOptionsFor } from "../features/posts/postLogic";
import { postPath } from "../lib/postUrl";

const sectionConfig = {
  news: {
    title: "Tin tức địa phương",
    description: "Toàn bộ sự kiện, hoạt động cộng đồng và thông tin mới nhất tại Phú Tân.",
    kind: "news",
  },
  places: {
    title: "Địa điểm nổi bật",
    description: "Những điểm đến không thể bỏ qua, từ di tích lịch sử đến cảnh quan thiên nhiên.",
    kind: "places",
  },
  food: {
    title: "Ẩm thực đặc sắc",
    description: "Khám phá hương vị độc đáo và các món ăn truyền thống của người dân địa phương.",
    kind: "food",
  },
  beautyHealth: {
    title: "Làm đẹp & Sức khỏe",
    description: "Các dịch vụ spa, phòng khám và mẹo vặt chăm sóc cơ thể tốt nhất tại Phú Tân.",
    kind: "beautyHealth",
  },
  agriculture: {
    title: "Nông nghiệp & Phát triển nông thôn",
    description: "Cập nhật kỹ thuật canh tác, thông tin mùa vụ và mô hình nông nghiệp hiệu quả.",
    kind: "agriculture",
  },
  health: {
    title: "Cảnh báo dịch bệnh",
    description: "Thông báo y tế khẩn cấp, cập nhật tình hình dịch bệnh và các biện pháp phòng ngừa.",
    kind: "health",
  },
};

const describe = (item, kind) => {
  if (kind === "news") return stripHtml(item.excerpt || item.description);
  if (kind === "health") return stripHtml(item.content || item.description);
  return stripHtml(item.description);
};

const selectSx = {
  minWidth: 0,
  "& .MuiInputBase-root": { minHeight: "var(--touch-target)", fontSize: "var(--text-body)", bgcolor: "var(--color-surface)" },
};

const SectionList = ({ sectionKey }) => {
  const params = useParams();
  const key = sectionKey || params.section;
  const { canChatWithAi } = useSiteSettings();
  const section = sectionConfig[key];

  const [items, setItems] = useState(() => getSectionItemsSync(key));
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [sortBy, setSortBy] = useState("newest");
  const [range, setRange] = useState("all");

  useEffect(() => {
    if (!section) return undefined;
    let alive = true;
    setError(null);
    fetchSectionItems(key)
      .then((data) => { if (alive) setItems(data); })
      .catch((err) => {
        console.error("SectionList:", err);
        if (alive) setError(err);
      });
    return () => { alive = false; };
  }, [key, section, reloadKey]);

  // Đổi mục (vd. /news → /food trên cùng một component) thì về lại mặc định
  useEffect(() => { setSortBy("newest"); setRange("all"); setItems(getSectionItemsSync(key)); }, [key]);

  const sortOptions = useMemo(() => sortOptionsFor(section?.kind), [section]);
  const visible = useMemo(
    () => (items ? sortItems(filterByDateRange(items, range), sortBy) : []),
    [items, range, sortBy],
  );

  if (!section) {
    return (
      <div className="list-page">
        <Container maxWidth="md">
          <EmptyState compact={false} icon="🧭" title="Không có mục này"
            description="Đường dẫn có thể đã cũ. Bạn quay về trang chủ để chọn mục khác."
            action={<AppButton component={RouterLink} to="/" variant="contained" startIcon={<ArrowBackIcon />}>Về trang chủ</AppButton>} />
        </Container>
      </div>
    );
  }

  const loading = items === null && !error;
  const showRating = section.kind === "food" || section.kind === "beautyHealth";

  let body;
  if (error && !items) {
    body = <ErrorState message="Không tải được danh sách bài. Bạn kiểm tra mạng rồi bấm Thử lại." onRetry={() => setReloadKey((k) => k + 1)} />;
  } else if (loading) {
    body = (
      <Box className="post-grid" role="status" aria-busy="true" aria-label="Đang tải danh sách bài">
        {Array.from({ length: 6 }, (_, i) => <PostCardSkeleton key={i} />)}
      </Box>
    );
  } else if (items.length === 0) {
    body = (
      <EmptyState compact={false} title="Mục này chưa có bài nào"
        description="Ban biên tập sẽ cập nhật sớm. Bạn có thể xem các mục khác ở trang chủ."
        action={<AppButton component={RouterLink} to="/" variant="outlined">Về trang chủ</AppButton>} />
    );
  } else if (visible.length === 0) {
    body = (
      <EmptyState compact={false} icon="🗓️" title="Không có bài trong khoảng thời gian này"
        description="Thử chọn khoảng thời gian rộng hơn."
        action={<AppButton variant="outlined" onClick={() => setRange("all")}>Xem mọi lúc</AppButton>} />
    );
  } else {
    body = (
      <Box component="ul" className="post-grid" sx={{ listStyle: "none", p: 0, m: 0 }}>
        {visible.map((item) => (
          <Box component="li" key={item.id} sx={{ minWidth: 0 }}>
            <PostCard item={item} to={postPath(item)} description={describe(item, section.kind)} showRating={showRating} />
          </Box>
        ))}
      </Box>
    );
  }

  return (
    <div className="list-page">
      <Container maxWidth={false} className="section-container">
        <AppButton component={RouterLink} to="/" startIcon={<ArrowBackIcon />} sx={{ mb: 1, ml: -1, color: "var(--color-primary)" }}>
          Trang chủ
        </AppButton>
        <SectionHeader level="h1" layout="stacked" title={section.title} subtitle={section.description} sx={{ mb: 2.5 }} />

        {(key === "places" || key === "food") && (
          <Alert severity="info" sx={{ mb: 2.5, fontSize: "var(--text-body)" }}
            action={<AppButton component={RouterLink} to="/du-lich" size="small" color="inherit" sx={{ whiteSpace: "nowrap" }}>Mở bản đồ</AppButton>}>
            Xem bản đồ địa điểm, giờ mở cửa, giá, đánh giá và lộ trình 1 ngày ở Phú Tân.
          </Alert>
        )}

        {items && items.length > 0 && (
          <Box component="form" role="search" aria-label="Lọc và sắp xếp bài" onSubmit={(e) => e.preventDefault()}
            sx={{ display: "grid", gap: 1.5, mb: 2.5, alignItems: "center",
              gridTemplateColumns: { xs: "1fr 1fr", sm: "auto 200px 200px" } }}>
            <Typography aria-live="polite" sx={{ gridColumn: { xs: "1 / -1", sm: "auto" }, color: "var(--color-text-subtle)", fontSize: "var(--text-body)" }}>
              {visible.length === items.length ? `${items.length} bài` : `${visible.length} / ${items.length} bài`}
            </Typography>
            <TextField select size="small" label="Thời gian" value={range} onChange={(e) => setRange(e.target.value)} sx={selectSx}>
              {DATE_RANGES.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
            </TextField>
            <TextField select size="small" label="Sắp xếp" value={sortBy} onChange={(e) => setSortBy(e.target.value)} sx={selectSx}>
              {sortOptions.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
            </TextField>
          </Box>
        )}

        {error && items && (
          <ErrorState sx={{ mb: 2 }} message="Không cập nhật được danh sách mới nhất, đang hiện bản đã lưu." onRetry={() => setReloadKey((k) => k + 1)} />
        )}
        {body}
      </Container>
      {canChatWithAi && <AgentChat section={key} />}
    </div>
  );
};

export default SectionList;
