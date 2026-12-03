// Lộ trình gợi ý "1 ngày ở Phú Tân": in được (window.print) và chia sẻ được.
import React, { useMemo } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Paper, Typography, Stack, Button, GlobalStyles } from "@mui/material";
import PrintIcon from "@mui/icons-material/Print";
import ShareIcon from "@mui/icons-material/Share";
import DirectionsIcon from "@mui/icons-material/Directions";
import { T, KINDS, resolveItinerary, itineraryText, placeName, directionsUrl } from "../places.js";
import { useGlobalToast } from "../../../contexts/ToastContext";

export default function ItineraryView({ places, lang = "vi", basePath, onPickKind }) {
  const t = T[lang];
  const toast = useGlobalToast();
  const stops = useMemo(() => resolveItinerary(places, lang), [places, lang]);
  const url = `${window.location.origin}${basePath}?tab=lo-trinh`;

  const share = async () => {
    const text = itineraryText(stops, lang);
    if (navigator.share) {
      try { await navigator.share({ title: text.split("\n")[0], text, url }); return; } catch (err) { if (err?.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(`${text}\n${url}`); toast.show(t.copied, "success"); } catch { toast.show(url, "info"); }
  };

  return (
    <Box className="itinerary-print">
      <GlobalStyles styles={{
        "@media print": {
          "body *": { visibility: "hidden" },
          ".itinerary-print, .itinerary-print *": { visibility: "visible" },
          ".itinerary-print": { position: "absolute", inset: 0, padding: 16 },
          ".itinerary-print .no-print": { display: "none !important" },
        },
      }} />
      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 2, flexWrap: "wrap", gap: 1 }}>
        <Typography variant="h6" sx={{ fontWeight: 700 }}>{lang === "en" ? "One day in Phu Tan" : "Một ngày ở Phú Tân"}</Typography>
        <Stack direction="row" spacing={1} className="no-print">
          <Button size="small" variant="outlined" startIcon={<ShareIcon />} onClick={share}>{t.share}</Button>
          <Button size="small" variant="outlined" startIcon={<PrintIcon />} onClick={() => window.print()}>{t.print}</Button>
        </Stack>
      </Stack>
      <Paper variant="outlined" sx={{ borderRadius: 3, p: { xs: 1.5, sm: 2.5 }, bgcolor: "var(--color-surface)" }}>
        {stops.map((s, i) => (
          <Box key={i} sx={{ display: "flex", gap: 2, py: 1.5, borderTop: i ? "1px solid var(--color-border)" : "none" }}>
            <Typography sx={{ fontWeight: 800, minWidth: 52, color: "var(--color-primary)" }}>{s.time}</Typography>
            <Box sx={{ flex: 1 }}>
              <Typography sx={{ fontWeight: 700 }}>{s.title}</Typography>
              <Typography variant="body2" sx={{ color: "var(--color-text-subtle)" }}>{s.text}</Typography>
              <Stack direction="row" spacing={1} sx={{ mt: 0.5, flexWrap: "wrap" }} className="no-print">
                {s.place && <Button size="small" component={RouterLink} to={`${basePath}/${s.place.slug}`}>{placeName(s.place, lang)}</Button>}
                {s.place && <Button size="small" startIcon={<DirectionsIcon />} href={directionsUrl(s.place)} target="_blank" rel="noopener noreferrer">{t.directions}</Button>}
                {s.kind && onPickKind && <Button size="small" onClick={() => onPickKind(s.kind)}>{KINDS[s.kind].emoji} {lang === "en" ? "See places" : "Xem quán gợi ý"}</Button>}
              </Stack>
            </Box>
          </Box>
        ))}
      </Paper>
      <Typography variant="caption" sx={{ display: "block", mt: 1, color: "var(--color-text-subtle)" }}>
        {lang === "en" ? "Times are suggestions. Check opening hours before you go." : "Giờ giấc chỉ để tham khảo, nên xem giờ mở cửa trước khi đi."} {url}
      </Typography>
    </Box>
  );
}
