// src/lib/supabaseClient.ts – singleton Supabase client
import { createClient } from "@supabase/supabase-js";
import { hlsPlaylistPaths, rewriteHlsPlaylist } from './hlsPlaylist.js';
// Chỉ cần lúc tải ảnh lên: nạp động để không nằm trong JS ban đầu của mọi trang
const imageToWebp = async (file: File): Promise<File> => (await import("../utils/imageToWebp.js")).imageToWebp(file);

export const SUPABASE_URL =
  (import.meta.env.VITE_SUPABASE_URL as string) || "";
export const SUPABASE_ANON_KEY =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string) || "";

const isProbablyJwt = (value: string) => value.split(".").length === 3;

export const isSupabaseConfigured =
  SUPABASE_URL.startsWith("https://") && isProbablyJwt(SUPABASE_ANON_KEY);

export const supabase = createClient(
  SUPABASE_URL || "https://example.supabase.co",
  SUPABASE_ANON_KEY || "missing.supabase.anon-key"
);

export default supabase;

// Section helper functions
export const createSection = async (section) => {
  const { data, error } = await supabase
    .from('content_sections')
    .insert(section)
    .select()
    .single();
  if (error) throw error;
  return data;
};

// Admin: fetch all sections including hidden ones
export const getSectionsAll = async () => {
  const { data, error } = await supabase
    .from('content_sections').select('*')
    .order('sort_order', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: true });
  if (!error) return data;
  // sort_order column may not exist yet — fall back to created_at only
  const { data: d2, error: e2 } = await supabase
    .from('content_sections').select('*')
    .order('created_at', { ascending: true });
  if (e2) throw e2;
  return d2;
};

// Public: only fetch sections that are not hidden
export const getSections = async () => {
  const { data, error } = await supabase
    .from('content_sections').select('*')
    .neq('hide', true)
    .order('sort_order', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: true });
  if (!error) return data;
  // sort_order column may not exist yet — fall back to created_at only
  const { data: d2, error: e2 } = await supabase
    .from('content_sections').select('*')
    .neq('hide', true)
    .order('created_at', { ascending: true });
  if (e2) throw e2;
  return d2;
};

export const updateSectionOrder = async (updates: { id: string; sort_order: number }[]) => {
  await Promise.all(
    updates.map(({ id, sort_order }) =>
      supabase.from('content_sections').update({ sort_order }).eq('id', id)
    )
  );
};

export const toggleSectionHide = async (id: string, hide: boolean) => {
  const { data, error } = await supabase
    .from('content_sections')
    .update({ hide })
    .eq('id', id);
  if (error) throw error;
  return data;
};


export const deleteSection = async (id) => {
  const { data, error } = await supabase.from('content_sections').delete().eq('id', id);
  if (error) throw error;
  return data;
};

export const updateSection = async (id, updates) => {
  const { data, error } = await supabase.from('content_sections').update(updates).eq('id', id);
  if (error) throw error;
  return data;
};


// ── AI Agents ─────────────────────────────────────────────────────────────────
// Table schema: id (bigint), agent_key (text, unique), payload (jsonb), content_section_id (FK→content_sections), created_at, updated_at

export const getAiAgents = async () => {
  const { data, error } = await supabase
    .from('ai_agents')
    .select('*, content_sections(id, title, slug)')
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data ?? [];
};

// Returns full row — for admin use
export const getAiAgentRowBySectionId = async (sectionId: string) => {
  if (!sectionId) return null;
  const { data, error } = await supabase
    .from('ai_agents')
    .select('*')
    .eq('content_section_id', sectionId)
    .maybeSingle();
  if (error || !data) return null;
  return data;
};

// Returns the payload object only — for AgentChat use
export const getAiAgentBySectionId = async (sectionId: string) => {
  const row = await getAiAgentRowBySectionId(sectionId);
  return row ? (row.payload ?? null) : null;
};

// Used by AgentChat — two-step lookup (slug → section id → agent payload)
export const getAiAgentBySlug = async (slug: string) => {
  if (!slug) return null;
  const { data: sec } = await supabase
    .from('content_sections')
    .select('id')
    .eq('slug', slug)
    .maybeSingle();
  if (!sec) return null;
  return getAiAgentBySectionId(sec.id);
};

