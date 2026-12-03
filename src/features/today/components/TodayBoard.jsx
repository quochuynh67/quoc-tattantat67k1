// "Phú Tân hôm nay": bản đầy đủ (trang /phu-tan-hom-nay) và bản gọn (đầu trang chủ).
import React from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Button, Container, Stack, Typography } from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { useTodayData } from "../useTodayData";
import { WeatherWidget, PriceWidget, NoticeWidget, EventWidget, RefreshButton, useWarnings } from "./TodayWidgets";

const todayLabel = () => new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date());

const More = ({ to, children }) => (
  <Button component={RouterLink} to={to} endIcon={<ArrowForwardIcon />} size="small" sx={{ mt: 1, minHeight: 44, px: 1 }}>{children}</Button>
);

/** Bản đầy đủ: 2 cột trên máy tính, 1 cột trên điện thoại. */
export function TodayBoard() {
  const { weather, db, reloadWeather, reloadDb } = useTodayData();
  const warnings = useWarnings(weather, db);
  return (
    <Box component="section" aria-label="Phú Tân hôm nay">
      <Stack direction="row" alignItems="center" sx={{ mb: 1.5, flexWrap: "wrap", gap: 1 }}>
        <Typography sx={{ flex: 1, fontSize: 15, color: "var(--color-text-subtle)" }}>Dữ liệu ghi "mẫu" là minh họa, chưa phải số liệu chính thức của UBND.</Typography>
        <RefreshButton onClick={() => { reloadWeather(); reloadDb(); }} />
      </Stack>
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" }, alignItems: "start" }}>
        <Stack spacing={2} sx={{ minWidth: 0 }}>
          <WeatherWidget weather={weather} warnings={warnings} onRetry={reloadWeather} />
          <NoticeWidget notices={db.notices} error={db.errors.notices} loading={db.loading} onRetry={reloadDb} />
        </Stack>
        <Stack spacing={2} sx={{ minWidth: 0 }}>
          <PriceWidget prices={db.prices} error={db.errors.prices} loading={db.loading} onRetry={reloadDb} />
          <EventWidget events={db.events} error={db.errors.events} loading={db.loading} onRetry={reloadDb} />
        </Stack>
      </Box>
    </Box>
  );
}

/** Bản gọn đặt trên cùng trang chủ: mỗi khối vài dòng, dẫn sang trang đầy đủ. */
export function TodayHomeBlock() {
  const { weather, db, reloadWeather, reloadDb } = useTodayData();
  const warnings = useWarnings(weather, db);
  return (
    <Box component="section" aria-labelledby="today-home-title" sx={{ bgcolor: "var(--color-background-alt)", py: { xs: 2, md: 3 } }}>
      <Container maxWidth="lg" sx={{ px: { xs: 2, sm: 3 } }}>
        <Stack direction="row" alignItems="baseline" sx={{ mb: 1.5, flexWrap: "wrap", columnGap: 1.5 }}>
          <Typography id="today-home-title" component="h2" sx={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: { xs: 24, md: 28 }, color: "var(--color-primary)" }}>
            Phú Tân hôm nay
          </Typography>
          <Typography sx={{ fontSize: 15, color: "var(--color-text-subtle)", textTransform: "capitalize" }}>{todayLabel()}</Typography>
        </Stack>
        <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))" }, alignItems: "start" }}>
          <WeatherWidget weather={weather} warnings={warnings} onRetry={reloadWeather} compact />
          <PriceWidget prices={db.prices} error={db.errors.prices} loading={db.loading} onRetry={reloadDb} limit={3}
            moreLink={<More to="/phu-tan-hom-nay">Bảng giá & lịch sử</More>} />
          <NoticeWidget notices={db.notices} error={db.errors.notices} loading={db.loading} onRetry={reloadDb} limit={2}
            moreLink={<More to="/phu-tan-hom-nay">Tất cả thông báo</More>} />
          <EventWidget events={db.events} error={db.errors.events} loading={db.loading} onRetry={reloadDb} limit={1}
            moreLink={<More to="/phu-tan-hom-nay">Lịch sự kiện</More>} />
        </Box>
      </Container>
    </Box>
  );
}
