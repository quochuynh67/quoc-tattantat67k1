import { test } from "node:test";
import assert from "node:assert/strict";
import { initPrerenderShell, removePrerenderShell, SHELL_ID } from "./shell.js";

function fakeDoc() {
  const node = { removed: false, remove() { this.removed = true; doc.present = false; } };
  const doc = { present: true, getElementById: (id) => (id === SHELL_ID && doc.present ? node : null), node };
  return doc;
}

test("other routes drop the shell immediately", () => {
  const doc = fakeDoc();
  initPrerenderShell({ doc, path: "/news", setTimer: () => assert.fail("no timer expected") });
  assert.equal(doc.node.removed, true);
});

test("home keeps the shell and arms a safety timer", () => {
  const doc = fakeDoc();
  let timer;
  initPrerenderShell({ doc, path: "/", setTimer: (fn) => { timer = fn; } });
  assert.equal(doc.node.removed, false);
  timer();
  assert.equal(doc.node.removed, true);
});

test("removePrerenderShell is a no-op without a shell", () => {
  const doc = fakeDoc();
  removePrerenderShell(doc);
  removePrerenderShell(doc);
  assert.equal(doc.present, false);
});
