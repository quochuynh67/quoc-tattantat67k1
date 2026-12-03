// src/utils/decorativeFonts.js – script fonts used by the wish / menu generators (~150 KB).
// Loaded on demand by the components that use them instead of on every page from index.html.
export const DECORATIVE_FONTS_URL =
  "https://fonts.googleapis.com/css2?family=Great+Vibes&family=Dancing+Script:wght@400;600;700&family=Satisfy&family=Pinyon+Script&family=Pacifico&display=swap";

export function loadDecorativeFonts() {
  if (typeof document === "undefined") return;
  if (document.querySelector(`link[data-decorative-fonts]`)) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = DECORATIVE_FONTS_URL;
  link.dataset.decorativeFonts = "true";
  document.head.appendChild(link);
}
