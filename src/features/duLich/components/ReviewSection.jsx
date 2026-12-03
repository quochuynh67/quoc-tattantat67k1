// Đánh giá sao + bình luận của một địa điểm (chỉ hiện bản đã duyệt).
import React, { useEffect, useState } from "react";
import { Box, Paper, Typography, Rating, TextField, Button, Alert, Stack, CircularProgress } from "@mui/material";
import Turnstile from "../../../components/Turnstile";
import { T, validateReview } from "../places.js";
import { listReviews, submitReview, friendlyError } from "../placesApi";

export default function ReviewSection({ place, lang = "vi" }) {
  const t = T[lang];
  const [reviews, setReviews] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [name, setName] = useState("");
  const [comment, setComment] = useState("");
  const [token, setToken] = useState("");
  const [resetKey, setResetKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);

  useEffect(() => {
    let cancelled = false;
    listReviews(place.id)
      .then((r) => { if (!cancelled) setReviews(r); })
      .catch((err) => { if (!cancelled) { setReviews([]); setLoadError(friendlyError(err)); } });
    return () => { cancelled = true; };
  }, [place.id]);

  const send = async (e) => {
    e.preventDefault();
    const review = { place_id: place.id, rating, author_name: name.trim(), comment: comment.trim() || null };
    const err = validateReview(review);
    if (err) { setStatus({ severity: "error", text: err }); return; }
    setBusy(true);
    const { error } = await submitReview(review, token);
    setBusy(false);
    setResetKey((k) => k + 1);
    if (error) { setStatus({ severity: "error", text: error.message }); return; }
    setStatus({ severity: "success", text: t.sent });
    setRating(0); setComment("");
  };

  return (
    <Box sx={{ mt: 3 }}>
      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 1 }}>
        <Typography variant="h6" sx={{ fontWeight: 700 }}>
          {t.reviews}{place.rating_count > 0 && ` · ${place.rating_avg}★ (${place.rating_count})`}
        </Typography>
        {!open && <Button variant="outlined" size="small" onClick={() => setOpen(true)}>{t.writeReview}</Button>}
      </Stack>

      {open && (
        <Paper variant="outlined" component="form" onSubmit={send} sx={{ p: 2, borderRadius: 3, mb: 2, bgcolor: "var(--color-surface)" }}>
          <Stack spacing={1.5}>
            <Rating value={rating} onChange={(_, v) => setRating(v || 0)} size="large" />
            <TextField label={t.yourName} value={name} onChange={(e) => setName(e.target.value)} size="small" slotProps={{ htmlInput: { maxLength: 60 } }} />
            <TextField label={t.comment} value={comment} onChange={(e) => setComment(e.target.value)} multiline minRows={3} slotProps={{ htmlInput: { maxLength: 1000 } }} />
            <Turnstile onToken={setToken} resetKey={resetKey} />
            {status && <Alert severity={status.severity}>{status.text}</Alert>}
            <Button type="submit" variant="contained" disabled={busy || status?.severity === "success"}>{t.send}</Button>
          </Stack>
        </Paper>
      )}

      {reviews === null ? <CircularProgress size={24} /> : loadError ? <Alert severity="warning">{loadError}</Alert> : reviews.length === 0 ? (
        <Typography variant="body2" sx={{ color: "var(--color-text-subtle)" }}>{t.noReviews}</Typography>
      ) : reviews.map((r) => (
        <Box key={r.id} sx={{ py: 1.25, borderTop: "1px solid var(--color-border)" }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
            <Typography sx={{ fontWeight: 700 }}>{r.author_name}</Typography>
            <Rating value={r.rating} readOnly size="small" />
            <Typography variant="caption" sx={{ color: "var(--color-text-subtle)" }}>{new Date(r.created_at).toLocaleDateString(lang === "en" ? "en-GB" : "vi-VN")}</Typography>
          </Stack>
          {r.comment && <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>{r.comment}</Typography>}
        </Box>
      ))}
    </Box>
  );
}
