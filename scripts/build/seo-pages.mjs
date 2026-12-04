#!/usr/bin/env node
// SEO lúc build (#21). Chạy sau `vite build`:
//  1. Ghi HTML riêng cho từng trang công khai và từng bài viết (dist/<đường dẫn>.html; firebase.json bật cleanUrls
//     nên /news được phục vụ từ news.html, còn đường dẫn khác vẫn rơi về index.html như cũ): title, description,
//     canonical, Open Graph, JSON-LD. Zalo/Facebook/Google đọc ngay, không cần chạy JS. Phần <body> giữ nguyên
//     (React vẫn dựng trang như cũ) → không đổi tốc độ tải trang (khác PR nháp #9).
//  2. Sinh sitemap.xml (+ sitemap_v1.xml cũ, cùng nội dung) từ DB: trang tĩnh, bài viết, địa điểm du lịch.
// Chỉ đọc dữ liệu CÔNG KHAI bằng anon key (RLS giống người xem). Không có mạng/DB thì vẫn ghi trang tĩnh + cảnh báo.
// Bài mới đăng sau lần build: vẫn mở được (SPA), meta đầy đủ ở lần deploy kế tiếp.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ROUTE_META, SITE_URL, SITE_NAME, DEFAULT_OG_IMAGE, absoluteUrl, plainExcerpt } from "../../src/lib/seoRoutes.js";
import { postPath } from "../../src/lib/postUrl.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const dist = path.join(root, "dist");
const SUPABASE_URL = (process.env.VITE_SUPABASE_URL || "").replace(/\/+$/, "");
const ANON = process.env.VITE_SUPABASE_ANON_KEY || "";
const REQUIRE_DATA = process.env.SEO_REQUIRE_DATA === "1";

// Mục bài viết → trang danh sách (giống SECTION_NAV)
const SECTION_ROUTES = { news: "/news", places: "/places", food: "/food", beautyHealth: "/beauty-health", agriculture: "/agriculture", health: "/health" };
const SECTION_LABEL = { news: "Tin tức", places: "Địa điểm", food: "Ẩm thực", beautyHealth: "Làm đẹp", agriculture: "Nông nghiệp", health: "Sức khỏe" };

// ── tiện ích ────────────────────────────────────────────────────────────────
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const xmlEsc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
// JSON trong <script>: chặn "</script>" và ký tự tách dòng lạ
const jsonLd = (obj) => JSON.stringify(obj).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
const httpsImage = (u) => (typeof u === "string" && /^https:\/\//.test(u) ? u : null);
const day = (v) => (v ? String(v).slice(0, 10) : null);

async function rest(table, query) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${query}`, {
    headers: { apikey: ANON, authorization: `Bearer ${ANON}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`${table}: HTTP ${res.status}`);
  return res.json();
}

async function loadData() {
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(SUPABASE_URL) || !ANON) throw new Error("thiếu VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY thật");
  const [sections, posts, places, events, govPosts, procedures] = await Promise.all([
    rest("content_sections", "select=slug,title,description,hide"),
    rest("content_items", "select=id,title,excerpt,description,image_url,published_date,updated_at,section_slug&is_published=eq.true&order=published_date.desc.nullslast&limit=2000"),
    rest("places", "select=slug,kind,name,summary,address,phone,latitude,longitude,image_url,opening_hours,updated_at&is_published=eq.true&limit=1000").catch(() => []),
    rest("local_events", "select=id,title,description,location,starts_at,ends_at,all_day,is_sample&published=eq.true&order=starts_at.asc&limit=200").catch(() => []),
    // #15: RLS chỉ trả bài chính quyền đã xuất bản + đã xác nhận; bảng chưa tạo → []
    rest("gov_posts", "select=slug,kind,title,summary,body,cover_url,issuer,published_at,updated_at&order=published_at.desc&limit=500").catch(() => []),
    // #13/#21: RLS chỉ trả thủ tục đã xuất bản + có cán bộ xác nhận
    rest("procedures", "select=slug,title,summary,fee,duration,place,updated_at&order=sort_order.asc&limit=500").catch(() => []),
  ]);
  return { sections, posts, places, events, govPosts, procedures };
}

