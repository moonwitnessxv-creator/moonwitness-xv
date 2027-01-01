import { scaffold, types } from "./generate.js";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { discover, registry, fail } from "../../package/ts-kernel/src/index.js";
import { connect } from "../../package/ts-orm/src/index.js";
import { server } from "../../services/api/src/server.js";
const [command, sub, arg] = process.argv.slice(2);
const path = ".xv/addons.json";
const addons = await discover();
const roots: string[] = existsSync(path)
  ? JSON.parse(readFileSync(path, "utf8"))
  : ["base", "auth", "web", "mizan", "community"];
const reg = registry(addons, roots);
const url = process.env.DATABASE_URL;
const print = (value: unknown) => console.log(JSON.stringify(value, null, 2));
const metadata = () => ({
  models: [...reg.models.values()],
  views: [...reg.views.values()],
  menus: reg.menus,
});
async function database(target = reg, mode = "migrate") {
  const orm = await connect(target, url ?? fail("Set DATABASE_URL"));
  try {
    if (mode === "migrate")
      for (const model of target.models.values())
        if (model.migration)
          await orm.em
            .getConnection()
            .execute(readFileSync(model.migration, "utf8"));
    const sql = await orm.schema.getUpdateSchemaSQL({
      safe: true,
      dropTables: false,
      wrap: false,
    });
    if (mode === "status") return console.log(sql || "Up to date");
    if (mode === "migrate" && sql) {
      if (/\b(drop|truncate)\b|alter column/i.test(sql))
        fail("Review migration with xv db status");
      await orm.em.transactional(async (em) => {
        await em.execute(sql);
      });
    }
    await orm.em.transactional(async (em) => {
      if (mode === "migrate")
        for (const addon of target.active) await addon.migrate?.(em, target);
      for (const [table, items] of Object.entries({
        xv_ir_model: [...target.models.values()],
        xv_ir_model_field: [...target.models.values()].flatMap((m) =>
          Object.entries(m.fields).map(([k, f]) => ({
            name: m.name + "." + k,
            ...f,
          })),
        ),
        xv_ir_addon: addons.map(({ name, title, version, depends }) => ({
          name,
          title,
          version,
          depends,
          state: target.active.some((a) => a.name === name)
            ? "INSTALLED"
            : "DISABLED",
        })),
        xv_ir_view: [...target.views.values()].map((v) => ({
          ...v,
          name: v.id,
        })),
        xv_ir_menu: target.menus.map((m) => ({ ...m, name: m.view })),
        xv_ir_access: [...target.models.values()].map((m) => ({
          name: m.name,
          access: m.access,
        })),
        xv_ir_action: [...target.actions.keys()].map((name) => ({ name })),
      })) {
        for (const item of items)
          await em.execute(
            "insert into " +
              table +
              " (name,metadata) values (?, ?::jsonb) on conflict(name) do update set metadata=excluded.metadata",
            [item.name, JSON.stringify(item)],
          );
      }
    });
  } finally {
    await orm.close();
  }
}
if (command === "auth") {
  if (!reg.active.some((a) => a.name === "auth")) fail("Install auth first");
  const { manage, audit } =
    await import("../../package/addon-auth/src/store.js");
  const orm = await connect(reg, url ?? fail("Set DATABASE_URL"));
  try {
    const code = await orm.em.transactional(async (tx) => {
      const result = await manage(
        tx,
        reg,
        process.argv.slice(3),
        process.env.XV_PASSWORD,
      );
      if (sub !== "setup") await audit(tx, "auth." + sub);
      return result;
    });
    if (code) console.log(code);
  } finally {
    await orm.close();
  }
} else if (command === "start" || command === "dev") {
  const app = await server(reg, url, process.env.XV_ADMIN_TOKEN);
  console.log(
    await app.listen({
      port: Number(process.env.PORT ?? 8080),
      host: process.env.HOST ?? "127.0.0.1",
    }),
  );
} else if (command === "addon" && sub === "create") scaffold(arg);
else if (command === "types" && sub === "generate") types(reg);
else if (command === "addon" && sub === "list") {
  print(
    addons.map((a) => ({
      name: a.name,
      version: a.version,
      enabled: reg.active.includes(a),
    })),
  );
} else if (
  command === "init" ||
  (command === "addon" && ["install", "disable", "upgrade"].includes(sub))
) {
  if (command === "addon" && !addons.some((a) => a.name === arg))
    fail("Unknown addon");
  if (
    sub === "disable" &&
    (arg === "base" ||
      arg === "auth" ||
      reg.active.some((a) => a.depends.includes(arg)))
  )
    fail("Required addon");
  const next =
    command === "init"
      ? roots
      : sub === "disable"
        ? roots.filter((n) => n !== arg)
        : [...new Set([...roots, arg])];
  const target = registry(addons, next);
  if (url) await database(target);
  mkdirSync(".xv", { recursive: true });
  writeFileSync(path, JSON.stringify(target.active.map((a) => a.name)));
  print(target.active.map((a) => a.name));
} else if (command === "db" && ["migrate", "seed", "status"].includes(sub))
  await database(reg, sub);
else if (command === "model" && sub === "list") print([...reg.models.keys()]);
else if (command === "model" && sub === "inspect")
  print(reg.models.get(arg) ?? fail("Unknown model"));
else if (command === "registry" && sub === "inspect") print(metadata());
else if (command === "metadata" && sub === "generate") {
  mkdirSync(".xv", { recursive: true });
  writeFileSync(".xv/metadata.json", JSON.stringify(metadata(), null, 2));
} else
  fail(
    "Usage: xv init | start | addon create/list/install/upgrade/disable | model list/inspect | db status/migrate/seed | registry inspect | metadata generate | types generate",
  );
