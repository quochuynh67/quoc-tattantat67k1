// src/pages/DetailPage.jsx
import React, { useEffect, useState } from "react";
import { useParams, Link as RouterLink } from "react-router-dom";
import { Box, Card, CardContent, CardMedia, Typography, Button } from "@mui/material";
import { supabase } from "../lib/supabaseClient";
import { CONTENT_ITEM_PUBLIC_COLUMNS } from "../lib/phuTanApi";
import { sanitizeHtml } from "../lib/sanitizeHtml";
import ReportButton from "../components/ReportButton";
import { DetailSkeleton } from "../components/CardSkeleton";
import { cardImageProps } from "../utils/imageUrl";

export default function DetailPage() {
  const { id } = useParams();
  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPost = async () => {
      const { data, error } = await supabase
        .from('content_items')
        .select(CONTENT_ITEM_PUBLIC_COLUMNS)
        .eq('id', id)
        .maybeSingle();
      if (error || !data) {
        console.error(error || 'Item not found');
        setItem(null);
      } else {
        setItem(data);
      }
      setLoading(false);
    };
    fetchPost();
  }, [id]);

  if (loading) return <DetailSkeleton />;

  if (!item) {
    return (
      <Box sx={{ p: 4 }}>
        <Typography variant="h5" color="text.secondary">
          Không tìm thấy mục với ID {id}
        </Typography>
        <Button component={RouterLink} to="/" variant="contained" sx={{ mt: 2 }}>
          Quay lại danh sách
        </Button>
      </Box>
    );
  }

  const getTitle = () => item.title || item.name || "Chi tiết";
  const getExcerpt = () => item.excerpt || "";
  const getDescription = () => item.description || "";
  const getContent = () => item.content || "";

  return (
    <Box sx={{ p: 4, display: "flex", justifyContent: "center" }}>
      <Card sx={{ maxWidth: 600 }}>
        {item.image && (
          <CardMedia component="img" {...cardImageProps(item.image)} sizes="(min-width: 640px) 600px, 100vw" alt={getTitle()} />
        )}
        <CardContent>
          {item.severity && (
            <Box sx={{ mb: 1.5 }}>
              {item.severity === "urgent" && <span className="severity-badge urgent">Khẩn cấp</span>}
              {item.severity === "warning" && <span className="severity-badge warning">Quan trọng</span>}
              {item.severity === "normal" && <span className="severity-badge normal">Bình thường</span>}
            </Box>
          )}
          <Typography variant="h4" gutterBottom>
            {getTitle()}
          </Typography>
          {getExcerpt() && !getDescription() && (
            <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
              {getExcerpt()}
            </Typography>
          )}
          {getDescription() && (
            <Box className="quill-content" sx={{ mb: 2, color: "text.secondary" }} dangerouslySetInnerHTML={{ __html: sanitizeHtml(getDescription()) }} />
          )}
          {getContent() && getContent() !== getDescription() && (
            <Box className="quill-content" sx={{ mb: 2 }} dangerouslySetInnerHTML={{ __html: sanitizeHtml(getContent()) }} />
          )}
          <Button component={RouterLink} to="/" variant="contained">
            Quay lại
          </Button>
          <ReportButton contentType="post" contentId={item.id} />
        </CardContent>
      </Card>
    </Box>
  );
}
