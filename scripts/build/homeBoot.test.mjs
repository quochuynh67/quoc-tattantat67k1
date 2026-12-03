import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { chunkPreloads, bootScript } from "./homeBoot.mjs";
import { takeEarlyWeather } from "../../src/features/today/weatherApi.js";

const bundle = {
  "assets/index.js": { type: "chunk", isEntry: true, fileName: "assets/index.js", imports: ["assets/vendor.js"] },
  "assets/vendor.js": { type: "chunk", fileName: "assets/vendor.js", imports: [] },
  "assets/Home.js": { type: "chunk", fileName: "assets/Home.js", facadeModuleId: "/x/src/pages/Home.jsx", imports: ["assets/vendor.js", "assets/Card.js"] },
  "assets/Card.js": { type: "chunk", fileName: "assets/Card.js", imports: [] },
};

test("chunkPreloads lists the Home chunk and its imports, minus the entry's", () => {
  assert.deepEqual(chunkPreloads(bundle, "src/pages/Home.jsx").sort(), ["assets/Card.js", "assets/Home.js"]);
  assert.deepEqual(chunkPreloads(bundle, "src/pages/Nope.jsx"), []);
});

function runBoot(pathname, cached) {
  const fetched = [];
  const links = [];
  const store = cached ? { "pt-weather-v1": JSON.stringify(cached) } : {};
  const window = {};
  const ctx = {
    location: { pathname },
    localStorage: { getItem: (k) => store[k] ?? null },
    document: { createElement: () => ({}), head: { appendChild: (l) => links.push(l) } },
    fetch: (url) => { fetched.push(url); return Promise.resolve({ ok: true, json: () => ({}) }); },
    window,
  };
  ctx.window.fetch = ctx.fetch;
  ctx.window.__proto__ = null;
  const code = bootScript({ weatherUrl: "https://w/forecast", cacheKey: "pt-weather-v1", cacheMs: 1000, homePreloads: ["/assets/Home.js"] });
  vm.runInNewContext(code, ctx);
  return { fetched, links, window };
}

test("boot script prefetches weather and Home chunks on the home page", () => {
  const r = runBoot("/");
  assert.deepEqual(r.fetched, ["https://w/forecast"]);
  assert.equal(r.links[0].rel, "modulepreload");
  assert.equal(r.links[0].href, "/assets/Home.js");
  assert.ok(r.window.__ptWeatherEarly);
});

test("boot script does nothing on other pages and skips weather when the cache is fresh", () => {
  const other = runBoot("/news");
  assert.equal(other.fetched.length + other.links.length, 0);
  const fresh = runBoot("/", { savedAt: Date.now(), data: {} });
  assert.equal(fresh.fetched.length, 0);
  assert.equal(fresh.links.length, 1);
});

test("takeEarlyWeather hands the early promise over once", () => {
  const p = Promise.resolve(1);
  const scope = { __ptWeatherEarly: p };
  assert.equal(takeEarlyWeather(scope), p);
  assert.equal(takeEarlyWeather(scope), null);
});
