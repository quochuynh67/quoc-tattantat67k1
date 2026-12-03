// Chạy: node --test src/styles/tokens.test.js
// Kiểm design token: global.css khớp tokens.ts, và tương phản chữ đạt WCAG AA (sáng + tối).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lightColors, darkColors, cssVariables, fontSize, touchTarget } from "./tokens.ts";

const css = readFileSync(new URL("./global.css", import.meta.url), "utf8");

/** Đọc biến CSS của khối đầu tiên khớp selector (":root" hoặc "html.dark"). */
function readBlock(selector) {
  const re = new RegExp(`(^|\\n)${selector.replace(".", "\\.")}\\s*\\{([^}]*)\\}`);
  const m = css.match(re);
  assert.ok(m, `không thấy khối ${selector} trong global.css`);
  const vars = {};
  for (const [, name, value] of m[2].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) vars[name] = value.trim();
  return vars;
}

const norm = (v) => v.toLowerCase().replace(/\s+/g, " ").replace(/\s*,\s*/g, ", ");
const rootVars = readBlock(":root");
const darkVars = readBlock("html.dark");
const resolve = (v) => {
  const ref = v.match(/^var\((--[\w-]+)\)$/);
  return ref ? rootVars[ref[1]] : v;
};

test("biến CSS sáng trong global.css khớp tokens.ts", () => {
  for (const [name, value] of Object.entries(cssVariables.light)) {
    assert.ok(name in rootVars, `global.css :root thiếu ${name}`);
    assert.equal(norm(rootVars[name]), norm(value), `${name} lệch tokens.ts`);
  }
});

test("biến CSS tối trong global.css khớp tokens.ts", () => {
  for (const [name, value] of Object.entries(cssVariables.dark)) {
    const cssValue = name in darkVars ? resolve(darkVars[name]) : rootVars[name];
    assert.ok(cssValue, `global.css thiếu ${name} cho chế độ tối`);
    assert.equal(norm(cssValue), norm(value), `${name} (tối) lệch tokens.ts`);
  }
});

// ── Tương phản WCAG ─────────────────────────────────────────────────────────
const lum = (hex) => {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

for (const [mode, c] of [["sáng", lightColors], ["tối", darkColors]]) {
  test(`tương phản chữ đạt AA (4.5:1) ở chế độ ${mode}`, () => {
    const fgs = ["text", "textSubtle", "subtle", "primary", "accentGoldText"];
    for (const bg of ["background", "backgroundAlt", "surface"]) {
      for (const fg of fgs) {
        const r = ratio(c[fg], c[bg]);
        assert.ok(r >= 4.5, `${fg} trên ${bg} (${mode}) chỉ ${r.toFixed(2)}:1`);
      }
    }
    assert.ok(ratio(c.onPrimary, c.primary) >= 4.5, `chữ trên nút chính (${mode})`);
    assert.ok(ratio(c.error, c.errorBg) >= 4.5, `chữ lỗi trên nền lỗi (${mode})`);
    assert.ok(ratio(c.error, c.surface) >= 4.5, `chữ lỗi trên thẻ (${mode})`);
  });
}

test("chữ nội dung ≥ 16px, vùng bấm ≥ 44px", () => {
  assert.ok(fontSize.body >= 16);
  assert.ok(touchTarget >= 44);
});
