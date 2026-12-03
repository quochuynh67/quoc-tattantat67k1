// Bản đồ công khai các phản ánh đã duyệt (không SĐT, tọa độ làm tròn ~100 m).
import React, { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { Alert, Box, Chip, CircularProgress, Paper, Stack, Typography } from "@mui/material";
import { CATEGORIES, CATEGORY_BY_KEY, STATUS_BY_KEY, MAP_CENTER, friendlyReportError } from "../reportLogic.js";
import { listPublicReports, signPhotoUrls } from "../reportApi";
import { pinIcon } from "./LocationPicker";
import { StatusChip, PhotoStrip } from "./ReportLookup";

const STATUS_COLORS = { new: "#757575", received: "#0288d1", processing: "#ed6c02", done: "#2e7d32" };

function ReportPopup({ r }) {
  const [urls, setUrls] = useState(null);
  useEffect(() => {
    let cancelled = false;
    signPhotoUrls([...(r.photos || []), ...(r.result_photos || [])]).then((map) => { if (!cancelled) setUrls(map); });
    return () => { cancelled = true; };
  }, [r]);
  const before = (r.photos || []).map((p) => urls?.[p]).filter(Boolean);
  const after = (r.result_photos || []).map((p) => urls?.[p]).filter(Boolean);
  return (
    <Box sx={{ maxWidth: 260 }}>
      <Stack direction="row" spacing={0.5} sx={{ mb: 0.5 }}>
        <StatusChip status={r.status} />
        <Chip size="small" variant="outlined" label={CATEGORY_BY_KEY[r.category]?.label || r.category} />
      </Stack>
      <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>{r.description}</Typography>
      <Typography variant="caption" color="text.secondary">
        {r.hamlet ? `${r.hamlet} · ` : ""}{new Date(r.created_at).toLocaleDateString("vi-VN")}
      </Typography>
      <PhotoStrip urls={before} />
      {r.status === "done" && r.result_note && <Typography variant="body2" sx={{ mt: 1 }}>✅ {r.result_note}</Typography>}
      <PhotoStrip urls={after} />
    </Box>
  );
}

export default function PublicReportMap() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [category, setCategory] = useState("");
  const [onlyOpen, setOnlyOpen] = useState(false);

  useEffect(() => {
    listPublicReports().then(setRows).catch((err) => { setRows([]); setError(friendlyReportError(err)); });
  }, []);

  const icons = useMemo(() => Object.fromEntries(CATEGORIES.flatMap((c) =>
    Object.entries(STATUS_COLORS).map(([s, color]) => [`${c.key}:${s}`, pinIcon(color, c.icon)]))), []);
  const shown = (rows || []).filter((r) => (!category || r.category === category) && (!onlyOpen || r.status !== "done"));

  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3 }}>
      <Typography variant="h6">Bản đồ phản ánh</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        Chỉ hiện phản ánh đã được cán bộ duyệt; vị trí làm tròn khoảng 100 m, không hiện thông tin người gửi.
      </Typography>
      <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.5, mb: 1.5 }}>
        <Chip size="small" label="Tất cả" color={!category ? "primary" : "default"} onClick={() => setCategory("")} />
        {CATEGORIES.map((c) => (
          <Chip key={c.key} size="small" label={`${c.icon} ${c.label}`} color={category === c.key ? "primary" : "default"} onClick={() => setCategory(c.key)} />
        ))}
        <Chip size="small" variant={onlyOpen ? "filled" : "outlined"} color={onlyOpen ? "warning" : "default"} label="Chỉ việc chưa xong" onClick={() => setOnlyOpen((v) => !v)} />
      </Stack>
      {error && <Alert severity="warning" sx={{ mb: 1.5 }}>{error}</Alert>}
      <Box sx={{ position: "relative", height: { xs: 380, md: 480 }, borderRadius: 2, overflow: "hidden", border: "1px solid", borderColor: "divider" }}>
        {rows === null && <Box sx={{ position: "absolute", inset: 0, zIndex: 500, display: "grid", placeItems: "center", bgcolor: "rgba(255,255,255,.6)" }}><CircularProgress size={28} /></Box>}
        <MapContainer center={MAP_CENTER} zoom={12} style={{ height: "100%", width: "100%" }}>
          <TileLayer url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png" attribution="&copy; OpenStreetMap, &copy; CARTO" />
          {shown.map((r) => (
            <Marker key={r.id} position={[r.latitude, r.longitude]} icon={icons[`${r.category}:${r.status}`] || icons[`other:new`]}>
              <Popup><ReportPopup r={r} /></Popup>
            </Marker>
          ))}
        </MapContainer>
      </Box>
      <Stack direction="row" spacing={1.5} sx={{ mt: 1, flexWrap: "wrap" }}>
        {Object.entries(STATUS_COLORS).map(([s, color]) => (
          <Typography key={s} variant="caption"><span style={{ color }}>●</span> {STATUS_BY_KEY[s].label}</Typography>
        ))}
        <Typography variant="caption" color="text.secondary">{rows ? `${shown.length} phản ánh` : ""}</Typography>
      </Stack>
    </Paper>
  );
}
