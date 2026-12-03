// src/lib/heroCache.ts – localStorage copy of the hero block, readable without supabase-js (#20).
export const HERO_LS_KEY = "phutan_hero_v1";
export const HERO_LS_TTL = 30 * 60 * 1000; // 30 min

export function getHeroSync(): any | null {
  try {
    const raw = localStorage.getItem(HERO_LS_KEY);
    if (!raw) return null;
    const { data, ts } = JSON.parse(raw);
    if (Date.now() - ts > HERO_LS_TTL) return null;
    return data;
  } catch {
    return null;
  }
}