export const upsertAiAgent = async (agentData: {
  id?: number;
  content_section_id: string;
  value: { name: string; greeting: string; color: string; emoji: string };
}) => {
  if (agentData.id) {
    const { data, error } = await supabase
      .from('ai_agents')
      .update({
        content_section_id: agentData.content_section_id,
        payload: agentData.value,
        updated_at: new Date().toISOString(),
      })
      .eq('id', agentData.id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  const { data, error } = await supabase
    .from('ai_agents')
    .insert({
      agent_key: agentData.content_section_id,
      content_section_id: agentData.content_section_id,
      payload: agentData.value,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
};

export const deleteAiAgent = async (id: string) => {
  const { error } = await supabase.from('ai_agents').delete().eq('id', id);
  if (error) throw error;
};

// Post helper functions (now using content_items)
// Phải truyền columns: uploader_phone chỉ admin đọc được, qua getAdminPosts / getAdminVlogs
export const getPostsBySection = async (sectionSlug, columns) => {
  const query = sectionSlug
    ? supabase.from('content_items').select(columns).eq('section_slug', sectionSlug)
    : supabase.from('content_items').select(columns);
  const { data, error } = await query;
  if (error) throw error;
  return data;
};

// Chỉ admin: đủ cột kể cả uploader_phone (RPC security definer, kiểm is_admin())
export const getAdminPosts = async () => {
  const { data, error } = await supabase
    .rpc('admin_content_items')
    .select('*')
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return data || [];
};

export const getAdminVlogs = async () => {
  const { data, error } = await supabase
    .rpc('admin_vlog_reviews')
    .select('*, vlog_locations(*)')
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return data || [];
};

export const createPost = async (post) => {
  // post should contain title, content, section_slug, etc.
  const { data, error } = await supabase.from('content_items').insert(post);
  if (error) throw error;
  return data;
};

export const updatePost = async (id, updates) => {
  // Use upsert to replace the entire row (PUT semantics)
  // updates không được chứa uploader_phone: upsert đọc EXCLUDED.uploader_phone cần quyền SELECT
  // cột mà authenticated không có (42501). Đổi SĐT thì dùng .update().
  const payload = { id, ...updates };
  const { data, error } = await supabase
    .from('content_items')
    .upsert([payload], { returning: 'representation', onConflict: 'id' })
    .select('id')
    .maybeSingle();
  if (error) {
    if (error.code === 'PGRST116') {
      // No row found (unlikely with upsert)
      return null;
    }
    throw error;
  }
  return data;
};

export const deletePost = async (id) => {
  const { data, error } = await supabase.from('content_items').delete().eq('id', id);
  if (error) throw error;
  return data;
};

export const getVlogByPost = async (postId) => {
  const { data, error } = await supabase
    .rpc('admin_vlog_reviews')
    .select('*, vlog_locations(*)')
    .eq('content_item_id', postId)
    .maybeSingle();
  if (error) {
    // If no vlog exists, Supabase returns a 406 error which we treat as null
    if (error.code === 'PGRST116' || error.status === 406) {
      return null;
    }
    throw error;
  }
  return data;
};



// ── Vlog Categories ───────────────────────────────────────────────────────────

export const getVlogCategories = async () => {
  const { data, error } = await supabase
    .from('vlog_categories')
    .select('*')
    .order('display_order', { ascending: true });
  if (error) throw error;
  return data || [];
};

export const createVlogCategory = async (category: { slug: string; name: string; color: string; description?: string; display_order?: number }) => {
  const { data, error } = await supabase
    .from('vlog_categories')
    .insert(category)
    .select()
    .single();
  if (error) throw error;
  return data;
};

export const updateVlogCategory = async (id: number, updates: Partial<{ slug: string; name: string; color: string; description: string; display_order: number }>) => {
  const { data, error } = await supabase
    .from('vlog_categories')
    .update(updates)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
};

export const deleteVlogCategory = async (id: number) => {
  const { data, error } = await supabase
    .from('vlog_categories')
    .delete()
    .eq('id', id);
  if (error) throw error;
  return data;
};

// Vlog helper functions
export const getVlogs = async (columns) => {
  const { data, error } = await supabase
    .from('vlog_reviews')
    .select(columns)
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return data || [];
};

export const createVlog = async (vlog, locations = []) => {
  const { data, error } = await supabase
    .from('vlog_reviews')
    .insert(vlog)
    .select('id')
    .single();
  if (error) throw error;

  if (locations.length > 0 && data) {
    // Strip time_seconds, latitude, longitude and prepare format
    const locationsWithVlogId = locations.map((loc) => ({
      vlog_review_id: data.id,
      time_seconds: Number(loc.time_seconds) || 0,
      name: loc.name || "",
      note: loc.note || null,
      image_url: loc.image_url || null,
      latitude: loc.latitude !== "" && loc.latitude !== null ? Number(loc.latitude) : null,
      longitude: loc.longitude !== "" && loc.longitude !== null ? Number(loc.longitude) : null,
    }));
    const { error: locError } = await supabase
      .from('vlog_locations')
      .insert(locationsWithVlogId);
    if (locError) throw locError;
  }

  return data;
};

export const updateVlog = async (id, updates, locations = []) => {
  // Use upsert to replace the entire vlog row (PUT semantics)
  // updates không được chứa uploader_phone (xem updatePost)
  const payload = { id, ...updates };
  const { data, error } = await supabase
    .from('vlog_reviews')
    .upsert([payload], { returning: 'representation', onConflict: 'id' })
    .select('id')
    .maybeSingle();
  if (error) {
    if (error.code === 'PGRST116') {
      // No row found; treat as null
      return null;
    }
    throw error;
  }

  // Replace locations: delete existing then insert new ones
  const { error: deleteError } = await supabase
    .from('vlog_locations')
    .delete()
    .eq('vlog_review_id', id);
  if (deleteError) throw deleteError;

  if (locations.length > 0) {
    const locationsWithVlogId = locations.map((loc) => ({
      vlog_review_id: id,
      time_seconds: Number(loc.time_seconds) || 0,
      name: loc.name || "",
      note: loc.note || null,
      image_url: loc.image_url || null,
      latitude: loc.latitude !== "" && loc.latitude !== null ? Number(loc.latitude) : null,
      longitude: loc.longitude !== "" && loc.longitude !== null ? Number(loc.longitude) : null,
    }));
    const { error: locError } = await supabase
      .from('vlog_locations')
      .insert(locationsWithVlogId);
    if (locError) throw locError;
  }

  return data;
};

export const deleteVlog = async (id) => {
  const { data, error } = await supabase
    .from('vlog_reviews')
    .delete()
    .eq('id', id);
  if (error) throw error;
  return data;
};

export const uploadVlogFile = async (file) => {
  // Reuse existing uploadVideoForVlog logic to upload video files for Vlogs
  return await uploadVideoForVlog(file);
};

export const uploadPostVideo = async (file) => {
  // Alias for uploading post related videos, reuse existing logic
  return await uploadVideoForVlog(file);
};

// Existing uploadVideoForVlog function
export const uploadVideoForVlog = async (file) => {
  // Ensure bucket exists (vlogs-posts) and upload to 'videos' folder
  try {
    await supabase.storage.createBucket('vlogs-posts', { public: true });
  } catch (e) {
    // ignore if bucket already exists
  }
  const fileExt = file.name.split('.').pop();
  const fileName = `${Math.random().toString(36).substring(2)}-${Date.now()}.${fileExt}`;
  const filePath = `videos/${fileName}`;
  const { data, error } = await supabase.storage.from('vlogs-posts').upload(filePath, file);
  if (error) throw error;
  const { data: publicUrlData } = supabase.storage.from('vlogs-posts').getPublicUrl(filePath);
  return publicUrlData.publicUrl;
};

export const uploadPostImage = async (file) => {
  file = await imageToWebp(file);
  try {
    await supabase.storage.createBucket('vlogs-posts', { public: true });
  } catch (e) {
    // ignore if already exists
  }
  const fileExt = file.name.split('.').pop();
  const fileName = `${Math.random().toString(36).substring(2)}-${Date.now()}.${fileExt}`;
  const filePath = `images/posts/${fileName}`;
  const { error } = await supabase.storage.from('vlogs-posts').upload(filePath, file);
  if (error) throw error;
  const { data: publicUrlData } = supabase.storage.from('vlogs-posts').getPublicUrl(filePath);
  return publicUrlData.publicUrl;
};

export const uploadGalaxyImage = async (file) => {
  file = await imageToWebp(file);
  const fileExt = file.name.split('.').pop();
  const fileName = `${Math.random().toString(36).substring(2)}-${Date.now()}.${fileExt}`;
  const filePath = `images/${fileName}`;
  const { error } = await supabase.storage.from('galaxy-feature-assets').upload(filePath, file);
  if (error) throw error;
  const { data: signed, error: signError } = await supabase.storage.from('galaxy-feature-assets').createSignedUrl(filePath, 3600);
  if (signError) throw signError;
  return signed.signedUrl;
};

const GALAXY_BUCKET = "galaxy-feature-assets";
export const galaxyAssetRef = (path: string) => `supabase://${GALAXY_BUCKET}/${path}`;
export const galaxyAssetPath = (value?: string | null): string | null => {
  if (!value) return null;
  const marker = `supabase://${GALAXY_BUCKET}/`;
  if (value.startsWith(marker)) return value.slice(marker.length);
  const match = value.match(new RegExp(`/object/(?:public|sign)/${GALAXY_BUCKET}/([^?]+)`));
  return match ? decodeURIComponent(match[1]) : null;
};
export const resolveGalaxyAssetUrl = async (value?: string | null): Promise<string> => {
  const path = galaxyAssetPath(value);
  if (!path) return value || "";
  const { data, error } = await supabase.storage.from(GALAXY_BUCKET).createSignedUrl(path, 3600);
  if (error) throw error;
  return data.signedUrl;
};

export const uploadGalaxyTimelineImage = async (file) => {
  file = await imageToWebp(file);
  const fileExt = file.name.split('.').pop();
  const fileName = `${Math.random().toString(36).substring(2)}-${Date.now()}.${fileExt}`;
  const filePath = `timeline/${fileName}`;
  const { error } = await supabase.storage.from('galaxy-feature-assets').upload(filePath, file);
  if (error) throw error;
  const { data: signed, error: signError } = await supabase.storage.from('galaxy-feature-assets').createSignedUrl(filePath, 3600);
  if (signError) throw signError;
  return signed.signedUrl;
};

export const uploadTimelineImage = async (file) => {
  file = await imageToWebp(file);
  try {
    await supabase.storage.createBucket('vlogs-posts', { public: true });
  } catch (e) {
    // ignore if bucket already exists
  }
  const fileExt = file.name.split('.').pop();
  const fileName = `${Math.random().toString(36).substring(2)}-${Date.now()}.${fileExt}`;
  const filePath = `images/timeline-stages/${fileName}`;
  const { data, error } = await supabase.storage.from('vlogs-posts').upload(filePath, file);
  if (error) throw error;
  const { data: publicUrlData } = supabase.storage.from('vlogs-posts').getPublicUrl(filePath);
  return publicUrlData.publicUrl;
};

// ── Guest bucket upload functions (vlogs-posts-guest) ───────────────────────
// Guests upload to a separate bucket to avoid RLS restrictions on vlogs-posts.
// When admin approves, files are moved to the main bucket via moveGuestFileToMain.
// Bucket private (guest_bucket_private_migration.sql): URL public trả về chỉ để định danh file,
// admin xem bằng getGuestPreviewUrl.

const GUEST_BUCKET = 'vlogs-posts-guest';
const MAIN_BUCKET = 'vlogs-posts';

// Khớp giới hạn bucket trong supabase/public_forms_guard_migration.sql
const GUEST_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif'];
const MAX_GUEST_IMAGE_BYTES = 5 * 1024 * 1024;

const assertGuestImage = (file: File) => {
  if (!GUEST_IMAGE_TYPES.includes(file.type)) throw new Error('Chỉ nhận ảnh JPG, PNG, WebP, GIF hoặc HEIC.');
  if (file.size > MAX_GUEST_IMAGE_BYTES) throw new Error('Ảnh vượt quá 5MB.');
};

const extractGuestPath = (url: string): string | null => {
  const marker = `/storage/v1/object/public/${GUEST_BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(url.slice(idx + marker.length).split('?')[0]);
};

// Recursively list all file paths under a folder in a bucket
const listAllFilesInFolder = async (bucket: string, folderPath: string): Promise<string[]> => {
  const { data, error } = await supabase.storage.from(bucket).list(folderPath, { limit: 1000 });
  if (error || !data) return [];
  const files: string[] = [];
  for (const item of data) {
    const itemPath = `${folderPath}/${item.name}`;
    if (item.id === null) {
      // subfolder — recurse
      const sub = await listAllFilesInFolder(bucket, itemPath);
      files.push(...sub);
    } else {
      files.push(itemPath);
    }
  }
  return files;
};

// Extract hls-xxx root folder path from an m3u8 URL path
const hlsFolderPath = (guestPath: string): string | null => {
  const parts = guestPath.split('/');
  const idx = parts.findIndex(p => p.startsWith('hls-'));
  if (idx === -1) return null;
  return parts.slice(0, idx + 1).join('/');
};

export const deleteGuestFile = async (guestUrl: string): Promise<void> => {
  const guestPath = extractGuestPath(guestUrl);
  if (!guestPath) return;

  // For HLS, delete the entire hls-xxx folder including all .ts segments
  if (guestPath.endsWith('.m3u8')) {
    const folder = hlsFolderPath(guestPath);
    if (folder) {
      const allFiles = await listAllFilesInFolder(GUEST_BUCKET, folder);
      if (allFiles.length > 0) {
        await supabase.storage.from(GUEST_BUCKET).remove(allFiles);
      }
      return;
    }
  }

  await supabase.storage.from(GUEST_BUCKET).remove([guestPath]);
};

export const moveGuestFileToMain = async (guestUrl: string): Promise<string> => {
  const guestPath = extractGuestPath(guestUrl);
  if (!guestPath) return guestUrl; // not a guest bucket URL

  // HLS: move the entire hls-xxx folder (m3u8 + all .ts segments)
  if (guestPath.endsWith('.m3u8')) {
    const folder = hlsFolderPath(guestPath);
    if (folder) {
      const allFiles = await listAllFilesInFolder(GUEST_BUCKET, folder);

      // Move files in chunks of 5 to avoid overwhelming the connection
      const chunkSize = 5;
      for (let i = 0; i < allFiles.length; i += chunkSize) {
        await Promise.all(allFiles.slice(i, i + chunkSize).map(async (filePath) => {
          const { data: blob, error: dlErr } = await supabase.storage.from(GUEST_BUCKET).download(filePath);
          if (dlErr) throw new Error(`Download HLS segment failed: ${dlErr.message}`);
          const { error: ulErr } = await supabase.storage.from(MAIN_BUCKET).upload(filePath, blob, { upsert: true });
          if (ulErr) throw new Error(`Upload HLS segment failed: ${ulErr.message}`);
        }));
      }

      // Delete entire folder from guest bucket
      if (allFiles.length > 0) {
        await supabase.storage.from(GUEST_BUCKET).remove(allFiles);
      }

      const { data: urlData } = supabase.storage.from(MAIN_BUCKET).getPublicUrl(guestPath);
      return urlData.publicUrl;
    }
  }

  // Single file: download → upload to correct folder → delete from guest
  const { data: blob, error: downloadErr } = await supabase.storage.from(GUEST_BUCKET).download(guestPath);
  if (downloadErr) throw new Error(`Download guest file failed: ${downloadErr.message}`);

  const { error: uploadErr } = await supabase.storage.from(MAIN_BUCKET).upload(guestPath, blob, { upsert: true });
  if (uploadErr) throw new Error(`Upload to main bucket failed: ${uploadErr.message}`);

  const { data: publicUrlData } = supabase.storage.from(MAIN_BUCKET).getPublicUrl(guestPath);

  await supabase.storage.from(GUEST_BUCKET).remove([guestPath]);

  return publicUrlData.publicUrl;
};

// ── Xem trước file khách (bucket private) ──────────────────────────────────
// Bucket khách là private: URL public lưu trong bài chỉ còn là định danh. Admin xem trước
// bằng signed URL. HLS: playlist trỏ tới .ts bằng đường dẫn tương đối, mà mỗi file cần
// token riêng, nên tạo playlist tạm trong previews/ với từng đoạn là signed URL rồi ký nó.
// Không dùng blob: vì Safari không phát playlist HLS từ blob URL.
const GUEST_PREVIEW_TTL = 3600;
const GUEST_PREVIEW_FOLDER = 'previews';

const signGuestPaths = async (paths: string[]): Promise<Map<string, string>> => {
  const { data, error } = await supabase.storage.from(GUEST_BUCKET).createSignedUrls(paths, GUEST_PREVIEW_TTL);
  if (error) throw error;
  const map = new Map<string, string>();
  (data || []).forEach((d) => { if (d.signedUrl && d.path) map.set(d.path, d.signedUrl); });
  return map;
};

// Xóa playlist tạm đã hết hạn (cũ hơn TTL)
const cleanupGuestPreviews = async () => {
  const { data } = await supabase.storage.from(GUEST_BUCKET).list(GUEST_PREVIEW_FOLDER, { limit: 1000 });
  const cutoff = Date.now() - GUEST_PREVIEW_TTL * 1000;
  const old = (data || [])
    .filter((f) => f.id && new Date(f.created_at).getTime() < cutoff)
    .map((f) => `${GUEST_PREVIEW_FOLDER}/${f.name}`);
  if (old.length > 0) await supabase.storage.from(GUEST_BUCKET).remove(old);
};

const signGuestHlsPlaylist = async (playlistPath: string): Promise<string> => {
  const { data: blob, error } = await supabase.storage.from(GUEST_BUCKET).download(playlistPath);
  if (error) throw error;
  const text = await blob.text();
  const paths = hlsPlaylistPaths(text, playlistPath, extractGuestPath);
  const signed = paths.length > 0 ? await signGuestPaths([...new Set(paths)]) : new Map();
  const previewPath = `${GUEST_PREVIEW_FOLDER}/${Date.now()}-${Math.random().toString(36).slice(2)}.m3u8`;
  const { error: upErr } = await supabase.storage.from(GUEST_BUCKET).upload(
    previewPath,
    new Blob([rewriteHlsPlaylist(text, playlistPath, signed, extractGuestPath)], { type: 'application/vnd.apple.mpegurl' }),
    { contentType: 'application/vnd.apple.mpegurl' }
  );
  if (upErr) throw upErr;
  cleanupGuestPreviews().catch(() => {});
  return (await signGuestPaths([previewPath])).get(previewPath) || '';
};

// Chỉ admin: URL xem được của một file khách. URL không thuộc bucket khách trả nguyên.
export const getGuestPreviewUrl = async (guestUrl?: string | null): Promise<string | null> => {
  if (!guestUrl) return null;
  const path = extractGuestPath(guestUrl);
  if (!path) return guestUrl;
  if (path.endsWith('.m3u8')) return signGuestHlsPlaylist(path);
  return (await signGuestPaths([path])).get(path) || null;
};

export const uploadGuestVlogFile = async (file) => {
  const fileExt = file.name.split('.').pop();
  const fileName = `${Math.random().toString(36).substring(2)}-${Date.now()}.${fileExt}`;
  const filePath = `videos/${fileName}`;
  const { error } = await supabase.storage.from(GUEST_BUCKET).upload(filePath, file);
  if (error) throw error;
  const { data: publicUrlData } = supabase.storage.from(GUEST_BUCKET).getPublicUrl(filePath);
  return publicUrlData.publicUrl;
};

export const uploadGuestPostImage = async (file) => {
  // Nén trước khi kiểm: ảnh điện thoại 7MB thành WebP vài trăm KB vẫn được nhận
  file = await imageToWebp(file);
  assertGuestImage(file);
  const fileExt = file.name.split('.').pop();
  const fileName = `${Math.random().toString(36).substring(2)}-${Date.now()}.${fileExt}`;
  const filePath = `images/posts/${fileName}`;
  const { error } = await supabase.storage.from(GUEST_BUCKET).upload(filePath, file);
  if (error) throw error;
  const { data: publicUrlData } = supabase.storage.from(GUEST_BUCKET).getPublicUrl(filePath);
  return publicUrlData.publicUrl;
};

export const uploadGuestPosterImage = async (file) => {
  // Nén trước khi kiểm: ảnh điện thoại 7MB thành WebP vài trăm KB vẫn được nhận
  file = await imageToWebp(file);
  assertGuestImage(file);
  const fileExt = file.name.split('.').pop();
  const fileName = `${Math.random().toString(36).substring(2)}-${Date.now()}.${fileExt}`;
  const filePath = `images/posters/${fileName}`;
  const { error } = await supabase.storage.from(GUEST_BUCKET).upload(filePath, file);
  if (error) throw error;
  const { data: publicUrlData } = supabase.storage.from(GUEST_BUCKET).getPublicUrl(filePath);
  return publicUrlData.publicUrl;
};

export const uploadGuestTimelineImage = async (file) => {
  // Nén trước khi kiểm: ảnh điện thoại 7MB thành WebP vài trăm KB vẫn được nhận
  file = await imageToWebp(file);
  assertGuestImage(file);
  const fileExt = file.name.split('.').pop();
  const fileName = `${Math.random().toString(36).substring(2)}-${Date.now()}.${fileExt}`;
  const filePath = `images/timeline-stages/${fileName}`;
  const { error } = await supabase.storage.from(GUEST_BUCKET).upload(filePath, file);
  if (error) throw error;
  const { data: publicUrlData } = supabase.storage.from(GUEST_BUCKET).getPublicUrl(filePath);
  return publicUrlData.publicUrl;
};

export const uploadGuestHlsFolder = async (files, onProgress) => {

  const folderName = `hls-${Date.now()}`;
  let m3u8Url = '';
  let uploaded = 0;
  // Chỉ nhận file HLS; bỏ qua file khác trong thư mục (.DS_Store...)
  const fileArray = (Array.from(files) as File[]).filter((f) => /\.(m3u8|ts)$/i.test(f.name));
  const total = fileArray.length;
  const chunkSize = 5;

  for (let i = 0; i < fileArray.length; i += chunkSize) {
    const chunk = (fileArray as File[]).slice(i, i + chunkSize);
    await Promise.all(chunk.map(async (file: File) => {
      const relativePath = (file as any).webkitRelativePath || file.name;
      const filePath = `videos/${folderName}/${relativePath}`;
      const { error } = await supabase.storage.from(GUEST_BUCKET).upload(filePath, new Blob([file], { type: mimeForHls(file.name) }));
      if (error) throw error;

      uploaded++;
      if (onProgress) onProgress(uploaded, total);

      if (file.name.endsWith('.m3u8')) {
        const { data: publicUrlData } = supabase.storage.from(GUEST_BUCKET).getPublicUrl(filePath);
        m3u8Url = publicUrlData.publicUrl;
      }
    }));
  }

  if (!m3u8Url) throw new Error('Không tìm thấy file .m3u8 trong thư mục!');
  return m3u8Url;
};

// Upload entire HLS folder
// Visitor counter
export const getVisitorCount = async (): Promise<number> => {
  const { data } = await supabase
    .from('site_settings')
    .select('value')
    .eq('row_key', 'visitor_count')
    .maybeSingle();
  return data ? Number(data.value) : 0;
};

export const incrementVisitorCount = async (): Promise<number> => {
  const { data, error } = await supabase.rpc('increment_visitor_count');
  if (error) {
    // Fall back to just reading if RPC not deployed yet
    return getVisitorCount();
  }
  return Number(data) || 0;
};

type ExtractedFile = { name: string; data: Uint8Array };

const mimeForHls = (filename: string): string => {
  if (filename.endsWith(".m3u8")) return "application/vnd.apple.mpegurl";
  if (filename.endsWith(".ts")) return "video/MP2T";
  return "application/octet-stream";
};

export const uploadHlsFromExtracted = async (
  files: ExtractedFile[],
  folderName: string,
  onProgress?: (uploaded: number, total: number) => void
): Promise<string> => {
  try { await supabase.storage.createBucket(MAIN_BUCKET, { public: true }); } catch (_) {}
  let m3u8Url = "";
  let uploaded = 0;
  const total = files.length;
  const chunkSize = 5;
  for (let i = 0; i < files.length; i += chunkSize) {
    const chunk = files.slice(i, i + chunkSize);
    await Promise.all(chunk.map(async ({ name, data }) => {
      const fileName = name.split("/").pop() || name;
      const filePath = `videos/${folderName}/${fileName}`;
      const blob = new Blob([data], { type: mimeForHls(fileName) });
      const { error } = await supabase.storage.from(MAIN_BUCKET).upload(filePath, blob, { upsert: true });
      if (error) throw error;
      uploaded++;
      onProgress?.(uploaded, total);
      if (fileName.endsWith(".m3u8")) {
        const { data: urlData } = supabase.storage.from(MAIN_BUCKET).getPublicUrl(filePath);
        m3u8Url = urlData.publicUrl;
      }
    }));
  }
  if (!m3u8Url) throw new Error("Không tìm thấy file .m3u8 sau khi giải nén!");
  return m3u8Url;
};

export const uploadGuestHlsFromExtracted = async (
  files: ExtractedFile[],
  folderName: string,
  onProgress?: (uploaded: number, total: number) => void
): Promise<string> => {
  let m3u8Url = "";
  let uploaded = 0;
  // Bucket khách chỉ nhận file HLS
  files = files.filter(({ name }) => /\.(m3u8|ts)$/i.test(name));
  const total = files.length;
  const chunkSize = 5;
  for (let i = 0; i < files.length; i += chunkSize) {
    const chunk = files.slice(i, i + chunkSize);
    await Promise.all(chunk.map(async ({ name, data }) => {
      const fileName = name.split("/").pop() || name;
      const filePath = `videos/${folderName}/${fileName}`;
      const blob = new Blob([data], { type: mimeForHls(fileName) });
      const { error } = await supabase.storage.from(GUEST_BUCKET).upload(filePath, blob);
      if (error) throw error;
      uploaded++;
      onProgress?.(uploaded, total);
      if (fileName.endsWith(".m3u8")) {
        const { data: urlData } = supabase.storage.from(GUEST_BUCKET).getPublicUrl(filePath);
        m3u8Url = urlData.publicUrl;
      }
    }));
  }
  if (!m3u8Url) throw new Error("Không tìm thấy file .m3u8 sau khi giải nén!");
  return m3u8Url;
};

export const uploadHlsFolder = async (files, onProgress) => {
  try {
    await supabase.storage.createBucket('vlogs-posts', { public: true });
  } catch (e) {
    // ignore
  }

  const folderName = `hls-${Date.now()}`;
  let m3u8Url = '';
  let uploaded = 0;
  const total = files.length;
  const fileArray = Array.from(files);
  const chunkSize = 5;

  for (let i = 0; i < fileArray.length; i += chunkSize) {
    const chunk = fileArray.slice(i, i + chunkSize);
    await Promise.all(chunk.map(async (file) => {
      const relativePath = file.webkitRelativePath || file.name;
      const filePath = `videos/${folderName}/${relativePath}`;
      const { error } = await supabase.storage.from('vlogs-posts').upload(filePath, file);
      if (error) throw error;

      uploaded++;
      if (onProgress) onProgress(uploaded, total);

      if (file.name.endsWith('.m3u8')) {
        const { data: publicUrlData } = supabase.storage.from('vlogs-posts').getPublicUrl(filePath);
        m3u8Url = publicUrlData.publicUrl;
      }
    }));
  }

  if (!m3u8Url) {
    throw new Error('Không tìm thấy file .m3u8 trong thư mục!');
  }

  return m3u8Url;
};

// ── Wish Usage (server-side, per phone) ──────────────────────────────────────
// Bảng và RPC: supabase/wish_usage_lockdown_migration.sql

export const WISH_DAILY_LIMIT = 2;

export function normalizePhone(phone: string): string {
  const d = phone.replace(/[\s\-\.\(\)]/g, "");
  if (d.startsWith("+84")) return "0" + d.slice(3);
  if (/^84\d{9}$/.test(d)) return "0" + d.slice(2);
  return d;
}

export async function getWishPhoneCount(phone: string): Promise<number> {
  const { data, error } = await supabase.rpc("get_wish_usage", { p_phone: normalizePhone(phone) });
  if (error) throw error;
  return Number(data) || 0;
}

// Atomically increments via RPC and returns the new count.
export async function incrementWishPhoneCount(phone: string): Promise<number> {
  const norm = normalizePhone(phone);
  const { data, error } = await supabase.rpc("increment_wish_usage", { p_phone: norm });
  if (error) throw new Error(error.message);
  return Number(data) ?? 1;
}
