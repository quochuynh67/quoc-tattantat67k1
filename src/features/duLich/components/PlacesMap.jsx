// Bản đồ chung các địa điểm (Leaflet + OpenStreetMap, như bản đồ vlog).
import React, { useEffect, useMemo } from "react";
import { Link as RouterLink } from "react-router-dom";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { KINDS, PHU_TAN_CENTER, hasCoords, placeName, kindLabel } from "../places.js";

const iconCache = {};
const kindIcon = (kind) => (iconCache[kind] ||= L.divIcon({
  html: `<div style="width:34px;height:34px;border-radius:50%;background:#fff;border:3px solid #0f766e;box-shadow:0 3px 10px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;font-size:17px;line-height:1">${KINDS[kind]?.emoji || "📍"}</div>`,
  className: "",
  iconSize: [34, 34],
  iconAnchor: [17, 17],
  popupAnchor: [0, -16],
}));

function FitBounds({ points }) {
  const map = useMap();
  useEffect(() => {
    if (points.length > 1) map.fitBounds(points, { padding: [30, 30], maxZoom: 15 });
    else if (points.length === 1) map.setView(points[0], 15);
  }, [map, points]);
  return null;
}

export default function PlacesMap({ places, lang = "vi", basePath, height = 380, selectedSlug }) {
  const located = useMemo(() => places.filter(hasCoords), [places]);
  const points = useMemo(() => located.map((p) => [p.latitude, p.longitude]), [located]);

  return (
    <div style={{ height, borderRadius: 16, overflow: "hidden", border: "1px solid var(--color-border)" }}>
      <MapContainer center={points[0] || PHU_TAN_CENTER} zoom={12} style={{ height: "100%", width: "100%" }} scrollWheelZoom={false}>
        <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <FitBounds points={points} />
        {located.map((p) => (
          <Marker key={p.id} position={[p.latitude, p.longitude]} icon={kindIcon(p.kind)} zIndexOffset={p.slug === selectedSlug ? 1000 : 0}>
            <Popup>
              <strong>{placeName(p, lang)}</strong>
              <div style={{ fontSize: 12, opacity: 0.75 }}>{kindLabel(p.kind, lang)}</div>
              {basePath && <RouterLink to={`${basePath}/${p.slug}`}>{lang === "en" ? "Details →" : "Xem chi tiết →"}</RouterLink>}
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
