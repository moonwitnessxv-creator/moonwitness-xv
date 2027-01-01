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

import { client, ClientError } from "../dist/package/ts-client/index.js";
test("client carries company scope through metadata, models and admin", async (context) => {
  const calls = [];
  context.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push({ url, options });
    return new Response("[]", { status: url.endsWith("/read") ? 403 : 200 });
  });
  const api = client("", 19);
  await api.workspace();
  await api.model("community.post").search({ newest: true, limit: 11 });
  await api.admin();
  await assert.rejects(
    api.model("community.post").read(1),
    (err) => err instanceof ClientError && err.status === 403,
  );
  assert.equal(calls[0].url, "/api/v1/metadata/workspace");
  assert.equal(calls[1].url, "/api/v1/models/community.post/search");
  assert.deepEqual(JSON.parse(calls[1].options.body), {
    newest: true,
    limit: 11,
  });
  assert.ok(calls.every((c) => c.options.headers["X-XV-Company"] === "19"));
});
