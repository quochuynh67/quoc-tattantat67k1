// src/utils/imageToWebp.js – shrink & re-encode photos to WebP in the browser before upload.
// A 4 MB phone photo becomes ~150–300 KB, so every later visitor on slow 4G downloads far less.
// Falls back to the original file whenever conversion is impossible or not worth it.

const SKIP_TYPES = new Set(["image/gif", "image/svg+xml", "image/webp"]); // animation / vector / already WebP

/** Scale (w, h) down so the longest side is at most `maxSide`, keeping the aspect ratio. */
export function fitWithin(width, height, maxSide) {
  if (!width || !height) return { width: 0, height: 0 };
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** "Ảnh chụp.JPG" → "Ảnh chụp.webp" */
export function webpName(name) {
  const base = String(name || "image").replace(/\.[^./\\]+$/, "");
  return `${base || "image"}.webp`;
}

export function shouldConvert(file) {
  return Boolean(file && typeof file.type === "string" && file.type.startsWith("image/") && !SKIP_TYPES.has(file.type));
}

/**
 * @param {File} file
 * @param {{ maxSide?: number, quality?: number }} [options]
 * @returns {Promise<File>} a .webp File, or the original file if conversion fails or is larger
 */
export async function imageToWebp(file, { maxSide = 1600, quality = 0.8 } = {}) {
  if (!shouldConvert(file) || typeof createImageBitmap !== "function" || typeof document === "undefined") return file;
  try {
    const bitmap = await createImageBitmap(file); // throws on formats the browser cannot decode (e.g. HEIC on Chrome)
    const { width, height } = fitWithin(bitmap.width, bitmap.height, maxSide);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d").drawImage(bitmap, 0, 0, width, height);
    bitmap.close?.();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", quality));
    // Safari < 14 returns PNG for unsupported types: only keep a real, smaller WebP
    if (!blob || blob.type !== "image/webp" || blob.size >= file.size) return file;
    return new File([blob], webpName(file.name), { type: "image/webp", lastModified: Date.now() });
  } catch {
    return file;
  }
}
