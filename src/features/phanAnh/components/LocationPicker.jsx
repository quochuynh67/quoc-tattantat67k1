// Chọn vị trí: lấy GPS hoặc chạm lên bản đồ để ghim; kéo ghim để chỉnh.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Box, Button, Stack, Typography } from "@mui/material";
import MyLocationIcon from "@mui/icons-material/MyLocation";
import { getCurrentLocation } from "../../../utils/geolocation";
import { MAP_CENTER } from "../reportLogic.js";

export const pinIcon = (color = "#d32f2f", label = "") => L.divIcon({
  className: "",
  html: `<div style="width:30px;height:30px;border-radius:50% 50% 50% 0;background:${color};transform:rotate(-45deg);border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center"><span style="transform:rotate(45deg);font-size:14px">${label}</span></div>`,
  iconSize: [30, 30],
  iconAnchor: [15, 30],
  popupAnchor: [0, -28],
});

function ClickToPin({ onPick }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

function FlyTo({ position }) {
  const map = useMap();
  useEffect(() => {
    if (position) map.flyTo([position.lat, position.lng], Math.max(map.getZoom(), 16), { duration: 0.6 });
  }, [position, map]);
  return null;
}

export default function LocationPicker({ value, onChange, error }) {
  const [gps, setGps] = useState({ loading: false, message: "" });
  const [flyTarget, setFlyTarget] = useState(null);
  const icon = useMemo(() => pinIcon("#d32f2f", "!"), []);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const useGps = async () => {
    setGps({ loading: true, message: "" });
    try {
      const { latitude, longitude } = await getCurrentLocation({ enableHighAccuracy: true, timeout: 15000 });
      if (!mounted.current) return;
      const pos = { lat: latitude, lng: longitude };
      onChange(pos);
      setFlyTarget(pos);
      setGps({ loading: false, message: "" });
    } catch (err) {
      if (!mounted.current) return;
      setGps({ loading: false, message: err?.message || "Không lấy được vị trí. Bà con chạm lên bản đồ để ghim nha." });
    }
  };

  return (
    <Box>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1, flexWrap: "wrap", rowGap: 1 }}>
        <Button size="small" variant="outlined" startIcon={<MyLocationIcon />} onClick={useGps} disabled={gps.loading}>
          {gps.loading ? "Đang lấy vị trí…" : "Dùng vị trí hiện tại"}
        </Button>
        {value && <Button size="small" color="inherit" onClick={() => onChange(null)}>Bỏ ghim</Button>}
        <Typography variant="caption" color={error ? "error" : "text.secondary"}>
          {error || (value ? `Đã ghim: ${value.lat.toFixed(5)}, ${value.lng.toFixed(5)}` : "Hoặc chạm lên bản đồ để ghim chỗ cần phản ánh")}
        </Typography>
      </Stack>
      {gps.message && <Typography variant="caption" color="warning.main" sx={{ display: "block", mb: 1 }}>{gps.message}</Typography>}
      <Box sx={{ height: 260, borderRadius: 2, overflow: "hidden", border: "1px solid", borderColor: error ? "error.main" : "divider" }}>
        <MapContainer center={value ? [value.lat, value.lng] : MAP_CENTER} zoom={value ? 16 : 12} style={{ height: "100%", width: "100%" }} scrollWheelZoom={false}>
          <TileLayer url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png" attribution="&copy; OpenStreetMap, &copy; CARTO" />
          <ClickToPin onPick={onChange} />
          <FlyTo position={flyTarget} />
          {value && (
            <Marker position={[value.lat, value.lng]} icon={icon} draggable
              eventHandlers={{ dragend: (e) => { const p = e.target.getLatLng(); onChange({ lat: p.lat, lng: p.lng }); } }} />
          )}
        </MapContainer>
      </Box>
    </Box>
  );
}
