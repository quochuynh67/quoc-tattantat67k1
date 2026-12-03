// Số liệu: tổng kết sổ của người dùng + lối vào AgriStats (giá & sản lượng) và AgriWorld3D (ao nuôi 3D).
import React, { useMemo } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Paper, Typography, Grid, Stack, Button } from "@mui/material";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { CROPS } from "../cropCalendar.js";
import { summarize, formatVnd } from "../ledger.js";

const LINKS = [
  { to: "/agri-stats", emoji: "📈", title: "Biến động giá & sản lượng", text: "Giá lúa, trái cây, cá tra… theo tháng, theo năm và gợi ý nên trồng gì (dữ liệu mô phỏng)." },
  { to: "/nong-nghiep-3d", emoji: "🐟", title: "Ao nuôi cá tra 3D", text: "Mô phỏng ao nuôi: chỉ số nước, oxy, đàn cá và thao tác chăm sóc." },
];

const short = (n) => (n >= 1e6 ? `${(n / 1e6).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}tr` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n));

export default function StatsTab({ user, seasons, entries }) {
  const perSeason = useMemo(() => seasons.map((s) => {
    const t = summarize(entries.filter((e) => e.season_id === s.id));
    return { name: s.name.length > 14 ? `${s.name.slice(0, 13)}…` : s.name, fullName: s.name, crop: s.crop_key, ...t };
  }).reverse(), [seasons, entries]);
  const byCategory = useMemo(() => Object.entries(summarize(entries).byCategory)
    .map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value), [entries]);

  return (
    <Box>
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {LINKS.map((l) => (
          <Grid key={l.to} size={{ xs: 12, sm: 6 }}>
            <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3, height: "100%", display: "flex", flexDirection: "column", bgcolor: "var(--color-surface)" }}>
              <Typography sx={{ fontSize: 32 }}>{l.emoji}</Typography>
              <Typography sx={{ fontWeight: 700 }}>{l.title}</Typography>
              <Typography variant="body2" sx={{ color: "var(--color-text-subtle)", flex: 1, mb: 1.5 }}>{l.text}</Typography>
              <Button component={RouterLink} to={l.to} variant="outlined" sx={{ alignSelf: "flex-start" }}>Mở</Button>
            </Paper>
          </Grid>
        ))}
      </Grid>

      {user && entries.some((e) => e.kind !== "log") && (
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 7 }}>
            <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, bgcolor: "var(--color-surface)" }}>
              <Typography sx={{ fontWeight: 700, mb: 1 }}>Chi và thu theo vụ</Typography>
              <Box sx={{ height: 260 }}>
                <ResponsiveContainer>
                  <BarChart data={perSeason} margin={{ left: -10, right: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={short} tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v) => formatVnd(v)} labelFormatter={(_, p) => p?.[0]?.payload?.fullName ?? ""} />
                    <Bar dataKey="cost" name="Chi" fill="#d97706" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="income" name="Thu" fill="#16a34a" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, md: 5 }}>
            <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, bgcolor: "var(--color-surface)" }}>
              <Typography sx={{ fontWeight: 700, mb: 1 }}>Chi phí theo hạng mục (mọi vụ)</Typography>
              <Stack spacing={0.75}>
                {byCategory.map((c) => (
                  <Stack sx={{ justifyContent: "space-between" }} key={c.name} direction="row">
                    <Typography variant="body2">{c.name}</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{formatVnd(c.value)}</Typography>
                  </Stack>
                ))}
                {byCategory.length === 0 && <Typography variant="body2" sx={{ color: "var(--color-text-subtle)" }}>Chưa có chi phí.</Typography>}
              </Stack>
              <Typography variant="body2" sx={{ mt: 2, fontWeight: 700 }}>Lãi/lỗ từng vụ</Typography>
              {perSeason.slice().reverse().map((s, i) => (
                <Stack sx={{ justifyContent: "space-between" }} key={`${s.fullName}-${i}`} direction="row">
                  <Typography variant="body2">{CROPS[s.crop]?.emoji} {s.fullName}</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700, color: s.profit >= 0 ? "#15803d" : "#b91c1c" }}>{formatVnd(s.profit)}</Typography>
                </Stack>
              ))}
            </Paper>
          </Grid>
        </Grid>
      )}
    </Box>
  );
}
