import DOMPurify from "dompurify";

// Khớp frame-src trong CSP (firebase.json)
const IFRAME_HOSTS = ["www.youtube.com", "drive.google.com", "www.google.com"];

const purifier = DOMPurify(window);
purifier.addHook("uponSanitizeElement", (node, data) => {
  if (data.tagName !== "iframe") return;
  let ok = false;
  try {
    const url = new URL((node as Element).getAttribute("src") || "");
    ok = url.protocol === "https:" && IFRAME_HOSTS.includes(url.hostname);
  } catch { /* src không hợp lệ */ }
  if (!ok) (node as Element).remove();
});
purifier.addHook("afterSanitizeAttributes", (node) => {
  if (node.getAttribute("target")) node.setAttribute("rel", "noopener noreferrer");
});

/** Làm sạch HTML do khách hoặc admin nhập trước khi render. */
export function sanitizeHtml(html: string): string {
  return purifier.sanitize(html || "", {
    ADD_TAGS: ["iframe"],
    ADD_ATTR: ["target", "allowfullscreen", "frameborder"],
    FORBID_TAGS: ["style", "form", "input", "button", "textarea", "select", "svg", "math"],
  });
}
