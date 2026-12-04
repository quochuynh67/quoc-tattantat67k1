// Supabase cho Chợ quê (#16). RLS: supabase/market_listings_migration.sql (khách chỉ đọc tin đã duyệt, còn hạn).
import { supabase } from "../../lib/supabaseClient";
import { submitPublicForm } from "../../lib/publicForms";
import { compressImage } from "../phanAnh/reportApi";
import { isNotReady } from "../thuTuc/procedureApi";

/**
 * Đăng tin công khai TẮT cho tới khi #9 (kiểm duyệt + chống spam) xong và market_listing có trong submit-form.
 * Không bật cờ này trong PR nháp.
 */
export const MARKET_SUBMIT_ENABLED = false;

const COLS = "id, kind, category, title, description, price, price_unit, hamlet, photos, seller_name, phone, zalo, status, expires_at, created_at";
const must = ({ data, error }) => { if (error) throw error; return data; };

export async function loadListings() {
  try {
    return must(await supabase.from("market_listings").select(COLS).order("created_at", { ascending: false }).limit(500)) || [];
  } catch (err) {
    if (isNotReady(err)) return [];
    throw err;
  }
}

/** Ảnh nén phía client (≤ 1280px, JPEG) rồi tải lên bucket market-photos. */
export async function uploadListingPhoto(file) {
  const blob = await compressImage(file, 1280, 0.8);
  const path = `pending/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  must(await supabase.storage.from("market-photos").upload(path, blob, { contentType: "image/jpeg", upsert: false }));
  return supabase.storage.from("market-photos").getPublicUrl(path).data.publicUrl;
}

export async function submitListing(payload, token) {
  if (!MARKET_SUBMIT_ENABLED) throw new Error("Chưa mở đăng tin.");
  const { error } = await submitPublicForm("market_listing", payload, token);
  if (error) throw error;
}

// ── Admin (duyệt tin) ──
export const listAllListings = async () => must(await supabase.from("market_listings").select(COLS).order("created_at", { ascending: false }).limit(500)) || [];
export const reviewListing = async (id, status) =>
  must(await supabase.from("market_listings").update({ status, reviewed_at: new Date().toISOString() }).eq("id", id).select(COLS).single());
