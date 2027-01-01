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
const menuPath = "/api/v1/metadata/workspace";
const workspace = async (token) =>
  (await send(menuPath, undefined, token)).json();
await send(menuPath, undefined, "", 401);
assert.deepEqual(await workspace(writer), []);
const posts = models + "community.post/";
const community = (await workspace(root)).find(
  (r) => r.view.model === "community.post",
);
if (community) {
  assert.deepEqual(community.create.fields, ["title", "body"]);
  await send(posts + "create", { title: "News", body: "Hello" }, writer, 403);
  await operate(["grant", "editors", "community.post", "read", "own"]);
  assert.equal((await workspace(writer))[0].create, undefined);
  await operate(["grant", "editors", "community.post", "create"]);
  assert.ok((await workspace(writer))[0].create);
  await send(posts + "create", { title: "Admin", body: "Hello" }, root);
  await send(
    posts + "create",
    { title: "Test", body: "Hello", author: "Fake" },
    writer,
  );
  const list = await (
    await send(posts + "search", { fields: ["author"], newest: true }, writer)
  ).json();
  assert.deepEqual(list, [{ author: "Writer" }]);
}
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
// SCOPE
const session = async (token) =>
  (await (await send(auth + "session", undefined, token)).json()).user;
const original = (await session(root)).company;
await operate(["workspace", "Cabang"]);
const ws = (
  await (await send(auth + "admin", undefined, root)).json()
).workspaces.at(-1);
await operate(["company", "Cabang A", String(ws.id)]);
await operate(["company", "Cabang B", String(ws.id)]);
const [other, sibling] = (await session(root)).companies.slice(-2);
assert.notEqual(
  other.workspace_id,
  (await session(root)).companies[0].workspace_id,
);
const change = (token, company, status = 200) =>
  send(auth + "company", { company }, token, status);
await change(writer, other.id, 403);
const partners = models + "res.partner/";
const list = async (token, domain = []) =>
  (await send(partners + "search", { domain }, token)).json();
const create = async (token, name) =>
  (await send(partners + "create", { name }, token)).json();
const edit = async (token, key, method, status) => {
  const r = await fetch(base + partners + key, {
    method,
    headers: { cookie: token, "Content-Type": "application/json" },
    body: '{"name":"Edited"}',
  });
  assert.equal(r.status, status, method);
};
for (const op of ["read", "write", "delete"])
  await operate(["grant", "editors", "res.partner", op, "own"]);
await operate(["grant", "editors", "res.partner", "create"]);
const own = await create(writer, "Mine"),
  another = await create(root, "Other");
assert.deepEqual(
  (await list(writer)).map((r) => r.id),
  [own.id],
);
await send(partners + "read", { id: another.id }, writer, 404);
await edit(writer, another.id, "PATCH", 404);
await edit(writer, another.id, "DELETE", 404);
await edit(writer, own.id, "PATCH", 200);
await send(
  partners + "create",
  { name: "Spoof", xv_company: other.id },
  writer,
  400,
);
await operate(["grant", "editors", "res.partner", "read", "all"]);
assert.equal((await list(writer)).length, 2);
await operate(["allow", member.email, String(other.id)]);
await change(root, other.id);
if (community)
  assert.deepEqual(await (await send(posts + "search", {}, root)).json(), []);
await change(writer, other.id);
await send(partners + "search", {}, writer, 403);
await operate(["add", member.email, "editors"]);
assert.deepEqual(await list(writer), []);
await send(partners + "read", { id: own.id }, writer, 404);
await edit(writer, own.id, "PATCH", 404);
await edit(writer, own.id, "DELETE", 404);
assert.deepEqual(await list(root), []);
assert.deepEqual(
  await (await send(models + "mizan.analysis/search", {}, root)).json(),
  [],
);
const branch = await create(writer, "Branch");
await change(root, sibling.id);
assert.deepEqual(await list(root), []);
await change(writer, sibling.id, 403);
await operate(["deny", member.email, String(other.id)]);
await send(partners + "search", {}, writer, 403);
await change(writer, original);
await change(root, original);
assert.deepEqual(await list(writer, [["id", "=", branch.id]]), []);
await edit(writer, own.id, "DELETE", 200);
console.log("Workspace, company selection, group scope and owner rules OK");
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
