import { test } from "node:test";
import assert from "node:assert/strict";
import { isSupabaseStorageUrl, optimizedImageUrl, imageSrcSet, responsiveImageProps } from "./imageUrl.js";

const SUPA = "https://abc.supabase.co/storage/v1/object/public/vlogs-posts/images/posts/a.png";

test("only Supabase public storage URLs are recognised", () => {
  assert.equal(isSupabaseStorageUrl(SUPA), true);
  assert.equal(isSupabaseStorageUrl("https://example.com/storage/v1/object/public/a.png"), false);
  assert.equal(isSupabaseStorageUrl("https://abc.supabase.co/storage/v1/object/sign/a.png"), false);
  assert.equal(isSupabaseStorageUrl(null), false);
});

test("optimizedImageUrl switches to the render endpoint with width and quality", () => {
  assert.equal(
    optimizedImageUrl(SUPA, 640),
    "https://abc.supabase.co/storage/v1/render/image/public/vlogs-posts/images/posts/a.png?width=640&quality=70&resize=contain",
  );
});

test("optimizedImageUrl keeps external URLs and GIFs untouched", () => {
  const ext = "https://mia.vn/media/a.jpg";
  assert.equal(optimizedImageUrl(ext, 640), ext);
  const gif = SUPA.replace(".png", ".gif");
  assert.equal(optimizedImageUrl(gif, 640), gif);
});

test("imageSrcSet lists every width, undefined for external images", () => {
  const set = imageSrcSet(SUPA, [400, 800]);
  assert.match(set, /width=400&quality=70&resize=contain 400w, .*width=800&quality=70&resize=contain 800w$/);
  assert.equal(imageSrcSet("https://mia.vn/a.jpg"), undefined);
});

test("responsiveImageProps falls back to a plain src", () => {
  assert.deepEqual(responsiveImageProps("https://mia.vn/a.jpg", "100vw"), { src: "https://mia.vn/a.jpg" });
  const props = responsiveImageProps(SUPA, "100vw", { width: 400, widths: [400] });
  assert.equal(props.sizes, "100vw");
  assert.match(props.src, /render\/image\/public.*width=400/);
});
