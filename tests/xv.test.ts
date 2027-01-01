import { expect, test } from "vitest";
import { discover, registry, resolve } from "../package/ts-kernel/src/index.js";
import { connect, Environment } from "../package/ts-orm/src/index.js";
import { server } from "../services/api/src/server.js";
import { score } from "../package/addon-mizan/src/score.js";
import { readFileSync } from "node:fs";
const addons = await discover(),
  reg = registry(addons, ["mizan"]);
const sample = JSON.parse(readFileSync("apps/web/sample.json", "utf8"));
test("dependencies, extension isolation and collisions", () => {
  expect(reg.active.map((a) => a.name)).toEqual([
    "base",
    "i18n",
    "web",
    "mizan",
  ]);
  expect(reg.models.get("res.user")?.fields.mizan_reviewer.type).toBe(
    "boolean",
  );
  expect(
    registry(addons, []).models.get("res.user")?.fields.mizan_reviewer,
  ).toBeUndefined();
  expect(() => resolve(addons, ["missing"])).toThrow(/Missing/);
  expect(() =>
    resolve([{ ...addons[0], depends: [addons[0].name] }], [addons[0].name]),
  ).toThrow(/cycle/);
  expect(() =>
    registry(
      [
        ...addons,
        {
          ...addons.find((a) => a.name === "mizan")!,
          models: [],
          name: "copy",
        },
      ],
      ["mizan", "copy"],
    ),
  ).toThrow(/conflict/);
});
test("43:57 formula and boundaries", () => {
  expect(score({ positive: 4, negative: 7, neutral: 4 })).toMatchObject({
    raw: -3,
    npi: -20,
    index: -13.799621928166351,
    status: "REVIEW",
  });
  expect(score({ neutral: 1 }).index).toBeNull();
  expect(score({ positive: 43, negative: 57 }).status).toBe("HOLD");
  expect(score({ positive: 50, negative: 50 }).index).toBe(14);
  expect(
    score({ positive: 5, negative: 3, neutral: 4, unresolved: 3 }),
  ).toMatchObject({ coverage: 80, status: "HOLD" });
  for (const n of [-1, 0, 1000001, 0.5])
    expect(() => score({ positive: n })).toThrow();
});
test("metadata, ACL, actions and analysis validation", async () => {
  const app = await server(reg, undefined, "test-token");
  expect((await app.inject("/api/v1/languages")).json()).toEqual({
    fallback: "id",
    languages: { id: "Indonesia", en: "English" },
  });
  try {
    expect(
      (await app.inject("/api/v1/metadata/views/base.users")).json().model,
    ).toBe("res.user");
    expect(
      (await app.inject("/openapi.json")).json().paths["/v1/score"],
    ).toBeDefined();
    const post = (url: string, payload: object, token = "") =>
      app.inject({
        method: "POST",
        url,
        payload,
        headers: { authorization: "Bearer " + token },
      });
    const path = "/api/v1/models/mizan.analysis/actions/";
    expect((await post(path + "score", { positive: 1 })).statusCode).toBe(401);
    expect(
      (await post(path + "score", { positive: 1 }, "test-token")).json().index,
    ).toBe(100);
    expect((await post(path + "unlink", {}, "test-token")).statusCode).toBe(
      404,
    );
    expect((await post("/v1/analyses", sample)).json().score.raw).toBe(-3);
    expect(
      (await post("/v1/analyses", { ...sample, source: "" })).statusCode,
    ).toBe(422);
    expect((await post("/v1/score", { positive: -1 })).statusCode).toBe(422);
  } finally {
    await app.close();
  }
});
test.skipIf(!process.env.XV_TEST_DATABASE_URL)(
  "Postgres CRUD, ACL and rollback",
  async () => {
    const orm = await connect(reg, process.env.XV_TEST_DATABASE_URL!);
    const env = new Environment(reg, orm.em);
    try {
      const users = env.model("res.user");
      const email = crypto.randomUUID() + "@example.org";
      await expect(
        env.transaction(async () => {
          const company = await env
            .model("res.company")
            .create({ name: "Demo" });
          const { id } = await users.create({
            name: "Demo",
            company: company.id,
            email,
          });
          expect(await users.browse(id)).toMatchObject({
            name: "Demo",
            active: true,
          });
          await users.write(id, { name: "Edit" });
          expect(await users.search([["email", "=", email]])).toMatchObject([
            { name: "Edit" },
          ]);
          await expect(env.model("ir.config").search()).rejects.toThrow(
            /denied/,
          );
          await expect(
            users.search([["email", "=", { $ne: null }]]),
          ).rejects.toThrow();
          expect(
            await users.searchRead({
              domain: [["id", "=", id]],
              fields: ["name"],
            }),
          ).toEqual([{ name: "Edit" }]);
          await users.unlink(id);
          expect(await users.search([["id", "=", id]])).toHaveLength(0);
          await users.create({ name: "Rollback", email });
          await expect(
            env.model("mizan.analysis").create({ payload: {}, result: {} }),
          ).rejects.toThrow("Invalid analysis");
          throw Error("rollback");
        }),
      ).rejects.toThrow("rollback");
      expect(await users.search([["email", "=", email]])).toHaveLength(0);
    } finally {
      await orm.close();
    }
  },
);

