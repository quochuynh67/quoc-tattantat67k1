// Widget Cloudflare Turnstile; không render gì khi chưa có VITE_TURNSTILE_SITE_KEY.
import React, { useEffect, useRef } from "react";
import { TURNSTILE_SITE_KEY } from "../lib/turnstileKey";

let scriptPromise;
const loadScript = () => {
  scriptPromise ||= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = () => resolve(window.turnstile);
    s.onerror = () => { scriptPromise = undefined; reject(new Error("turnstile")); };
    document.head.appendChild(s);
  });
  return scriptPromise;
};

// Token chỉ dùng một lần: tăng resetKey sau mỗi lần gửi để lấy token mới.
export default function Turnstile({ onToken, resetKey = 0 }) {
  const ref = useRef(null);
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return;
    let id;
    let cancelled = false;
    onTokenRef.current("");
    loadScript().then((turnstile) => {
      if (cancelled || !ref.current) return;
      id = turnstile.render(ref.current, {
        sitekey: TURNSTILE_SITE_KEY,
        callback: (token) => onTokenRef.current(token),
        "expired-callback": () => onTokenRef.current(""),
        "error-callback": () => onTokenRef.current(""),
      });
    }).catch(() => {});
    return () => {
      cancelled = true;
      if (id !== undefined) window.turnstile?.remove(id);
    };
  }, [resetKey]);

  return TURNSTILE_SITE_KEY ? <div ref={ref} /> : null;
}
