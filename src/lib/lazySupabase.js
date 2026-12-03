// src/lib/lazySupabase.js – load supabase-js (~53 KB gzip) off the startup path (#20).
// Modules on the first render of "/" (contexts, Today, Home sections) import the client through
// these loaders instead of statically, so React can paint the live weather before supabase-js arrives.
// Dynamic import() returns the same module instance: there is still ONE client (src/lib/supabaseClient.ts).

/** Memoise an async loader; a failed import (flaky 4G) is forgotten so the next call retries. */
export function memoRetry(loader) {
  let pending = null;
  return () => {
    if (!pending) {
      pending = loader().catch((err) => {
        pending = null;
        throw err;
      });
    }
    return pending;
  };
}

/** Retry an async task a few times with a growing delay (for the auth restore on startup). */
export async function withRetry(task, { attempts = 3, delayMs = 800, wait = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  let lastError;
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await task();
    } catch (err) {
      lastError = err;
      if (i < attempts - 1) await wait(delayMs * (i + 1));
    }
  }
  throw lastError;
}

export const loadSupabaseModule = memoRetry(() => import("./supabaseClient"));
export const loadPhuTanApi = memoRetry(() => import("./phuTanApi"));

/** The shared Supabase client. */
export const getSupabase = async () => (await loadSupabaseModule()).supabase;
