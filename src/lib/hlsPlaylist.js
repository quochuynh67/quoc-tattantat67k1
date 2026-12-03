// Xử lý playlist HLS để xem trước file trong bucket private (xem getGuestPreviewUrl).

// Đường dẫn trong bucket của một dòng URI: tương đối theo playlist, hoặc URL tuyệt đối
// mà toBucketPath nhận ra (URL public của bucket). Trả null nếu không thuộc bucket.
export const resolveHlsUri = (playlistPath, uri, toBucketPath) => {
  if (/^[a-z][a-z0-9+.-]*:/i.test(uri)) return /^https?:\/\//i.test(uri) ? toBucketPath(uri) : null;
  const resolved = new URL(uri, `https://bucket.invalid/${playlistPath}`);
  if (resolved.host !== "bucket.invalid") return null;
  return decodeURIComponent(resolved.pathname.slice(1));
};

const uriLines = (text) => text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));

export const hlsPlaylistPaths = (text, playlistPath, toBucketPath) => [
  ...new Set(uriLines(text).map((l) => resolveHlsUri(playlistPath, l, toBucketPath)).filter(Boolean)),
];

// Thay mọi dòng URI bằng signed URL; dòng không ký được giữ nguyên
export const rewriteHlsPlaylist = (text, playlistPath, signed, toBucketPath) =>
  text.split(/\r?\n/).map((line) => {
    const uri = line.trim();
    if (!uri || uri.startsWith("#")) return line;
    const path = resolveHlsUri(playlistPath, uri, toBucketPath);
    return (path && signed.get(path)) || line;
  }).join("\n");