// ── head ────────────────────────────────────────────────────────────────────
function headTags({ title, description, pathName, image, imageAlt, type = "website", robots, lang = "vi", graph }) {
  const url = absoluteUrl(pathName);
  const img = image || DEFAULT_OG_IMAGE;
  const isDefault = img === DEFAULT_OG_IMAGE;
  return [
    `<meta data-seo name="description" content="${esc(description)}" />`,
    robots ? `<meta data-seo name="robots" content="${esc(robots)}" />` : "",
    `<link data-seo rel="canonical" href="${esc(url)}" />`,
    `<meta data-seo property="og:type" content="${type}" />`,
    `<meta data-seo property="og:locale" content="${lang === "en" ? "en_US" : "vi_VN"}" />`,
    `<meta data-seo property="og:site_name" content="${esc(SITE_NAME)}" />`,
    `<meta data-seo property="og:title" content="${esc(title)}" />`,
    `<meta data-seo property="og:description" content="${esc(description)}" />`,
    `<meta data-seo property="og:url" content="${esc(url)}" />`,
    `<meta data-seo property="og:image" content="${esc(img)}" />`,
    isDefault ? `<meta data-seo property="og:image:width" content="1200" />\n  <meta data-seo property="og:image:height" content="630" />` : "",
    `<meta data-seo property="og:image:alt" content="${esc(imageAlt || title)}" />`,
    `<meta data-seo name="twitter:card" content="summary_large_image" />`,
    `<meta data-seo name="twitter:title" content="${esc(title)}" />`,
    `<meta data-seo name="twitter:description" content="${esc(description)}" />`,
    `<meta data-seo name="twitter:image" content="${esc(img)}" />`,
    graph ? `<script type="application/ld+json">${jsonLd({ "@context": "https://schema.org", "@graph": graph })}</script>` : "",
  ].filter(Boolean).join("\n  ");
}

/** Thay phần SEO của index.html gốc bằng thẻ của trang. Giữ nguyên mọi thứ khác (script, CSS, font, body). */
export function renderPage(template, page) {
  let html = template
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(page.title)}</title>`)
    .replace(/\s*<meta data-seo\b[^>]*>/g, "")
    .replace(/\s*<link data-seo\b[^>]*>/g, "")
    .replace(/\s*<!-- (Open Graph|Twitter Card) -->/g, "");
  if (!page.keepHomeJsonLd) html = html.replace(/\s*<!-- Structured Data[^>]*-->\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/, "");
  if (page.lang === "en") html = html.replace(/<html lang="vi"/, '<html lang="en"');
  return html.replace("</head>", `  ${headTags(page)}\n</head>`);
}

export function appShell(template) {
  return template
    .replace(/\s*<link data-seo rel="canonical"[^>]*>/, "")
    .replace(/\s*<meta data-seo property="og:url"[^>]*>/, "");
}

const crumbs = (items) => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, p], i) => ({ "@type": "ListItem", position: i + 1, name, item: absoluteUrl(p) })),
});
const ORG = { "@id": `${SITE_URL}/#organization` };

