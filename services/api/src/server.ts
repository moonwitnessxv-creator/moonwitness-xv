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
  const provider = reg.active.find((a) => a.security);
  if (orm && !provider) {
    const [row] = await orm.em.execute(
      "select to_regclass('xv_company_scope') is not null as protected",
    );
    if (row.protected) {
      await orm.close();
      fail("This database requires the auth addon");
    }
  }
  const env =
    orm && new Environment(reg, orm.em, await provider?.systemActor?.(orm.em));
  app.addHook("onClose", async () => {
    await orm?.close();
  });
  app.setErrorHandler(
    (err: Error & { statusCode?: number; code?: string }, req, reply) => {
      const status =
        err.statusCode ??
        (["23505", "23503"].includes(err.code ?? "") ? 409 : 500);
      if (status >= 500) req.log.error(err);
      reply.code(status).send({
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
  const security = provider?.security;
  if (security && orm && env) await security(app, orm, env);
  app.decorateRequest("xv", undefined);
  app.get("/openapi.json", () => app.swagger());
  app.get("/api/v1/health", () => ({
    addons: reg.active.map((a) => a.name),
    persistence: !!env,
    authentication: !!(security && env),
  }));
  app.register(
    async (api) => {
      api.get("/metadata/workspace", (req) => {
        if (security && !req.xv) fail("Login required", 401);
        const context = req.xv ?? env;
        if (!context || (security && !context.user?.company)) return [];
        return reg.menus.flatMap((menu) => {
          const view = reg.views.get(menu.view)!;
          const model = reg.models.get(view.model)!;
          const allowed = (op: "read" | "create") =>
            model.access.includes(op) && context.allows(model.name, op);
          if (!allowed("read")) return [];
          const form = allowed("create")
            ? reg.views.get(view.form ?? view.id)
            : undefined;
          const create = form?.type === "form" ? form : undefined;
          const keys = new Set([...view.fields, ...(create?.fields ?? [])]);
          return [
            {
              menu,
              view,
              create,
              fields: Object.fromEntries(
                [...keys].map((key) => [key, model.fields[key]]),
              ),
            },
          ];
        });
      });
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
            if (security) {
              if (!r.xv) fail("Login required", 401);
              return;
            }
            const got = Buffer.from(r.headers.authorization ?? ""),
              expected = Buffer.from("Bearer " + token);
            if (
              !token ||
              got.length !== expected.length ||
              !timingSafeEqual(got, expected)
            )
              fail("Unauthorized", 401);
          });
          const records = (r: import("fastify").FastifyRequest<Params>) =>
            (r.xv ?? env)?.model(r.params.model) ??
            fail("Database required", 503);
          type Params = {
            Params: { model: string; id: string; action: string };
          };
          models.post<Params>("/:model/search", (r) => {
            return records(r).searchRead(object(r.body));
          });
          models.post<Params>("/:model/read", (r) =>
            records(r).browse(id(object(r.body).id)),
          );
          models.post<Params>("/:model/create", (r) =>
            records(r).create(r.body),
          );
          models.patch<Params>("/:model/:id", (r) =>
            records(r).write(Number(r.params.id), r.body),
          );
          models.delete<Params>("/:model/:id", (r) =>
            records(r).unlink(Number(r.params.id)),
          );
          models.post<Params>("/:model/actions/:action", (r) => {
            const action =
              reg.actions.get(r.params.model + ":" + r.params.action) ??
              fail("Unknown action", 404);
            if (r.xv && !r.xv.allows(action.model, "action:" + action.name))
              fail("Access denied", 403);
            return action.run(r.body, r.xv ?? env);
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
