#!/usr/bin/env node
// Copy legacy Galaxy assets without deleting the source. Dry-run is the default.
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

const env = (name) => process.env[name]?.trim() || "";
const sourceBucket = env("GALAXY_SOURCE_BUCKET") || "tantantat-assets";
const sourcePrefix = (env("GALAXY_SOURCE_PREFIX") || "galaxy-feature-assets").replace(/^\/+|\/+$/g, "");
const targetBucket = "galaxy-feature-assets";
const output = env("GALAXY_MANIFEST") || "outputs/galaxy-migration-manifest.json";
const apply = process.argv.includes("--apply");
const updateReferences = process.argv.includes("--update-references");
const url = env("VITE_SUPABASE_URL");
const serviceKey = env("SUPABASE_SERVICE_ROLE_KEY");

if (!url || !serviceKey) throw new Error("Cần VITE_SUPABASE_URL và SUPABASE_SERVICE_ROLE_KEY trong môi trường; không truyền secret qua tham số.");
if (updateReferences && !apply) throw new Error("--update-references yêu cầu --apply sau khi đã kiểm manifest/hash.");
const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

async function listAll(prefix = "") {
  const rows = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.storage.from(sourceBucket).list(prefix, { limit: 1000, offset, sortBy: { column: "name", order: "asc" } });
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < 1000) return rows;
  }
}

async function walk(prefix) {
  const entries = await listAll(prefix);
  const files = [];
  for (const entry of entries) {
    const path = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.id) files.push({ path, size: Number(entry.metadata?.size || 0), mime: entry.metadata?.mimetype || "application/octet-stream" });
    else files.push(...await walk(path));
  }
  return files;
}

const sourceFiles = await walk(sourcePrefix);
const manifest = { generatedAt: new Date().toISOString(), sourceBucket, sourcePrefix, targetBucket, dryRun: !apply, files: [] };
for (const file of sourceFiles) {
  const relative = file.path.slice(`${sourcePrefix}/`.length);
  const targetPath = `legacy/${relative}`;
  const { data: blob, error: downloadError } = await supabase.storage.from(sourceBucket).download(file.path);
  if (downloadError) throw downloadError;
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const item = { source: `${sourceBucket}/${file.path}`, target: `${targetBucket}/${targetPath}`, size: bytes.byteLength, mime: file.mime, sha256, copied: false };
  if (apply) {
    const { error } = await supabase.storage.from(targetBucket).upload(targetPath, new Blob([bytes], { type: file.mime }), { contentType: file.mime, upsert: false });
    if (error && !/already exists/i.test(error.message)) throw error;
    const { data: copiedBlob, error: verifyError } = await supabase.storage.from(targetBucket).download(targetPath);
    if (verifyError) throw verifyError;
    const copiedBytes = new Uint8Array(await copiedBlob.arrayBuffer());
    const copiedSha256 = createHash("sha256").update(copiedBytes).digest("hex");
    if (copiedBytes.byteLength !== bytes.byteLength || copiedSha256 !== sha256) throw new Error(`Hash/size mismatch: ${targetPath}`);
    item.copied = true;
  }
  manifest.files.push(item);
}

if (updateReferences) {
  const { data: row, error: readError } = await supabase.from("site_settings").select("value").eq("row_key", "galaxy").single();
  if (readError) throw readError;
  const sourceMarker = `/storage/v1/object/public/${sourceBucket}/${sourcePrefix}/`;
  const rewrite = (value) => {
    if (typeof value === "string") {
      const index = value.indexOf(sourceMarker);
      return index < 0 ? value : `supabase://${targetBucket}/legacy/${value.slice(index + sourceMarker.length)}`;
    }
    if (Array.isArray(value)) return value.map(rewrite);
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, rewrite(item)]));
    return value;
  };
  const { error: updateError } = await supabase.from("site_settings").update({ value: rewrite(row.value) }).eq("row_key", "galaxy");
  if (updateError) throw updateError;
  console.log("Đã cập nhật references sau khi copy và hash thành công.");
}

await mkdir(output.split("/").slice(0, -1).join("/") || ".", { recursive: true });
await writeFile(output, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
console.log(`${apply ? "Copied" : "Dry-run"} ${manifest.files.length} file(s); manifest: ${output}`);
console.log("Nguồn không bị xóa. Chỉ cập nhật site_settings sau khi kiểm đủ số lượng/kích thước/hash và smoke test signed URL.");
