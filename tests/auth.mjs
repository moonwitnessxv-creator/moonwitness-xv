// Only run against an empty, disposable database.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
const base = "http://127.0.0.1:" + (process.env.PORT ?? 8080);
const auth = "/api/v1/auth/";
const models = "/api/v1/models/";
const setup = process.env.XV_TEST_SETUP;
assert.ok(setup);
async function send(path, body, cookie = "", status = 200) {
  const response = await fetch(base + path, {
    method: body ? "POST" : "GET",
    headers: { cookie, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  assert.equal(response.status, status, path + " status " + response.status);
  return response;
}
const random = () => randomBytes(24).toString("hex");
const admin = { email: "admin@example.invalid", password: random() };
const member = { email: "writer@example.invalid", password: random() };
const cookie = async (credentials) => {
  const response = await send(auth + "login", credentials);
  const header = response.headers.get("set-cookie");
  assert.match(header, /HttpOnly/i);
  assert.match(header, /SameSite=Strict/i);
  return header.split(";")[0];
};
const onboarding = { ...admin, name: "Admin", code: setup };
assert.equal((await (await send(auth + "session")).json()).onboarding, true);
await send(auth + "onboard", { ...onboarding, code: "wrong" }, "", 403);
await send(auth + "onboard", onboarding);
await send(auth + "onboard", onboarding, "", 403);
await send(auth + "login", { ...admin, password: random() }, "", 401);
const root = await cookie(admin);
const operate = (args, password) =>
  send(auth + "admin", { args, password }, root);
await operate(["create", member.email, "Writer"], member.password);
await operate(["group", "editors"]);
await operate(["add", member.email, "editors"]);
const writer = await cookie(member);
await send(auth + "admin", { args: ["promote", member.email] }, writer, 403);
const search = models + "res.user/search";
await send(search, {}, "", 401);
await send(search, {}, writer, 403);
await operate(["grant", "editors", "res.user", "read"]);
const users = await (await send(search, {}, writer)).json();
assert.ok(users.some((u) => u.name === "System Bot" && !u.active));
assert.ok(users.every((u) => !u.password && !u.digest));
await operate(["revoke", "editors", "res.user", "read"]);
await send(search, {}, writer, 403);
const sample = await (await fetch(base + "/sample.json")).json();
await send("/v1/analyses", sample, "", 401);
await send("/v1/analyses", sample, writer, 403);
await operate(["grant", "editors", "mizan.analysis", "create"]);
const saved = await (await send("/v1/analyses", sample, writer)).json();
assert.ok(saved.id);
assert.equal(saved.score.raw, -3);
assert.equal(saved.score.index.toFixed(2), "-13.80");
assert.equal(
  (await (await send("/v1/score", { unresolved: 1 })).json()).status,
  "HOLD",
);
await send(
  models + "mizan.analysis/actions/score",
  { positive: 1 },
  writer,
  403,
);
await operate(["grant", "editors", "mizan.analysis", "action:score"]);
await send(models + "mizan.analysis/actions/score", { positive: 1 }, writer);
await operate(["remove", member.email, "editors"]);
await send("/v1/analyses", sample, writer, 403);
await send(auth + "admin", { args: ["demote", admin.email] }, root, 409);
await operate(["promote", member.email]);
await send(auth + "admin", undefined, writer);
await operate(["demote", member.email]);
await send(auth + "admin", undefined, writer, 403);
await send(auth + "logout", {}, writer);
await send(search, {}, writer, 401);
assert.equal(
  (await (await send(auth + "session", undefined, root)).json()).user.superuser,
  true,
);
await send(auth + "logout", {}, root);
console.log("Onboarding, System Bot, sessions and group permissions OK");
