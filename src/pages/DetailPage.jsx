// src/pages/DetailPage.jsx – /detail/:id: chi tiết một bài (không có vlog). Dùng chung PostArticle với /post-detail/:id.
import React, { useEffect, useState } from "react";
import { useParams, Link as RouterLink } from "react-router-dom";
import { Container } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { fetchPostById } from "../lib/phuTanApi";
import { DetailSkeleton } from "../components/CardSkeleton";
import { AppButton, EmptyState, ErrorState } from "../components/ui";
import PostArticle from "../components/posts/PostArticle";
import RelatedPosts from "../components/posts/RelatedPosts";

export default function DetailPage() {
  const { id } = useParams();
  const [state, setState] = useState({ status: "loading", post: null });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let alive = true;
    setState({ status: "loading", post: null });
    fetchPostById(id)
      .then((post) => { if (alive) setState({ status: post ? "ready" : "notfound", post }); })
      .catch((err) => {
        console.error("DetailPage:", err);
        if (alive) setState({ status: "error", post: null });
      });
    return () => { alive = false; };
  }, [id, reloadKey]);

  if (state.status === "loading") return <DetailSkeleton />;

  return (
    <div className="list-page">
      <Container maxWidth={false} sx={{ maxWidth: 800, px: { xs: 2, sm: 3 } }}>
        <AppButton component={RouterLink} to="/" startIcon={<ArrowBackIcon />} sx={{ mb: 1, ml: -1, color: "var(--color-primary)" }}>
          Trang chủ
        </AppButton>
        {state.status === "error" && (
          <ErrorState message="Không tải được bài viết. Bạn kiểm tra mạng rồi bấm Thử lại." onRetry={() => setReloadKey((k) => k + 1)} />
        )}
        {state.status === "notfound" && (
          <EmptyState compact={false} icon="🔎" title="Không tìm thấy bài viết"
            description="Bài có thể đã bị gỡ hoặc đường dẫn không đúng."
            action={<AppButton component={RouterLink} to="/" variant="contained">Về trang chủ</AppButton>} />
        )}
        {state.status === "ready" && (
          <>
            <PostArticle post={state.post} />
            <RelatedPosts section={state.post.section} currentId={state.post.id} />
          </>
        )}
      </Container>
    </div>
  );
}
