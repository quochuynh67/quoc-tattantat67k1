// Bản đồ danh bạ (Leaflet, tải riêng): mỗi mục có tọa độ là một ghim màu theo nhóm.
import React, { useEffect, useMemo } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Box, Typography } from "@mui/material";
import { CATEGORIES, CATEGORY_BY_KEY, MAP_CENTER, hasCoords } from "../directoryLogic.js";
import EntryActions from "./EntryActions";

const pin = (color, label) => L.divIcon({
  className: "",
  html: `<div style="width:32px;height:32px;border-radius:50% 50% 50% 0;background:${color};transform:rotate(-45deg);border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center"><span style="transform:rotate(45deg);font-size:15px">${label}</span></div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 32],
  popupAnchor: [0, -30],
});

function FitBounds({ points }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 1) map.setView(points[0], 15);
    else if (points.length > 1) map.fitBounds(points, { padding: [32, 32], maxZoom: 15 });
  }, [points, map]);
  return null;
}

export default function DirectoryMap({ entries }) {
  const icons = useMemo(() => Object.fromEntries(CATEGORIES.map((c) => [c.key, pin(c.color, c.icon)])), []);
  const located = useMemo(() => entries.filter(hasCoords), [entries]);
  const points = useMemo(() => located.map((e) => [e.latitude, e.longitude]), [located]);

  return (
    <Box>
      <Box sx={{ height: { xs: 400, md: 520 }, borderRadius: "var(--radius-md)", overflow: "hidden", border: "1px solid var(--color-border, rgba(0,0,0,.12))" }}>
        <MapContainer center={MAP_CENTER} zoom={12} style={{ height: "100%", width: "100%" }}>
          <TileLayer url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png" attribution="&copy; OpenStreetMap, &copy; CARTO" />
          <FitBounds points={points} />
          {located.map((e) => (
            <Marker key={e.id} position={[e.latitude, e.longitude]} icon={icons[e.category] || icons.other} title={e.name}>
              <Popup>
                <Box sx={{ maxWidth: 260 }}>
                  <Typography variant="caption" sx={{ display: "block" }}>{CATEGORY_BY_KEY[e.category]?.label}</Typography>
                  <Typography sx={{ fontWeight: 700, mb: 0.5 }}>{e.name}</Typography>
                  {e.address && <Typography variant="body2">📍 {e.address}</Typography>}
                  {e.working_hours && <Typography variant="body2" sx={{ mb: 1 }}>🕘 {e.working_hours}</Typography>}
                  <EntryActions entry={e} compact />
                </Box>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </Box>
      <Typography sx={{ mt: 1, color: "var(--color-text-subtle)", fontSize: "var(--text-caption)" }}>
        {located.length} / {entries.length} mục có vị trí trên bản đồ.
        {located.length < entries.length && " Các số tổng đài và mục chưa ghim vị trí chỉ có trong danh sách."}
      </Typography>
    </Box>
  );
}
