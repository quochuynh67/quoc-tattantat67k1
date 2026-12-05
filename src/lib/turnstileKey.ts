// src/lib/turnstileKey.ts – Cloudflare Turnstile public site key, importable without supabase-js (#20).
export const TURNSTILE_SITE_KEY: string = import.meta.env.VITE_TURNSTILE_SITE_KEY || "";