import { localSetup } from "../package/addon-auth/src/local.js";
import type { FastifyRequest } from "fastify";
import { vi } from "vitest";

test("automatic setup requires an opted-in local browser and same origin", () => {
  const request = (address = "127.0.0.1", extra = {}) =>
    localSetup({
      raw: { socket: { remoteAddress: address, localPort: 3000 } },
      method: "POST",
      protocol: "http",
      headers: {
        host: "127.0.0.1:3000",
        origin: "http://127.0.0.1:3000",
        ...extra,
      },
    } as FastifyRequest);
  try {
    vi.stubEnv("XV_LOCAL_ONBOARDING", "0");
    expect(request()).toBe(false);
    vi.stubEnv("XV_LOCAL_ONBOARDING", "1");
    expect(request()).toBe(true);
    expect(request("192.0.2.1")).toBe(false);
    expect(request(undefined, { origin: undefined })).toBe(false);
    expect(request(undefined, { origin: "http://other.invalid" })).toBe(false);
    expect(request(undefined, { "x-forwarded-host": "other.invalid" })).toBe(
      false,
    );
    expect(request(undefined, { host: "other.invalid" })).toBe(false);
  } finally {
    vi.unstubAllEnvs();
  }
});

import { resolveLocale } from "../package/addon-i18n/src/locale.js";
test("explicit language wins, auto respects supported regional preferences", () => {
  expect(resolveLocale("auto", ["fr", "en-US", "id"])).toBe("en");
  expect(resolveLocale("auto", ["id_ID", "en"])).toBe("id");
  expect(resolveLocale("id", ["en"])).toBe("id");
  expect(resolveLocale("en", ["id"])).toBe("en");
  expect(resolveLocale(null, ["fr"])).toBe("id");
});

test("company board validates form references and stamps authors server-side", () => {
  const workspace = registry(addons, ["community"]);
  const model = "community.post";
  expect(workspace.models.get(model)?.scoped).toBe(true);
  const create = workspace.prepareCreate.get(model)!;
  const actor = {
    id: 4,
    company: 1,
    superuser: false,
    email: "member@example.test",
    permissions: [],
    groups: [],
    name: "Member",
  };
  expect(
    create(
      {
        title: " News ",
        body: "Message",
        author: "Admin",
        published: "forged",
      },
      actor,
    ),
  ).toMatchObject({
    title: "News",
    body: "Message",
    author: "Member",
    published: expect.stringMatching(/^\d{4}-/),
  });
  expect(() => create({ title: " ", body: "x" }, actor)).toThrow(
    "Invalid post",
  );
  expect(() => create({ title: "Ok", body: "x" })).toThrow("Select a company");
  expect(() =>
    registry(
      [
        ...addons,
        {
          name: "bad",
          title: "test",
          version: "1",
          depends: ["community"],
          views: [
            {
              id: "bad.feed",
              model,
              type: "list",
              title: "bad",
              fields: ["title"],
              form: "base.users",
            },
          ],
        },
      ],
      ["bad"],
    ),
  ).toThrow("Invalid create form");
});
