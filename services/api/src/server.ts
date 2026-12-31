import Fastify from "fastify";
import swagger from "@fastify/swagger";
import { timingSafeEqual } from "node:crypto";
import { fail, type Registry } from "../../../package/ts-kernel/src/index.js";
import {
  Environment,
  connect,
  object,
  id,
} from "../../../package/ts-orm/src/index.js";
export async function server(reg: Registry, url?: string, token?: string) {
  const app = Fastify({
    ajv: { customOptions: { removeAdditional: false, coerceTypes: false } },
  });
  const orm = url ? await connect(reg, url) : undefined;
  const env = orm && new Environment(reg, orm.em);
  app.addHook("onClose", async () => {
    await orm?.close();
  });
  app.setErrorHandler(
    (err: Error & { statusCode?: number; code?: string }, req, reply) => {
      const status =
        err.statusCode ??
        (["23505", "23503"].includes(err.code ?? "") ? 409 : 500);
      if (status >= 500) req.log.error(err);
      reply
        .code(status)
        .send({
          error:
            status >= 500
              ? "Internal error"
              : status === 409
                ? "Record conflict"
                : err.message,
        });
    },
  );
  await app.register(swagger);
  app.get("/openapi.json", () => app.swagger());
  app.get("/api/v1/health", () => ({
    addons: reg.active.map((a) => a.name),
    persistence: !!env,
  }));
  app.register(
    async (api) => {
      api.get("/metadata/models", () => [...reg.models.values()]);
      api.get<{ Params: { model: string } }>(
        "/metadata/models/:model",
        (r) => reg.models.get(r.params.model) ?? fail("Unknown model", 404),
      );
      api.get<{ Params: { id: string } }>(
        "/metadata/views/:id",
        (r) => reg.views.get(r.params.id) ?? fail("Unknown view", 404),
      );
      api.get("/metadata/menus", () => reg.menus);
      api.get("/addons", () =>
        reg.active.map(({ name, title, version, depends }) => ({
          name,
          title,
          version,
          depends,
        })),
      );
      api.register(
        async (models) => {
          models.addHook("onRequest", async (r) => {
            const got = Buffer.from(r.headers.authorization ?? ""),
              expected = Buffer.from("Bearer " + token);
            if (
              !token ||
              got.length !== expected.length ||
              !timingSafeEqual(got, expected)
            )
              fail("Unauthorized", 401);
          });
          const records = (name: string) =>
            env?.model(name) ?? fail("Database required", 503);
          type Params = {
            Params: { model: string; id: string; action: string };
          };
          models.post<Params>("/:model/search", (r) => {
            return records(r.params.model).searchRead(object(r.body));
          });
          models.post<Params>("/:model/read", (r) =>
            records(r.params.model).browse(id(object(r.body).id)),
          );
          models.post<Params>("/:model/create", (r) =>
            records(r.params.model).create(r.body),
          );
          models.patch<Params>("/:model/:id", (r) =>
            records(r.params.model).write(Number(r.params.id), r.body),
          );
          models.delete<Params>("/:model/:id", (r) =>
            records(r.params.model).unlink(Number(r.params.id)),
          );
          models.post<Params>("/:model/actions/:action", (r) => {
            const action =
              reg.actions.get(r.params.model + ":" + r.params.action) ??
              fail("Unknown action", 404);
            return action.run(r.body, env);
          });
        },
        { prefix: "/models" },
      );
    },
    { prefix: "/api/v1" },
  );
  for (const addon of reg.active) addon.register?.(app, env);
  return app;
}
