// src/utils/imageUrl.js – responsive, WebP/AVIF URLs for images stored in Supabase Storage.
// Supabase's image endpoint (/storage/v1/render/image/public/…) resizes on the fly and returns WebP/AVIF
// to browsers that accept it: a 2 MB PNG hero becomes ~80 KB at phone width.
// Images hosted elsewhere (external news sites…) are returned unchanged.

const OBJECT_PATH = "/storage/v1/object/public/";
const RENDER_PATH = "/storage/v1/render/image/public/";

/** Widths offered in srcset: phone 1x/2x, tablet, desktop. */
export const DEFAULT_WIDTHS = [400, 640, 828, 1200];

export function isSupabaseStorageUrl(url) {
  return typeof url === "string" && /^https:\/\/[a-z0-9-]+\.supabase\.co\//i.test(url) && url.includes(OBJECT_PATH);
}

/** Resized URL for one width; the original URL when it cannot be transformed (GIF keeps its animation). */
export function optimizedImageUrl(url, width, { quality = 70 } = {}) {
  if (!isSupabaseStorageUrl(url) || /\.gif(\?|$)/i.test(url) || !width) return url;
  const [base, query = ""] = url.replace(OBJECT_PATH, RENDER_PATH).split("?");
  const params = new URLSearchParams(query);
  params.set("width", String(Math.round(width)));
  params.set("quality", String(quality));
  params.set("resize", "contain"); // never crop: the page's CSS (object-fit) decides the framing
  return `${base}?${params.toString()}`;
}

/** srcSet string for <img>, or undefined when the URL cannot be transformed. */
export function imageSrcSet(url, widths = DEFAULT_WIDTHS, options) {
  if (optimizedImageUrl(url, widths[0], options) === url) return undefined;
  return widths.map((w) => `${optimizedImageUrl(url, w, options)} ${w}w`).join(", ");
}

/**
 * Props for an <img> (or MUI CardMedia with component="img").
 * @param {string} url original image URL
 * @param {string} sizes CSS sizes hint, e.g. "(min-width: 900px) 33vw, 100vw"
 * @param {{ width?: number, widths?: number[] }} [opts] width = fallback src width
 */
export function responsiveImageProps(url, sizes, { width = 828, widths = DEFAULT_WIDTHS } = {}) {
  if (!url) return { src: url };
  const srcSet = imageSrcSet(url, widths);
  return srcSet ? { src: optimizedImageUrl(url, width), srcSet, sizes } : { src: url };
}

/** Props for MUI CardMedia (component="img") in card grids: 1 column on phones, 2–3 on larger screens. */
export function cardImageProps(url) {
  const { src, srcSet, sizes } = responsiveImageProps(url, "(min-width: 900px) 33vw, (min-width: 600px) 50vw, 100vw", { width: 640, widths: [400, 640, 828] });
  return srcSet ? { image: src, srcSet, sizes } : { image: src };
}
