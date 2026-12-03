// Thẻ địa điểm trong danh sách
import React from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Card, CardActionArea, CardContent, CardMedia, Chip, Rating, Typography, Button, Stack } from "@mui/material";
import DirectionsIcon from "@mui/icons-material/Directions";
import PhoneIcon from "@mui/icons-material/Phone";
import { KINDS, T, kindLabel, placeName, placeSummary, directionsUrl, telUrl } from "../places.js";

export default function PlaceCard({ place, lang = "vi", basePath }) {
  const t = T[lang];
  const tel = telUrl(place.phone);
  return (
    <Card variant="outlined" sx={{ borderRadius: 3, display: "flex", flexDirection: "column", bgcolor: "var(--color-surface)" }}>
      <CardActionArea component={RouterLink} to={`${basePath}/${place.slug}`} sx={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "stretch" }}>
        {place.image_url ? (
          <CardMedia component="img" image={place.image_url} alt={placeName(place, lang)} loading="lazy" sx={{ height: 150, objectFit: "cover" }} />
        ) : (
          <Box sx={{ height: 150, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 54, bgcolor: "var(--color-background-alt)" }}>
            {KINDS[place.kind]?.emoji}
          </Box>
        )}
        <CardContent sx={{ flex: 1 }}>
          <Stack direction="row" spacing={0.75} sx={{ mb: 0.75, flexWrap: "wrap", gap: 0.5 }}>
            <Chip size="small" label={`${KINDS[place.kind]?.emoji} ${kindLabel(place.kind, lang)}`} />
            {place.is_featured && <Chip size="small" color="warning" label="★" />}
          </Stack>
          <Typography sx={{ fontWeight: 700, lineHeight: 1.3 }}>{placeName(place, lang)}</Typography>
          {place.rating_count > 0 && (
            <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
              <Rating value={place.rating_avg || 0} precision={0.5} readOnly size="small" />
              <Typography variant="caption">{place.rating_avg} ({place.rating_count})</Typography>
            </Stack>
          )}
          <Typography variant="body2" sx={{ color: "var(--color-text-subtle)", mt: 0.5, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
            {placeSummary(place, lang)}
          </Typography>
          {(place.opening_hours || place.price_range) && (
            <Typography variant="caption" sx={{ display: "block", mt: 0.75 }}>
              {place.opening_hours && `🕒 ${place.opening_hours}`}{place.opening_hours && place.price_range && " · "}{place.price_range && `💵 ${place.price_range}`}
            </Typography>
          )}
        </CardContent>
      </CardActionArea>
      <Stack direction="row" spacing={1} sx={{ px: 1.5, pb: 1.5 }}>
        <Button size="small" startIcon={<DirectionsIcon />} href={directionsUrl(place)} target="_blank" rel="noopener noreferrer">{t.directions}</Button>
        {tel && <Button size="small" startIcon={<PhoneIcon />} href={tel}>{t.call}</Button>}
      </Stack>
    </Card>
  );
}
