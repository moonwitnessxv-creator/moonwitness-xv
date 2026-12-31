import { defineAddon, fail } from "../../ts-kernel/src/index.js";
import { object } from "../../ts-orm/src/index.js";
import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import {
  manage,
  login,
  identify,
  digest,
  migrate,
  onboard,
  audit,
} from "./store.js";

export default defineAddon({
  name: "auth",
  title: "Autentikasi",
  version: "1.0.0",
  depends: ["base"],
  migrate,
  async systemActor(em) {
    const [bot] = await em.execute(
      "select id,name,email from xv_auth_install i join xv_res_user u on i.bot_id=u.id",
    );
    if (!bot) fail("Run xv db migrate");
    return {
      id: bot.id,
      name: bot.name,
      email: bot.email,
      superuser: false,
      groups: [],
      permissions: [],
    };
  },
  async security(app, orm, env) {
    const em = orm.em;
    await app.register(cookie);
    await app.register(rateLimit, { global: false });
    const limited = {
      config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
    };
    const key = "xv_session";
    app.addHook("onRequest", async (req, reply) => {
      if (
        req.method !== "GET" &&
        req.method !== "HEAD" &&
        req.method !== "OPTIONS" &&
        req.headers["x-xv-request"] !== "1" &&
        !req.headers["content-type"]?.match(/^application\/json(?:;|$)/i)
      )
        fail("JSON required", 403);
      if (
        req.headers["sec-fetch-site"] === "cross-site" &&
        req.method !== "GET"
      )
        fail("Cross-site request", 403);
      if (req.url.startsWith("/api/") || req.url.startsWith("/v1/"))
        reply.header("Cache-Control", "no-store");
      const user = await identify(em, req.cookies[key]);
      if (user) req.xv = env.as(user);
    });
    app.get("/api/v1/auth/session", async (req) => {
      const [state] = await em.execute(
        "select initialized from xv_auth_install",
      );
      return { onboarding: !state.initialized, user: req.xv?.user ?? null };
    });
    app.post("/api/v1/auth/onboard", limited, async (req) => {
      await em.transactional((tx) =>
        onboard(tx, env.registry, object(req.body)),
      );
      return { ok: true };
    });
    app.post("/api/v1/auth/login", limited, async (req, reply) => {
      const { email, password } = object(req.body);
      const token = await login(em, email, password);
      if (req.cookies[key])
        await em.execute("delete from xv_auth_session where digest=?", [
          digest(req.cookies[key]!),
        ]);
      reply.setCookie(key, token, {
        path: "/",
        maxAge: 28800,
        httpOnly: true,
        sameSite: "strict",
        secure:
          req.protocol === "https" || process.env.XV_SECURE_COOKIE === "1",
      });
      return { ok: true };
    });
    app.post("/api/v1/auth/logout", async (req, reply) => {
      await em.execute("delete from xv_auth_session where digest=?", [
        digest(req.cookies[key] ?? ""),
      ]);
      reply.clearCookie(key, { path: "/" });
      return { ok: true };
    });
    const requireAdmin = async (req: import("fastify").FastifyRequest) => {
      if (!req.xv?.user?.superuser) fail("Superuser required", 403);
    };
    app.get("/api/v1/auth/admin", { onRequest: requireAdmin }, async () => ({
      users:
        await em.execute(`select u.email,u.name,exists(select 1 from xv_auth_superuser s where s.user_id=u.id) as superuser,
 coalesce(array_agg(m.code) filter(where m.code is not null),'{}') as groups
 from xv_res_user u join xv_auth_password p on p.user_id=u.id left join xv_auth_member m on u.id=m.user_id group by u.id order by u.name`),
      groups: await em.execute(
        `select g.code,coalesce(array_agg(a.model||':'||a.operation) filter(where a.model is not null),'{}') as permissions from xv_auth_group g left join xv_auth_grant a on a.code=g.code group by g.code order by g.code`,
      ),
      operations: [
        ...[...env.registry.models.values()].flatMap((m) =>
          m.access
            .filter(
              (op) =>
                !["res.user", "res.group"].includes(m.name) || op === "read",
            )
            .map((op) => [m.name, op]),
        ),
        ...[...env.registry.actions.values()].map((a) => [
          a.model,
          "action:" + a.name,
        ]),
      ],
    }));
    app.post("/api/v1/auth/admin", { onRequest: requireAdmin }, async (req) => {
      const { args, password } = object(req.body);
      if (
        !Array.isArray(args) ||
        ![
          "create",
          "group",
          "add",
          "remove",
          "grant",
          "revoke",
          "promote",
          "demote",
        ].includes(args[0]) ||
        args.some((v) => typeof v !== "string" || v.length > 255) ||
        (password !== undefined && typeof password !== "string")
      )
        fail("Invalid command");
      if (
        args[0] === "demote" &&
        typeof args[1] === "string" &&
        args[1].toLowerCase() === req.xv!.user!.email
      )
        fail("Cannot demote yourself", 409);
      await em.transactional(async (tx) => {
        await manage(tx, env.registry, args, password);
        await audit(tx, "auth." + args[0], req.xv!.user!.id);
      });
      return { ok: true };
    });
    app.addHook("onResponse", async (req, reply) => {
      if (
        req.xv &&
        reply.statusCode < 400 &&
        ["POST", "PATCH", "DELETE"].includes(req.method)
      )
        await audit(
          em,
          req.method + " " + req.routeOptions.url,
          req.xv.user!.id,
        );
    });
  },
});
