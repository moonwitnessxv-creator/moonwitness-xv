import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { counts } from "../dist/package/ts-client/index.js";
test("baseline and pending revision", () => {
  const data = JSON.parse(readFileSync("dist/sample.json"));
  assert.deepEqual(counts(data), {
    positive: 4,
    negative: 7,
    neutral: 4,
    unresolved: 0,
  });
  data.atoms[0].charge = "?";
  assert.equal(counts(data).unresolved, 1);
});
