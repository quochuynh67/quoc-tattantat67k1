// src/pages/PlaceDetail.jsx – chi tiết một địa điểm (/du-lich/:slug, /en/travel/:slug)
import React, { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link as RouterLink, useParams } from "react-router-dom";
import { Box, Container, Typography, Button, Stack, Chip, Paper, Rating } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import DirectionsIcon from "@mui/icons-material/Directions";
import PhoneIcon from "@mui/icons-material/Phone";
import LanguageIcon from "@mui/icons-material/Language";
import { T, KINDS, basePathFor, kindLabel, placeName, placeSummary, directionsUrl, telUrl, hasCoords } from "../features/duLich/places.js";
import { getPlace, friendlyError } from "../features/duLich/placesApi";
import PlacesMap from "../features/duLich/components/PlacesMap";
import ReviewSection from "../features/duLich/components/ReviewSection";
import { DetailSkeleton } from "../components/CardSkeleton";

function InfoRow({ icon, label, children }) {
  if (!children) return null;
  return (
    <Box sx={{ display: "flex", gap: 1.5, py: 0.75 }}>
      <Box sx={{ width: 24, textAlign: "center" }}>{icon}</Box>
      <Box>
        <Typography variant="caption" sx={{ color: "var(--color-text-subtle)" }}>{label}</Typography>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>{children}</Typography>
      </Box>
    </Box>
  );
}

export default function PlaceDetail({ lang = "vi" }) {
  const t = T[lang];
  const { slug } = useParams();
  const basePath = basePathFor(lang);
  const [place, setPlace] = useState(undefined);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setPlace(undefined);
    getPlace(slug)
      .then((p) => { if (!cancelled) setPlace(p); })
      .catch((err) => { if (!cancelled) { setPlace(null); setError(friendlyError(err)); } });
    return () => { cancelled = true; };
  }, [slug]);

  if (place === undefined) return <DetailSkeleton />;
  if (!place) {
    return (
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Typography variant="h5" sx={{ mb: 2 }}>{error || t.notFound}</Typography>
        <Button component={RouterLink} to={basePath} startIcon={<ArrowBackIcon />} variant="contained">{t.back}</Button>
      </Container>
    );
  }

  const name = placeName(place, lang);
  const tel = telUrl(place.phone);
  const photos = [place.image_url, ...(place.gallery || [])].filter(Boolean);

  return (
    <Container maxWidth="md" sx={{ py: 2 }}>
      <Helmet>
        <html lang={lang} />
        <title>{name} – {lang === "en" ? "Visit Phu Tan" : "Du lịch Phú Tân"}</title>
        <meta name="description" content={placeSummary(place, lang) || name} />
        {place.image_url && <meta property="og:image" content={place.image_url} />}
      </Helmet>

      <Button component={RouterLink} to={basePath} startIcon={<ArrowBackIcon />} sx={{ mb: 1 }}>{t.back}</Button>

      {photos.length > 0 && (
        <Box sx={{ display: "flex", gap: 1, overflowX: "auto", scrollSnapType: "x mandatory", borderRadius: 3, mb: 2 }}>
          {photos.map((src, i) => (
            <Box key={src + i} component="img" src={src} alt={`${name} ${i + 1}`} loading={i ? "lazy" : "eager"}
              sx={{ height: { xs: 220, sm: 320 }, width: photos.length > 1 ? { xs: "85%", sm: "70%" } : "100%", flexShrink: 0, objectFit: "cover", borderRadius: 3, scrollSnapAlign: "start" }} />
          ))}
        </Box>
      )}

      <Chip size="small" label={`${KINDS[place.kind]?.emoji} ${kindLabel(place.kind, lang)}`} sx={{ mb: 1 }} />
      <Typography variant="h4" component="h1" sx={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: { xs: 26, md: 34 } }}>{name}</Typography>
      {place.rating_count > 0 && (
        <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
          <Rating value={place.rating_avg || 0} precision={0.5} readOnly size="small" />
          <Typography variant="body2">{place.rating_avg} · {place.rating_count} {t.reviews.toLowerCase()}</Typography>
        </Stack>
      )}

      <Stack direction="row" spacing={1} sx={{ my: 2, flexWrap: "wrap", gap: 1 }}>
        <Button variant="contained" startIcon={<DirectionsIcon />} href={directionsUrl(place)} target="_blank" rel="noopener noreferrer">{t.directions}</Button>
        {tel && <Button variant="outlined" startIcon={<PhoneIcon />} href={tel}>{t.call} {place.phone}</Button>}
        {place.website && <Button variant="outlined" startIcon={<LanguageIcon />} href={place.website} target="_blank" rel="noopener noreferrer nofollow">{t.website}</Button>}
      </Stack>

      <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, mb: 2, bgcolor: "var(--color-surface)" }}>
        <InfoRow icon="🕒" label={t.hours}>{place.opening_hours}</InfoRow>
        <InfoRow icon="💵" label={t.price}>{place.price_range}</InfoRow>
        <InfoRow icon="📍" label={t.address}>{place.address}</InfoRow>
        <InfoRow icon="📞" label={t.phone}>{place.phone}</InfoRow>
        {!place.opening_hours && !place.price_range && !place.address && !place.phone && (
          <Typography variant="body2" sx={{ color: "var(--color-text-subtle)" }}>
            {lang === "en" ? "Practical details are being updated." : "Thông tin giờ mở cửa, giá… đang được cập nhật."}
          </Typography>
        )}
      </Paper>

      {lang === "en" && place.summary_en ? (
        <Typography sx={{ whiteSpace: "pre-wrap", mb: 2 }}>{place.summary_en}</Typography>
      ) : (place.description || place.summary) && (
        <Typography sx={{ whiteSpace: "pre-wrap", mb: 2 }}>{place.description || place.summary}</Typography>
      )}

      {hasCoords(place) && <PlacesMap places={[place]} lang={lang} height={260} />}

      <ReviewSection place={place} lang={lang} />
    </Container>
  );
}
