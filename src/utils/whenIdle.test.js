import { test } from "node:test";
import assert from "node:assert/strict";
import { whenIdle } from "./whenIdle.js";

const fakeWin = (readyState) => {
  const listeners = {};
  return {
    document: { readyState },
    addEventListener: (t, fn) => { listeners[t] = fn; },
    removeEventListener: (t) => { delete listeners[t]; },
    requestIdleCallback: (fn) => setTimeout(fn, 0),
    fire: (t) => listeners[t]?.(),
  };
};

test("runs once after load + idle", async () => {
  const win = fakeWin("loading");
  let n = 0;
  whenIdle(() => { n += 1; }, { win, timeoutMs: 1000 });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(n, 0);
  win.fire("load");
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(n, 1);
});

test("timeout runs the task even if load never fires", async () => {
  const win = fakeWin("loading");
  let n = 0;
  whenIdle(() => { n += 1; }, { win, timeoutMs: 20 });
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(n, 1);
});

test("cancel prevents the task", async () => {
  const win = fakeWin("complete");
  let n = 0;
  const cancel = whenIdle(() => { n += 1; }, { win, timeoutMs: 20 });
  cancel();
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(n, 0);
});
