// "Bài liên quan": các bài mới nhất cùng mục, trừ bài đang xem. Ẩn hẳn khi không có bài nào hoặc tải lỗi
// (đây là phần phụ, không chặn người đọc bằng hộp lỗi).
import React, { useEffect, useState } from "react";
import { Box } from "@mui/material";
import { SectionHeader, LoadingSkeleton } from "../ui";
import PostCard from "./PostCard";
import { getSectionItems, getSectionItemsSync } from "../../lib/phuTanApi";
import { pickRelated } from "../../features/posts/postLogic";
import { postPath } from "../../lib/postUrl";

export default function RelatedPosts({ section, currentId, limit = 3 }) {
  const [items, setItems] = useState(() => (section ? getSectionItemsSync(section) : null));

  useEffect(() => {
    if (!section) return undefined;
    let alive = true;
    getSectionItems(section).then((data) => { if (alive) setItems(data); });
    return () => { alive = false; };
  }, [section]);

  if (!section) return null;
  const related = items ? pickRelated(items, currentId, limit) : null;
  if (related && related.length === 0) return null;

  return (
    <Box component="section" aria-labelledby="bai-lien-quan" sx={{ mt: 5 }}>
      <SectionHeader id="bai-lien-quan" title="Bài liên quan" />
      {!related ? (
        <LoadingSkeleton rows={limit} height={96} label="Đang tải bài liên quan" />
      ) : (
        <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", md: `repeat(${Math.min(limit, related.length)}, minmax(0, 1fr))` } }}>
          {related.map((item) => (
            <PostCard key={item.id} item={item} to={postPath(item)} compact headingLevel="h3" />
          ))}
        </Box>
      )}
    </Box>
  );
}
