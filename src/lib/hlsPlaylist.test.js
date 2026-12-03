import test from "node:test";
import assert from "node:assert/strict";
import { resolveHlsUri, hlsPlaylistPaths, rewriteHlsPlaylist } from "./hlsPlaylist.js";

const PUB = "https://x.supabase.co/storage/v1/object/public/vlogs-posts-guest/";
const toPath = (u) => (u.startsWith(PUB) ? decodeURIComponent(u.slice(PUB.length).split("?")[0]) : null);
const PL = "videos/hls-1/index.m3u8";

test("resolveHlsUri: tương đối, ./, ../, URL public, URL lạ, data:", () => {
  assert.equal(resolveHlsUri(PL, "seg0.ts", toPath), "videos/hls-1/seg0.ts");
  assert.equal(resolveHlsUri(PL, "./sub/seg%201.ts", toPath), "videos/hls-1/sub/seg 1.ts");
  assert.equal(resolveHlsUri(PL, "../x.ts", toPath), "videos/x.ts");
  assert.equal(resolveHlsUri(PL, `${PUB}videos/hls-1/seg2.ts`, toPath), "videos/hls-1/seg2.ts");
  assert.equal(resolveHlsUri(PL, "https://evil.example/a.ts", toPath), null);
  assert.equal(resolveHlsUri(PL, "data:text/plain,abc", toPath), null);
  assert.equal(resolveHlsUri(PL, "//evil.example/a.ts", toPath), null);
});

test("rewriteHlsPlaylist thay từng đoạn bằng signed URL, giữ thẻ và dòng lạ", () => {
  const text = "#EXTM3U\n#EXT-X-TARGETDURATION:4\n#EXTINF:4.0,\nseg0.ts\n#EXTINF:4.0,\nseg1.ts\nhttps://evil.example/a.ts\n#EXT-X-ENDLIST\n";
  assert.deepEqual(hlsPlaylistPaths(text, PL, toPath), ["videos/hls-1/seg0.ts", "videos/hls-1/seg1.ts"]);
  const signed = new Map([["videos/hls-1/seg0.ts", "S0"], ["videos/hls-1/seg1.ts", "S1"]]);
  assert.equal(
    rewriteHlsPlaylist(text, PL, signed, toPath),
    "#EXTM3U\n#EXT-X-TARGETDURATION:4\n#EXTINF:4.0,\nS0\n#EXTINF:4.0,\nS1\nhttps://evil.example/a.ts\n#EXT-X-ENDLIST\n"
  );
});
