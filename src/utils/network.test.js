import { test } from "node:test";
import assert from "node:assert/strict";
import { isConstrainedConnection } from "./network.js";

test("isConstrainedConnection flags Data Saver and 2G/3G only", () => {
  assert.equal(isConstrainedConnection(undefined), false);
  assert.equal(isConstrainedConnection({ effectiveType: "4g" }), false);
  assert.equal(isConstrainedConnection({ effectiveType: "3g" }), true);
  assert.equal(isConstrainedConnection({ effectiveType: "slow-2g" }), true);
  assert.equal(isConstrainedConnection({ effectiveType: "4g", saveData: true }), true);
});
