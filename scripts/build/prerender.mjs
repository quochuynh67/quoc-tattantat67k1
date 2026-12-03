// scripts/build/prerender.mjs – runs after `vite build` (npm run build).
// 1. Builds src/prerender/entry-server.jsx for Node and renders the home page frame.
// 2. dist/app.html  = the plain SPA shell (Firebase rewrites every other route to it).
//    dist/index.html = same file + the pre-rendered frame in #prerender-shell, served for "/".
// The client keeps #root hidden while the shell is present and removes the shell as soon as
// the real Home has mounted (src/pages/Home.jsx), so there is no blank frame and no jump.
import { build } from "vite";
import { readFile, writeFile, rm } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const dist = path.join(root, "dist");
const ssrOut = path.join(root, "node_modules/.prerender");

export function injectShell(template, { html, styles }) {
  if (!template.includes('<div id="root"></div>')) throw new Error("prerender: <div id=\"root\"></div> not found in dist/index.html");
  if (!template.includes("</head>")) throw new Error("prerender: </head> not found");
  return template
    .replace("</head>", `${styles}\n</head>`)
    .replace('<div id="root"></div>', `<div id="prerender-shell">${html}</div>\n  <div id="root"></div>`);
}

async function main() {
  await build({
    root,
    logLevel: "warn",
    configFile: path.join(root, "vite.config.ts"),
    build: { ssr: "src/prerender/entry-server.jsx", outDir: ssrOut, emptyOutDir: true, copyPublicDir: false, rollupOptions: { output: { manualChunks: undefined } } },
    ssr: { noExternal: [/^@mui\//, /^@emotion\//, "react-router", "react-router-dom"] },
  });
  const { render } = await import(pathToFileURL(path.join(ssrOut, "entry-server.js")).href);
  const shell = render();
  const template = await readFile(path.join(dist, "index.html"), "utf8");
  await writeFile(path.join(dist, "app.html"), template);
  await writeFile(path.join(dist, "index.html"), injectShell(template, shell));
  await rm(ssrOut, { recursive: true, force: true });
  console.log(`prerender: dist/index.html (+${(shell.html.length / 1024).toFixed(1)} KB HTML, ${(shell.styles.length / 1024).toFixed(1)} KB CSS), dist/app.html`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