// ── trang ───────────────────────────────────────────────────────────────────
export function buildPages({ sections = [], posts = [], places = [], events = [], govPosts = [], procedures = [] }) {
  const hidden = new Set(sections.filter((s) => s.hide).map((s) => s.slug));
  const sectionTitle = Object.fromEntries(sections.map((s) => [s.slug, s.title]));
  const pages = [];
  const sitemap = [];

  for (const [p, meta] of Object.entries(ROUTE_META)) {
    if (p === "/") continue; // trang chủ giữ index.html gốc (đã có meta + JSON-LD trang chủ)
    const sectionSlug = Object.keys(SECTION_ROUTES).find((k) => SECTION_ROUTES[k] === p);
    const graph = [crumbs([["Trang chủ", "/"], [meta.title.split(" – ")[0], p]])];
    if (p === "/phu-tan-hom-nay") {
      // Chỉ sự kiện thật (không đưa dữ liệu mẫu lên Google)
      for (const e of events.filter((ev) => !ev.is_sample && ev.starts_at && new Date(ev.ends_at || ev.starts_at) >= new Date())) {
        graph.push({
          "@type": "Event", name: e.title, startDate: e.starts_at, ...(e.ends_at ? { endDate: e.ends_at } : {}),
          eventStatus: "https://schema.org/EventScheduled", eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
          ...(e.description ? { description: plainExcerpt(e.description, 300) } : {}),
          location: { "@type": "Place", name: e.location || "Phú Tân", address: { "@type": "PostalAddress", addressLocality: "Phú Tân", addressRegion: "An Giang", addressCountry: "VN" } },
          organizer: ORG,
        });
      }
    }
    if (p === "/du-lich" || p === "/en/travel") {
      graph.push({ "@type": "ItemList", name: meta.title, itemListElement: places.slice(0, 50).map((pl, i) => ({ "@type": "ListItem", position: i + 1, url: absoluteUrl(`${p}/${pl.slug}`), name: pl.name })) });
    }
    pages.push({ pathName: p, ...meta, graph });
    const isHidden = sectionSlug && hidden.has(sectionSlug);
    if (!meta.robots && !isHidden) sitemap.push({ loc: p, changefreq: ["/news", "/phu-tan-hom-nay", "/vlogs"].includes(p) ? "daily" : "weekly", priority: ["/news", "/phu-tan-hom-nay", "/danh-ba"].includes(p) ? "0.9" : "0.7" });
  }

  for (const post of posts) {
    if (!post?.id || !post.title) continue;
    const canonical = postPath(post);
    const listPath = SECTION_ROUTES[post.section_slug];
    const label = SECTION_LABEL[post.section_slug] || sectionTitle[post.section_slug] || "Bài viết";
    const description = plainExcerpt(post.excerpt || post.description) || ROUTE_META["/news"].description;
    const image = httpsImage(post.image_url);
    const page = {
      pathName: canonical, title: `${post.title} – Phú Tân`, description, image, imageAlt: post.title, type: "article",
      graph: [
        {
          "@type": "NewsArticle", "@id": `${absoluteUrl(canonical)}#article`, mainEntityOfPage: absoluteUrl(canonical),
          headline: post.title.slice(0, 110), description, inLanguage: "vi",
          ...(image ? { image: [image] } : { image: [DEFAULT_OG_IMAGE] }),
          ...(post.published_date ? { datePublished: post.published_date } : {}),
          ...(post.updated_at ? { dateModified: post.updated_at } : {}),
          author: ORG, publisher: ORG,
        },
        crumbs([["Trang chủ", "/"], [label, listPath || "/news"], [post.title, canonical]]),
      ],
    };
    pages.push(page);
    // URL cũ: cùng nội dung, canonical trỏ về URL chuẩn (không xóa URL cũ)
    pages.push({ ...page, pathName: `/post-detail/${post.id}`, canonicalOf: canonical });
    pages.push({ ...page, pathName: `/detail/${post.id}`, canonicalOf: canonical });
    if (!hidden.has(post.section_slug)) sitemap.push({ loc: canonical, lastmod: day(post.updated_at || post.published_date), changefreq: "monthly", priority: "0.6" });
  }

  for (const pl of places) {
    if (!pl?.slug || !pl.name) continue;
    const p = `/du-lich/${pl.slug}`;
    const description = plainExcerpt(pl.summary || `${pl.name} – ${pl.address || "Phú Tân, An Giang"}`);
    const image = httpsImage(pl.image_url);
    const hasGeo = Number.isFinite(pl.latitude) && Number.isFinite(pl.longitude);
    const type = { food: "Restaurant", drink: "CafeOrCoffeeShop", stay: "LodgingBusiness", sight: "TouristAttraction" }[pl.kind] || "Place";
    pages.push({
      pathName: p, title: `${pl.name} – Du lịch Phú Tân`, description, image, imageAlt: pl.name,
      graph: [
        {
          "@type": type, "@id": `${absoluteUrl(p)}#place`, name: pl.name, description, url: absoluteUrl(p),
          ...(image ? { image } : {}),
          ...(pl.phone && type !== "TouristAttraction" ? { telephone: pl.phone } : {}),
          address: { "@type": "PostalAddress", ...(pl.address ? { streetAddress: pl.address } : {}), addressLocality: "Phú Tân", addressRegion: "An Giang", addressCountry: "VN" },
          ...(hasGeo ? { geo: { "@type": "GeoCoordinates", latitude: pl.latitude, longitude: pl.longitude } } : {}),
        },
        crumbs([["Trang chủ", "/"], ["Du lịch", "/du-lich"], [pl.name, p]]),
      ],
    });
    sitemap.push({ loc: p, lastmod: day(pl.updated_at), changefreq: "monthly", priority: "0.6" });
  }

  // #15 Tin chính quyền: dựng sẵn meta + ảnh xem trước cho Zalo/Facebook (bot không chạy JS)
  for (const g of govPosts) {
    if (!g?.slug || !g.title) continue;
    const p = `/chinh-quyen/${g.slug}`;
    const description = plainExcerpt(g.summary || g.body || g.title);
    const image = httpsImage(g.cover_url);
    pages.push({
      pathName: p, title: `${g.title} – Tin chính quyền Phú Tân`, description, image, imageAlt: g.title, type: "article",
      graph: [
        { "@type": "NewsArticle", headline: g.title.slice(0, 110), description, url: absoluteUrl(p), ...(image ? { image } : {}),
          ...(g.published_at ? { datePublished: g.published_at } : {}), ...(g.updated_at ? { dateModified: g.updated_at } : {}),
          author: { "@type": "GovernmentOrganization", name: g.issuer || "UBND xã Phú Tân" }, publisher: { "@id": `${SITE_URL}/#organization` } },
        crumbs([["Trang chủ", "/"], ["Tin chính quyền", "/chinh-quyen"], [g.title, p]]),
      ],
    });
    sitemap.push({ loc: p, lastmod: day(g.updated_at || g.published_at), changefreq: "monthly", priority: "0.7" });
  }

  // #13 Thủ tục hành chính đã được cán bộ xác nhận: dựng sẵn meta + sitemap
  for (const pr of procedures) {
    if (!pr?.slug || !pr.title) continue;
    const p = `/thu-tuc/${pr.slug}`;
    const description = plainExcerpt(pr.summary || [pr.fee && `Lệ phí: ${pr.fee}`, pr.duration && `Thời hạn: ${pr.duration}`, pr.place && `Nơi nộp: ${pr.place}`].filter(Boolean).join(". ") || `Hồ sơ, lệ phí, thời hạn, nơi nộp thủ tục ${pr.title}.`);
    pages.push({
      pathName: p, title: `${pr.title} – Thủ tục hành chính Phú Tân`, description,
      graph: [crumbs([["Trang chủ", "/"], ["Thủ tục hành chính", "/thu-tuc"], [pr.title, p]])],
    });
    sitemap.push({ loc: p, lastmod: day(pr.updated_at), changefreq: "monthly", priority: "0.7" });
  }

  sitemap.unshift({ loc: "/", changefreq: "daily", priority: "1.0" });
  return { pages, sitemap };
}

