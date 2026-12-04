// Chạy: node --test src/lib/navigation.test.js
import test from "node:test";
import assert from "node:assert/strict";
import { bottomNavItems, isBottomNavHidden, isInMoreMenu, visibleSections } from "./navigation.js";
import { TOOL_SECTIONS, TOOLS, toolSectionsFor } from "./tools.js";

test("thanh dưới tối đa 5 mục, theo cờ ẩn/hiện", () => {
  const all = bottomNavItems({ visibleSectionSlugs: null, canExplore: true });
  assert.deepEqual(all.map((i) => i.key), ["home", "today", "news", "vlog", "more"]);
  assert.ok(all.length <= 5);
  const noNewsNoVlog = bottomNavItems({ visibleSectionSlugs: new Set(["food"]), canExplore: false });
  assert.deepEqual(noNewsNoVlog.map((i) => i.key), ["home", "today", "more"]);
});

test("ẩn ở trang toàn màn hình và admin/trading", () => {
  for (const p of ["/vlogs", "/galaxy", "/nong-nghiep-3d", "/mua-nuoc-noi", "/mua-nuoc-noi/editor", "/admin", "/admin/posts", "/admin-login", "/trading", "/trading/sales", "/trading-login"]) {
    assert.equal(isBottomNavHidden(p), true, p);
  }
  for (const p of ["/", "/news", "/post-detail/1", "/phu-tan-hom-nay", "/wishes", "/danh-ba", "/submit"]) {
    assert.equal(isBottomNavHidden(p), false, p);
  }
});

test("mục chuyên mục theo visibleSectionSlugs", () => {
  assert.equal(visibleSections(null).length, 6);
  assert.deepEqual(visibleSections(new Set(["news", "health"])).map((s) => s.slug), ["news", "health"]);
});

test("nút Thêm sáng khi đang ở trang thuộc menu Thêm", () => {
  const items = bottomNavItems({ canExplore: true });
  assert.equal(isInMoreMenu("/", items), false);
  assert.equal(isInMoreMenu("/news", items), false);
  assert.equal(isInMoreMenu("/phu-tan-hom-nay", items), false);
  assert.equal(isInMoreMenu("/food", items), true);
  assert.equal(isInMoreMenu("/wishes", items), true);
  assert.equal(isInMoreMenu("/tim-kiem", items), false);
});

test("game và công cụ vui nằm trong Giải trí, URL cũ giữ nguyên", () => {
  const fun = toolSectionsFor("giaitri").flatMap((s) => s.tools.map((t) => t.url));
  for (const url of ["/galaxy", "/kids-brain-lab", "/mua-nuoc-noi", "/nong-nghiep-3d", "/wishes", "/menu", "/photo-restore", "/newspaper"]) {
    assert.ok(fun.includes(url), url);
  }
  assert.ok(TOOL_SECTIONS.every((s) => s.menu === "tienich" || s.menu === "giaitri"));
  assert.equal(TOOLS.length, 13); // vòng xoay trang chủ giữ đúng 13 tiện ích cũ
});
