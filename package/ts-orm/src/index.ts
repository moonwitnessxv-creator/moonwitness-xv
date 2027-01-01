import { AsyncLocalStorage } from "node:async_hooks";
import {
  MikroORM,
  EntitySchema,
  ReferenceKind,
  type EntityManager,
} from "@mikro-orm/postgresql";
import {
  fail,
  type Model,
  type Registry,
  type Operation,
} from "../../ts-kernel/src/index.js";
export async function connect(reg: Registry, clientUrl: string) {
  const entities = [...reg.models.values()].map((m) => {
    const properties: Record<string, any> = {
      id: { type: "integer", primary: true, autoincrement: true },
    };
    if (m.scoped)
      for (const name of ["xv_company", "xv_owner"])
        properties[name] = { type: "integer", nullable: true, fieldName: name };
    for (const [key, f] of Object.entries(m.fields)) {
      properties[key] = {
        ...(f.target
          ? {
              kind: ReferenceKind.MANY_TO_ONE,
              entity: reg.models.get(f.target)!.table,
              mapToPk: true,
            }
          : { type: f.type }),
        fieldName: key,
        nullable: !f.required,
        unique: f.unique,
        ...(f.default !== undefined ? { default: f.default } : {}),
      };
    }
    return new EntitySchema<Record<string, any>>({
      name: m.table!,
      tableName: m.table,
      indexes: m.scoped
        ? [
            {
              name: m.table + "_scope_idx",
              properties: ["xv_company", "xv_owner"],
            },
          ]
        : [],
      properties,
    });
  });
  return MikroORM.init({
    clientUrl,
    entities,
    schemaGenerator: {
      skipTables: [...reg.models.values()]
        .filter((m) => m.migration)
        .map((m) => m.table!),
    },
    discovery: { warnWhenNoEntities: true },
  });
}
type Data = Record<string, unknown>;
export function object(value: unknown): Data {
  if (!value || typeof value !== "object" || Array.isArray(value))
    fail("Expected object");
  return value as Data;
}
export function id(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1)
    fail("Invalid id");
  return value;
}
export type Actor = {
  id: number;
  name: string;
  email: string;
  groups: string[];
  permissions: string[];
  superuser: boolean;
  companies?: {
    id: number;
    name: string;
    workspace_id: number;
    workspace: string;
  }[];
  company?: number;
  ownOnly?: string[];
};
export class Environment {
  private readonly context = new AsyncLocalStorage<EntityManager>();
  constructor(
    readonly registry: Registry,
    private em: EntityManager,
    readonly user?: Actor,
  ) {}
  as(user: Actor) {
    return new Environment(this.registry, this.em, user);
  }
  allows(name: string, op: string) {
    if (
      this.user &&
      [
        "res.user",
        "res.group",
        "res.company",
        "res.language",
        "res.country",
        "res.currency",
      ].includes(name) &&
      op !== "read"
    )
      return false;
    return (
      !this.user ||
      this.user.superuser ||
      this.user.permissions.includes(name + ":" + op)
    );
  }
  private current() {
    return this.context.getStore() ?? this.em.fork();
  }
  transaction<T>(fn: (env: Environment) => Promise<T>) {
    return this.current().transactional((tx) =>
      this.context.run(tx, () => fn(this)),
    );
  }
  model(name: string) {
    return new Recordset(
      this.registry.models.get(name) ?? fail("Unknown model", 404),
      () => this.current(),
      this.registry.prepareCreate.get(name),
      (op) => this.allows(name, op),
      this.user,
    );
  }
}
class Recordset {
  constructor(
    private model: Model,
    private manager: () => EntityManager,
    private prepare: ((data: Data, actor?: Actor) => Data) | undefined,
    private allows: (op: Operation) => boolean,
    private actor?: Actor,
  ) {}
  private check(op: Operation) {
    if (!this.allows(op) || !this.model.access.includes(op))
      fail("Access denied", 403);
    return this.model.table!;
  }
  private async scope(op: Operation): Promise<Data> {
    const a = this.actor;
    if (this.model.scoped) {
      if (!a?.company) fail("Select a company", 403);
      const own =
        op === "create" ||
        (!a.superuser && a.ownOnly?.includes(this.model.name + ":" + op));
      return { xv_company: a.company, ...(own ? { xv_owner: a.id } : {}) };
    }
    if (!a?.companies) return {};
    if (!a.company) fail("Select a company", 403);
    if (this.model.name === "res.company") return { id: a.company };
    if (this.model.name === "res.user") {
      const rows = await this.manager().execute(
        "select user_id from xv_company_access where company_id=? union select bot_id from xv_auth_install union select ?::int as user_id",
        [a.company, a.id],
      );
      return { id: { $in: rows.map((r) => r.user_id) } };
    }
    if (this.model.name === "res.group" && !a.superuser)
      return { name: { $in: a.groups } };
    return {};
  }
  private values(data: unknown, creating = false) {
    const values = { ...object(data) };
    for (const key of Object.keys(values))
      if (!Object.hasOwn(this.model.fields, key)) fail("Unknown field: " + key);
    for (const [key, f] of Object.entries(this.model.fields)) {
      if (!Object.hasOwn(values, key)) {
        if (!creating) continue;
        if (f.default !== undefined) values[key] = f.default;
        else if (!f.required) continue;
      }
      const v = values[key];
      if (v == null && !f.required) continue;
      if (f.target) id(v);
      if (
        v == null ||
        (f.type === "integer"
          ? !Number.isSafeInteger(v)
          : f.type === "json"
            ? typeof v !== "object"
            : typeof v !== (f.type === "text" ? "string" : f.type))
      )
        fail("Invalid field: " + key);
    }
    return values;
  }
  async search(domain: unknown = [], limit = 100, offset = 0, newest = false) {
    const table = this.check("read");
    if (
      !Number.isSafeInteger(offset) ||
      offset < 0 ||
      !Array.isArray(domain) ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 500
    )
      fail("Invalid search");
    const where: Data = {};
    for (const term of domain) {
      if (
        !Array.isArray(term) ||
        term.length !== 3 ||
        term[1] !== "=" ||
        typeof term[0] !== "string" ||
        typeof term[2] === "object"
      )
        fail("Invalid domain");
      const [key, , value] = term;
      if (key === "id") where.id = id(value);
      else Object.assign(where, this.values({ [key]: value }));
    }
    return this.manager().find<Data>(
      table,
      { $and: [where, await this.scope("read")] },
      {
        limit,
        offset,
        orderBy: { id: newest ? "desc" : "asc" },
      },
    );
  }
  async searchRead({
    domain,
    newest,
    limit,
    offset,
    fields,
  }: {
    domain?: unknown;
    newest?: boolean;
    limit?: number;
    offset?: number;
    fields?: string[];
  } = {}) {
    if (
      fields !== undefined &&
      (!Array.isArray(fields) ||
        fields.some(
          (k) =>
            typeof k !== "string" ||
            (k !== "id" && !Object.hasOwn(this.model.fields, k)),
        ))
    )
      fail("Invalid projection");
    const rows = await this.search(domain, limit, offset, newest === true);
    return fields
      ? rows.map((row) => Object.fromEntries(fields.map((k) => [k, row[k]])))
      : rows;
  }
  async browse(key: number) {
    return (
      (await this.search([["id", "=", key]], 1))[0] ??
      fail("Record missing", 404)
    );
  }
  async create(input: unknown) {
    const table = this.check("create");
    const key = await this.manager().insert(table, {
      ...this.values(
        this.prepare ? this.prepare(object(input), this.actor) : input,
        true,
      ),
      ...(await this.scope("create")),
    });
    return { id: Number(key) };
  }
  async write(key: number, input: unknown) {
    const table = this.check("write"),
      data = this.values(input);
    if (!Object.keys(data).length) fail("Empty update");
    if (
      !(await this.manager().nativeUpdate(
        table,
        { $and: [{ id: id(key) }, await this.scope("write")] },
        data,
      ))
    )
      fail("Record missing", 404);
    return { id: key };
  }
  async unlink(key: number) {
    if (
      !(await this.manager().nativeDelete(this.check("delete"), {
        $and: [{ id: id(key) }, await this.scope("delete")],
      }))
    )
      fail("Record missing", 404);
    return { id: key };
  }
}
