// src/utils/whenIdle.js – run non-essential work after the page has loaded and the main thread is idle (#20).
// `timeoutMs` caps the wait, so a slow or failed request elsewhere (weather…) never blocks it forever.

/**
 * @param {() => void} task
 * @param {{ timeoutMs?: number, win?: Window }} [options]
 * @returns {() => void} cancel
 */
export function whenIdle(task, { timeoutMs = 4000, win = typeof window === "undefined" ? undefined : window } = {}) {
  if (!win) {
    task();
    return () => {};
  }
  let done = false;
  let idleId = null;
  const run = () => {
    if (done) return;
    done = true;
    clearTimeout(cap);
    task();
  };
  const cap = setTimeout(run, timeoutMs);
  const schedule = () => {
    if (done) return;
    if (typeof win.requestIdleCallback === "function") idleId = win.requestIdleCallback(run, { timeout: 1500 });
    else setTimeout(run, 200);
  };
  if (win.document?.readyState === "complete") schedule();
  else win.addEventListener("load", schedule, { once: true });
  return () => {
    done = true;
    clearTimeout(cap);
    win.removeEventListener?.("load", schedule);
    if (idleId != null) win.cancelIdleCallback?.(idleId);
  };
}
