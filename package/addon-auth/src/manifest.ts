import { localSetup } from "./local.js";
import { defineAddon, fail } from "../../ts-kernel/src/index.js";
import { object, id } from "../../ts-orm/src/index.js";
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
      if (process.env.XV_LOCAL_ONBOARDING === "1" && req.url === "/")
        reply.header("Content-Security-Policy", "frame-ancestors 'none'");
      const user = await identify(em, req.cookies[key]);
      if (user) {
        const expected = req.headers["x-xv-company"];
        if (expected !== undefined && String(user.company) !== expected)
          fail("Company changed. Reload.", 409);
        req.xv = env.as(user);
      }
    });
    app.get("/api/v1/auth/session", async (req) => {
      const [state] = await em.execute(
        "select initialized from xv_auth_install",
      );
      return {
        onboarding: !state.initialized,
        localSetup: !state.initialized && localSetup(req),
        user: req.xv?.user ?? null,
      };
    });
    app.post("/api/v1/auth/company", async (req) => {
      const actor = req.xv?.user ?? fail("Login required", 401);
      const company = id(object(req.body).company);
      if (!actor.companies?.some((c) => c.id === company))
        fail("Company denied", 403);
      await em.execute(
        "update xv_auth_session set company_id=? where digest=?",
        [company, digest(req.cookies[key]!)],
      );
      return { ok: true };
    });
    app.post("/api/v1/auth/onboard", limited, async (req) => {
      const data = object(req.body);
      await em.transactional(async (tx) => {
        // Issue and consume the one-time code atomically without exposing it.
        if (data.code === undefined && localSetup(req)) {
          data.code = await manage(tx, env.registry, ["setup"]);
        }
        await onboard(tx, env.registry, data);
      });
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
    app.get("/api/v1/auth/admin", { onRequest: requireAdmin }, async (req) => ({
      workspaces: await em.execute(
        "select id,name from xv_workspace order by id",
      ),
      scoped: [...env.registry.models.values()]
        .filter((m) => m.scoped)
        .map((m) => m.name),
      users: await em.execute(
        `select u.email,u.name,array(select company_id from xv_company_access where user_id=u.id) as companies,exists(select 1 from xv_auth_superuser s where s.user_id=u.id) as superuser,
 coalesce(array_agg(m.code) filter(where m.code is not null),'{}') as groups
 from xv_res_user u join xv_auth_password p on p.user_id=u.id left join xv_auth_member m on u.id=m.user_id and m.company_id=? group by u.id order by u.name`,
        [req.xv!.user!.company],
      ),
      groups: await em.execute(
        `select g.code,coalesce(array_agg(a.model||':'||a.operation||case when a.own_only then ' (milik sendiri)' else '' end) filter(where a.model is not null),'{}') as permissions from xv_auth_group g left join xv_auth_grant a on a.code=g.code group by g.code order by g.code`,
      ),
      operations: [
        ...[...env.registry.models.values()].flatMap((m) =>
          m.access
            .filter(
              (op) =>
                ![
                  "res.user",
                  "res.group",
                  "res.company",
                  "res.language",
                  "res.country",
                  "res.currency",
                ].includes(m.name) || op === "read",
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
          "company",
          "workspace",
          "allow",
          "deny",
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
        await manage(tx, env.registry, args, password, req.xv!.user!.company);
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
          req.xv.user!.company,
        );
    });
  },
});
