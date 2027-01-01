import type { EntityManager, MikroORM } from "@mikro-orm/postgresql";
declare module "fastify" {
  interface FastifyRequest {
    xv?: Environment;
  }
}
import { describe, type XVModel } from "./decorators.js";
export { model, extend, XVModel } from "./decorators.js";
import type { FastifyInstance } from "fastify";
import type { Environment } from "../../ts-orm/src/index.js";
import { readdirSync } from "node:fs";

export type Field = {
  type: string;
  required?: boolean;
  unique?: boolean;
  default?: unknown;
  target?: string;
};
const prop =
  (type: string) =>
  (options: Omit<Field, "type"> = {}): Field => ({ ...options, type });
export const fields = {
  char: prop("string"),
  text: prop("text"),
  boolean: prop("boolean"),
  integer: prop("integer"),
  json: prop("json"),
  many2one: (target: string, required = false) => ({
    type: "integer",
    target,
    required,
  }),
};
export type Operation = "read" | "create" | "write" | "delete";
export type Model = {
  name: string;
  fields: Record<string, Field>;
  access: Operation[];
  table?: string;
  migration?: string;
  scoped?: boolean;
};
export type View = {
  id: string;
  model: string;
  title: string;
  fields: string[];
  type: "list" | "form";
  layout?: "table" | "board";
  columns?: {
    field: string;
    key?: string;
    title: string;
    format?: "percent" | "status";
  }[];
  form?: string;
};
export type Addon = {
  systemActor?: (
    em: EntityManager,
  ) => Promise<import("../../ts-orm/src/index.js").Actor>;
  migrate?: (em: EntityManager, reg: Registry) => Promise<void>;
  security?: (
    app: FastifyInstance,
    orm: MikroORM,
    env: Environment,
  ) => Promise<void>;
  name: string;
  title: string;
  version: string;
  depends: string[];
  models?: (Model | typeof XVModel)[];
  extensions?: (Pick<Model, "name" | "fields"> | typeof XVModel)[];
  views?: View[];
  menus?: { title: string; view: string }[];
  actions?: {
    model: string;
    name: string;
    run: (body: unknown, env?: Environment) => unknown;
  }[];
  prepareCreate?: Record<
    string,
    (
      values: Record<string, unknown>,
      actor?: import("../../ts-orm/src/index.js").Actor,
    ) => Record<string, unknown>
  >;
  register?: (server: FastifyInstance, env?: Environment) => void;
};
export const defineAddon = (addon: Addon) => addon;
export function fail(message: string, statusCode = 400): never {
  throw Object.assign(new Error(message), { statusCode });
}
export function resolve(addons: Addon[], roots: string[]) {
  const available = new Map(addons.map((a) => [a.name, a]));
  if (available.size !== addons.length) fail("Duplicate addon");
  const result = new Map<string, Addon>(),
    pending = new Set<string>();
  function visit(name: string) {
    if (result.has(name)) return;
    if (pending.has(name)) fail("Dependency cycle: " + name);
    const addon = available.get(name) ?? fail("Missing addon: " + name);
    pending.add(name);
    for (const dep of addon.depends) visit(dep);
    pending.delete(name);
    result.set(name, addon);
  }
  for (const name of roots) visit(name);
  return [...result.values()];
}
export function registry(addons: Addon[], roots: string[]) {
  const active = resolve(addons, ["base", ...roots]);
  if (active[0].name !== "base") fail("Base must have no dependencies");
  const models = new Map<string, Model>(),
    views = new Map<string, View>();
  const actions = new Map<string, NonNullable<Addon["actions"]>[number]>();
  const tables = new Set<string>();
  const prepareCreate = new Map<
    string,
    (
      values: Record<string, unknown>,
      actor?: import("../../ts-orm/src/index.js").Actor,
    ) => Record<string, unknown>
  >();
  for (const addon of active) {
    for (const item of addon.models ?? []) {
      const model = typeof item === "function" ? describe(item, false) : item;
      const table = model.table ?? "xv_" + model.name.replaceAll(".", "_");
      if (
        !/^[a-z][a-z0-9_.]*$/.test(model.name) ||
        models.has(model.name) ||
        tables.has(table)
      )
        fail("Invalid or duplicate model: " + model.name);
      tables.add(table);
      models.set(model.name, structuredClone({ ...model, table }));
    }
    for (const item of addon.extensions ?? []) {
      const ext = typeof item === "function" ? describe(item, true) : item;
      const model = models.get(ext.name) ?? fail("Missing extension target");
      for (const [key, field] of Object.entries(ext.fields)) {
        if (key in model.fields) fail("Field conflict: " + key);
        model.fields[key] = field;
      }
    }
    for (const [name, prepare] of Object.entries(addon.prepareCreate ?? {})) {
      if (!models.has(name) || prepareCreate.has(name))
        fail("Invalid create hook: " + name);
      prepareCreate.set(name, prepare);
    }
    for (const action of addon.actions ?? []) {
      const key = action.model + ":" + action.name;
      if (actions.has(key) || !models.has(action.model))
        fail("Invalid action: " + key);
      actions.set(key, action);
    }
  }
  if (active.some((a) => a.security)) {
    for (const m of models.values()) {
      m.scoped ??=
        !m.name.startsWith("ir.") &&
        ![
          "res.user",
          "res.group",
          "res.company",
          "res.currency",
          "res.country",
          "res.language",
        ].includes(m.name);
      if (m.scoped && ("xv_owner" in m.fields || "xv_company" in m.fields))
        fail("Reserved scope fields");
    }
  }
  for (const model of models.values())
    for (const [key, f] of Object.entries(model.fields)) {
      if (
        key === "id" ||
        !/^[a-z][a-z0-9_]*$/.test(key) ||
        key in Object.prototype ||
        (f.target && !models.has(f.target))
      )
        fail("Invalid field: " + key);
    }
  for (const view of active.flatMap((a) => a.views ?? [])) {
    const model = models.get(view.model) ?? fail("Missing view model");
    if (
      views.has(view.id) ||
      (view.layout === "board" && view.fields.length < 2) ||
      view.columns?.some(
        (c) =>
          !view.fields.includes(c.field) ||
          (c.key !== undefined && model.fields[c.field]?.type !== "json"),
      ) ||
      view.fields.some((k) => !Object.hasOwn(model.fields, k))
    )
      fail("Invalid view: " + view.id);
    views.set(view.id, view);
  }
  for (const view of views.values()) {
    if (view.form) {
      const form = views.get(view.form);
      if (
        view.type !== "list" ||
        form?.type !== "form" ||
        form.model !== view.model
      )
        fail("Invalid create form: " + view.id);
    }
  }
  const menus = active.flatMap((a) => a.menus ?? []);
  if (menus.some((m) => !views.has(m.view))) fail("Missing menu view");
  return { active, models, views, menus, actions, prepareCreate };
}
export type Registry = ReturnType<typeof registry>;
export async function discover(): Promise<Addon[]> {
  const extension = import.meta.url.endsWith(".ts") ? "ts" : "js";
  const folders = readdirSync(new URL("../../", import.meta.url))
    .filter((n) => /^addon-[a-z0-9-]+$/.test(n))
    .sort();
  return Promise.all(
    folders.map(
      async (n) =>
        (await import("../../" + n + "/src/manifest." + extension)).default,
    ),
  );
}
