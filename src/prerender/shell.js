// src/prerender/shell.js – hand-over from the pre-rendered home frame (#prerender-shell, built by
// scripts/build/prerender.mjs) to the React app. While the shell is in the DOM, CSS in index.html
// keeps #root hidden; removing the shell reveals #root in the same frame.

export const SHELL_ID = "prerender-shell";
const MAX_SHELL_MS = 15000;

export function removePrerenderShell(doc = globalThis.document) {
  doc?.getElementById(SHELL_ID)?.remove();
}

/** Called once from main.jsx before React renders. */
export function initPrerenderShell({ doc = globalThis.document, path = globalThis.location?.pathname, setTimer = globalThis.setTimeout } = {}) {
  if (!doc?.getElementById(SHELL_ID)) return;
  // The shell only describes "/" (any other route reaching this HTML, e.g. a local SPA fallback)
  if (path !== "/") {
    removePrerenderShell(doc);
    return;
  }
  // Safety net: never leave a non-interactive frame on screen if Home fails to mount
  setTimer(() => removePrerenderShell(doc), MAX_SHELL_MS);
}
