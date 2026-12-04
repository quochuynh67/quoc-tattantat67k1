// Chạy: node --test scripts/build/seo-pages.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { renderPage, buildPages, sitemapXml, appShell } from "./seo-pages.mjs";

const template = `<!doctype html><html lang="vi"><head>
  <title>Trang chủ</title>
  <meta data-seo name="description" content="mặc định" />
  <link data-seo rel="canonical" href="https://tattantat67k1.web.app/" />
  <!-- Open Graph -->
  <meta data-seo property="og:title" content="mặc định" />
  <!-- Structured Data: home -->
  <script type="application/ld+json">{"home":true}</script>
  <script type="module" src="/assets/index-abc.js"></script>
</head><body><div id="root"></div></body></html>`;

const id = "59eb3351-966a-413b-8006-188a26bd7e78";
const data = {
  sections: [{ slug: "news", hide: false, title: "Tin tức" }, { slug: "health", hide: true, title: "Sức khỏe" }],
  posts: [
    { id, title: "Bơi an toàn \"mùa lũ\" <2026>", excerpt: "<p>Phát động toàn dân tập bơi</p>", image_url: "https://img.test/a.jpg", published_date: "2026-06-15", updated_at: "2026-06-16T00:00:00Z", section_slug: "news" },
    { id: "11111111-2222-4333-8444-555555555555", title: "Bài mục ẩn", section_slug: "health" },
  ],
  places: [{ slug: "chua-giong-thanh", kind: "sight", name: "Chùa Giồng Thành", summary: "Ngôi chùa cổ", latitude: null, longitude: null }],
  events: [{ title: "Chợ phiên (mẫu)", starts_at: "2099-01-01T00:00:00Z", is_sample: true }, { title: "Lễ hội thật", starts_at: "2099-02-01T00:00:00Z", is_sample: false }],
};

test("bài viết: meta riêng, escape an toàn, giữ script/CSS của app, bỏ JSON-LD trang chủ", () => {
  const { pages } = buildPages(data);
  const page = pages.find((p) => p.pathName.startsWith("/tin-tuc/"));
  const html = renderPage(template, page);
  assert.match(html, /<title>Bơi an toàn &quot;mùa lũ&quot; &lt;2026&gt; – Phú Tân<\/title>/);
  assert.match(html, /rel="canonical" href="https:\/\/tattantat67k1\.web\.app\/tin-tuc\/boi-an-toan-mua-lu-2026-59eb3351-/);
  assert.match(html, /property="og:image" content="https:\/\/img\.test\/a\.jpg"/);
  assert.match(html, /name="description" content="Phát động toàn dân tập bơi"/);
  assert.equal((html.match(/rel="canonical"/g) || []).length, 1);
  assert.ok(!html.includes('{"home":true}'));
  assert.ok(html.includes('src="/assets/index-abc.js"'));
  assert.ok(!/<\/script>[^]*"headline":"[^"]*<2026>/.test(html), "JSON-LD phải chặn ký tự <");
  assert.match(html, /"@type":"NewsArticle"/);
});

test("URL cũ /post-detail và /detail: cùng nội dung, canonical trỏ URL mới", () => {
  const { pages } = buildPages(data);
  const old = pages.find((p) => p.pathName === `/post-detail/${id}`);
  assert.ok(old && old.canonicalOf.startsWith("/tin-tuc/"));
  assert.ok(pages.some((p) => p.pathName === `/detail/${id}`));
});

test("sitemap: không có mục ẩn, trang tìm kiếm, sự kiện mẫu; có lastmod", () => {
  const { pages, sitemap } = buildPages(data);
  const xml = sitemapXml(sitemap);
  assert.match(xml, /<loc>https:\/\/tattantat67k1\.web\.app\/<\/loc>/);
  assert.match(xml, /tin-tuc\/boi-an-toan[^<]*<\/loc>\n {4}<lastmod>2026-06-16<\/lastmod>/);
  assert.ok(!xml.includes("bai-muc-an"));
  assert.ok(!xml.includes("/health<"));
  assert.ok(!xml.includes("/tim-kiem"));
  assert.match(xml, /du-lich\/chua-giong-thanh/);
  const today = JSON.stringify(pages.find((p) => p.pathName === "/phu-tan-hom-nay").graph);
  assert.ok(today.includes("Lễ hội thật") && !today.includes("Chợ phiên (mẫu)"));
});

test("không có dữ liệu (CI): vẫn có trang tĩnh và sitemap tối thiểu", () => {
  const { pages, sitemap } = buildPages({});
  assert.ok(pages.some((p) => p.pathName === "/danh-ba"));
  assert.ok(sitemap.length >= 10);
});

test("khung SPA dự phòng: không canonical/og:url trỏ trang chủ", () => {
  const html = appShell(template.replace("<!-- Open Graph -->", '<meta data-seo property="og:url" content="https://tattantat67k1.web.app/" />'));
  assert.ok(!html.includes('rel="canonical"') && !html.includes("og:url"));
  assert.ok(html.includes('src="/assets/index-abc.js"'));
});

test("#15 tin chính quyền: dựng sẵn OG (ảnh bìa riêng, og:type article) và vào sitemap", () => {
  const { pages, sitemap } = buildPages({ govPosts: [{ slug: "thong-bao-hop-dan", kind: "thong-bao", title: "Thông báo họp dân ấp Phú Hòa", body: "Họp lúc 8h tại nhà văn hóa.", cover_url: "https://x.test/a.jpg", issuer: "UBND xã", published_at: "2026-12-01T00:00:00Z" }] });
  const page = pages.find((p) => p.pathName === "/chinh-quyen/thong-bao-hop-dan");
  assert.ok(page);
  const html = renderPage("<html><head><title>x</title></head><body></body></html>", page);
  assert.match(html, /og:image" content="https:\/\/x\.test\/a\.jpg"/);
  assert.match(html, /og:type" content="article"/);
  assert.match(html, /Họp lúc 8h/);
  assert.ok(sitemap.some((s) => s.loc === "/chinh-quyen/thong-bao-hop-dan"));
  assert.ok(!sitemap.some((s) => s.loc === "/chinh-quyen"), "trang danh sách noindex khi chưa có nội dung");
});

test("#13/#21 thủ tục đã xác nhận: dựng sẵn meta và vào sitemap", () => {
  const { pages, sitemap } = buildPages({ procedures: [{ slug: "dang-ky-khai-sinh", title: "Đăng ký khai sinh", fee: "Miễn phí", updated_at: "2026-12-04T00:00:00Z" }] });
  const page = pages.find((p) => p.pathName === "/thu-tuc/dang-ky-khai-sinh");
  assert.ok(page);
  assert.match(renderPage("<html><head><title>x</title></head><body></body></html>", page), /Lệ phí: Miễn phí/);
  assert.ok(sitemap.some((s) => s.loc === "/thu-tuc/dang-ky-khai-sinh"));
});
