import { useEffect, useState } from "react";
import { getGuestPreviewUrl } from "../../lib/supabaseClient";

// Bucket khách là private: đổi URL đã lưu thành signed URL trước khi hiển thị (chỉ admin).
export function useGuestPreview(url) {
  const [state, setState] = useState({ url: null, src: null });
  useEffect(() => {
    let alive = true;
    if (!url) return undefined;
    getGuestPreviewUrl(url)
      .then((src) => { if (alive) setState({ url, src }); })
      .catch((e) => { console.error("Không tạo được link xem trước:", e); });
    return () => { alive = false; };
  }, [url]);
  return state.url === url ? state.src : null;
}

export function GuestImage({ url, alt = "", style }) {
  const src = useGuestPreview(url);
  if (!src) return null;
  return <img loading="lazy" decoding="async" src={src} alt={alt} style={style} />;
}

export function GuestVideo({ url, posterUrl, style }) {
  const src = useGuestPreview(url);
  const poster = useGuestPreview(posterUrl);
  if (!src) return null;
  return <video src={src} controls playsInline poster={poster || undefined} style={style} />;
}
