// scripts/build/homeBoot.mjs – Vite plugin: shorten the critical path of the home page on slow 4G.
// Injects a tiny inline script in index.html that, only on "/" (and "/phu-tan-hom-nay"):
//  1. starts the Open-Meteo request right away, in parallel with the JS download
//     (the weather card is the largest element above the fold → it decides LCP);
//     src/features/today/weatherApi.js picks the promise up from window.__ptWeatherEarly;
//  2. on "/", adds <link rel="modulepreload"> for the lazy Home chunk and its imports,
//     so they download with the entry instead of after it.
import { buildWeatherUrl, WEATHER_CACHE_KEY } from "../../src/features/today/weatherApi.js";
import { WEATHER_CACHE_MS } from "../../src/features/today/todayLogic.js";

/** Static-import closure of a chunk, minus what the entry already loads. */
export function chunkPreloads(bundle, facadeSuffix) {
  const chunks = Object.values(bundle).filter((c) => c.type === "chunk");
  const home = chunks.find((c) => c.facadeModuleId?.endsWith(facadeSuffix));
  const entry = chunks.find((c) => c.isEntry);
  if (!home || !entry) return [];
  const closure = (start) => {
    const seen = new Set();
    const stack = [start];
    while (stack.length) {
      const f = stack.pop();
      if (seen.has(f)) continue;
      seen.add(f);
      stack.push(...(bundle[f]?.imports ?? []));
    }
    return seen;
  };
  const inEntry = closure(entry.fileName);
  return [...closure(home.fileName)].filter((f) => !inEntry.has(f));
}

export function bootScript({ weatherUrl, cacheKey, cacheMs, homePreloads }) {
  return `(function(){try{var p=location.pathname;if(p!=="/"&&p!=="/phu-tan-hom-nay")return;` +
    `if(p==="/"){${JSON.stringify(homePreloads)}.forEach(function(h){var l=document.createElement("link");l.rel="modulepreload";l.href=h;document.head.appendChild(l);});}` +
    `var c=null;try{c=JSON.parse(localStorage.getItem(${JSON.stringify(cacheKey)}));}catch(e){}` +
    `if(c&&Date.now()-c.savedAt<${cacheMs})return;` +
    `if(!window.fetch)return;` +
    `var w=fetch(${JSON.stringify(weatherUrl)}).then(function(r){if(!r.ok)throw new Error("Open-Meteo "+r.status);return r.json();});` +
    `w.catch(function(){});window.__ptWeatherEarly=w;}catch(e){}})();`;
}

export default function homeBoot() {
  return {
    name: "home-boot",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(html, ctx) {
        const homePreloads = chunkPreloads(ctx.bundle ?? {}, "src/pages/Home.jsx").map((f) => `/${f}`);
        const script = bootScript({ weatherUrl: buildWeatherUrl(), cacheKey: WEATHER_CACHE_KEY, cacheMs: WEATHER_CACHE_MS, homePreloads });
        return [
          { tag: "link", attrs: { rel: "preconnect", href: "https://api.open-meteo.com", crossorigin: "" }, injectTo: "head-prepend" },
          { tag: "script", children: script, injectTo: "head-prepend" },
        ];
      },
    },
  };
}