export function sitemapXml(entries) {
  const seen = new Set();
  const rows = entries.filter((e) => !seen.has(e.loc) && seen.add(e.loc)).map((e) => [
    "  <url>",
    `    <loc>${xmlEsc(absoluteUrl(e.loc))}</loc>`,
    e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>` : "",
    `    <changefreq>${e.changefreq}</changefreq>`,
    `    <priority>${e.priority}</priority>`,
    "  </url>",
  ].filter(Boolean).join("\n"));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join("\n")}\n</urlset>\n`;
}

async function main() {
  const template = await readFile(path.join(dist, "index.html"), "utf8");
  let data = {};
  try {
    data = await loadData();
  } catch (err) {
    if (REQUIRE_DATA) { console.error(`✖ SEO: không đọc được dữ liệu công khai (${err.message})`); process.exit(1); }
    console.warn(`⚠ SEO: không đọc được dữ liệu (${err.message}) → chỉ ghi trang tĩnh`);
  }
  const { pages, sitemap } = buildPages(data);
  for (const page of pages) {
    const html = renderPage(template, page.canonicalOf ? { ...page, pathName: page.canonicalOf } : page);
    const file = `${path.join(dist, ...page.pathName.split("/").filter(Boolean).map(decodeURIComponent))}.html`;
    if (!file.startsWith(dist + path.sep) || /[\\]|\.\./.test(page.pathName)) throw new Error(`đường dẫn lạ: ${page.pathName}`);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, html);
  }
  // Khung SPA cho mọi đường dẫn khác (firebase rewrite "**" → /app.html): không canonical / og:url,
  // nếu không Google coi /wishes, /menu… là bản trùng của trang chủ. Meta đúng do RouteSeo đặt khi chạy.
  await writeFile(path.join(dist, "app.html"), appShell(template));

  const xml = sitemapXml(sitemap);
  await writeFile(path.join(dist, "sitemap.xml"), xml);
  await writeFile(path.join(dist, "sitemap_v1.xml"), xml); // tên cũ trong robots.txt / Search Console
  console.log(`✔ SEO: ${pages.length} trang dựng sẵn meta, sitemap ${sitemap.length} URL (bài ${data.posts?.length ?? 0}, địa điểm ${data.places?.length ?? 0})`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => { console.error(err); process.exit(1); });
}
