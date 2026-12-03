import { test } from "node:test";
import assert from "node:assert/strict";
import { memoRetry, withRetry } from "./lazySupabase.js";

test("memoRetry shares one pending load", async () => {
  let calls = 0;
  const load = memoRetry(async () => { calls += 1; return { n: calls }; });
  const [a, b] = await Promise.all([load(), load()]);
  assert.equal(a, b);
  assert.equal(calls, 1);
});

test("memoRetry forgets a failed load so the next call retries", async () => {
  let calls = 0;
  const load = memoRetry(async () => { calls += 1; if (calls === 1) throw new Error("offline"); return "ok"; });
  await assert.rejects(load(), /offline/);
  assert.equal(await load(), "ok");
  assert.equal(calls, 2);
});

test("withRetry retries then gives up with the last error", async () => {
  let calls = 0;
  const waits = [];
  const ok = await withRetry(async () => { calls += 1; if (calls < 3) throw new Error("x"); return 1; }, { wait: async (ms) => waits.push(ms) });
  assert.equal(ok, 1);
  assert.deepEqual(waits, [800, 1600]);
  await assert.rejects(withRetry(async () => { throw new Error("down"); }, { attempts: 2, wait: async () => {} }), /down/);
});
