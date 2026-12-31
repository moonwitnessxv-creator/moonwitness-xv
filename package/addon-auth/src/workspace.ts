import type { EntityManager } from "@mikro-orm/postgresql";
import { fail, type Registry } from "../../ts-kernel/src/index.js";
import { id, type Actor } from "../../ts-orm/src/index.js";

export async function migrateScopes(em: EntityManager, reg: Registry) {
  await em.execute(`
 CREATE TABLE IF NOT EXISTS xv_workspace(
 id serial PRIMARY KEY, name text UNIQUE NOT NULL);
 CREATE TABLE IF NOT EXISTS xv_company_scope(
 company_id integer PRIMARY KEY REFERENCES xv_res_company ON DELETE RESTRICT,
 workspace_id integer NOT NULL REFERENCES xv_workspace);
 ALTER TABLE xv_auth_install ADD COLUMN IF NOT EXISTS initial_company integer REFERENCES xv_company_scope;
 ALTER TABLE xv_auth_session ADD COLUMN IF NOT EXISTS company_id integer REFERENCES xv_company_scope;
 ALTER TABLE xv_auth_audit ADD COLUMN IF NOT EXISTS company_id integer REFERENCES xv_company_scope;
 ALTER TABLE xv_auth_grant ADD COLUMN IF NOT EXISTS own_only boolean NOT NULL DEFAULT false;
 CREATE TABLE IF NOT EXISTS xv_company_access(
 user_id integer REFERENCES xv_res_user ON DELETE CASCADE,
 company_id integer REFERENCES xv_company_scope,
 PRIMARY KEY(user_id,company_id));`);
  let [{ initial_company: initial }] = await em.execute(
    "select initial_company from xv_auth_install",
  );
  if (!initial) {
    const [ws] = await em.execute(
      "insert into xv_workspace(name) values('Workspace utama') returning id",
    );
    const [company] = await em.execute(
      "insert into xv_res_company(name) values('Perusahaan utama') returning id",
    );
    initial = company.id;
    await em.execute(
      "insert into xv_company_scope select id,? from xv_res_company",
      [ws.id],
    );
    await em.execute("update xv_auth_install set initial_company=?", [initial]);
    await em.execute(
      "insert into xv_company_access select id,coalesce(company,?) from xv_res_user",
      [initial],
    );
    await em.execute(`alter table xv_auth_member add column company_id integer;
 update xv_auth_member m set company_id=a.company_id from xv_company_access a where m.user_id=a.user_id;
 alter table xv_auth_member drop constraint xv_auth_member_pkey,
 add primary key(user_id,code,company_id),
 add foreign key(user_id,company_id) references xv_company_access on delete cascade`);
  }
  for (const model of reg.models.values()) {
    if (!model.scoped) continue;
    const table = model.table!;
    if (!/^[a-z][a-z0-9_]*$/.test(table)) fail("Invalid scoped table");
    await em.execute(
      `alter table "${table}" add column if not exists xv_company integer, add column if not exists xv_owner integer`,
    );
    await em.execute(
      `update "${table}" set xv_company=?,xv_owner=(select bot_id from xv_auth_install) where xv_company is null`,
      [initial],
    );
    await em.execute(
      `create index if not exists "${table}_scope_idx" on "${table}" (xv_company,xv_owner)`,
    );
  }
}

export async function context(
  em: EntityManager,
  user: Actor,
  selected: number | null,
): Promise<Actor> {
  const companies = await em.execute<NonNullable<Actor["companies"]>>(
    `
 select c.id,c.name,w.id as workspace_id,w.name as workspace
 from xv_res_company c join xv_company_scope s on s.company_id=c.id
 join xv_workspace w on w.id=s.workspace_id
 where ? or exists(select 1 from xv_company_access a where a.company_id=c.id and a.user_id=?)
 order by c.id`,
    [user.superuser, user.id],
  );
  const company = selected ?? companies[0]?.id;
  // A revoked selection must not silently redirect writes to another company.
  const active = companies.find((c) => c.id === company);
  const grants = active
    ? await em.execute<
        { code: string; operation: string; model: string; own_only: boolean }[]
      >(
        `
 select m.code,g.operation,g.model,g.own_only from xv_auth_member m
 left join xv_auth_grant g on g.code=m.code where m.user_id=? and m.company_id=?`,
        [user.id, active.id],
      )
    : [];
  const permissions = new Map<string, boolean>();
  for (const g of grants) {
    if (!g.operation) continue;
    const key = g.model + ":" + g.operation;
    permissions.set(key, (permissions.get(key) ?? true) && g.own_only);
  }
  return {
    ...user,
    companies,
    company: active?.id,
    groups: [...new Set(grants.map((g) => g.code))],
    permissions: [...permissions.keys()],
    ownOnly: [...permissions.keys()].filter((key) => permissions.get(key)),
  };
}

export async function organization(em: EntityManager, args: string[]) {
  const [cmd, label, ref] = args;
  if (!label?.trim()) fail("Missing name");
  if (cmd === "workspace") {
    await em.execute("insert into xv_workspace(name) values(?)", [
      label.trim(),
    ]);
    return;
  }
  if (cmd === "company") {
    const [c] = await em.execute(
      "insert into xv_res_company(name) values(?) returning id",
      [label.trim()],
    );
    await em.execute("insert into xv_company_scope values(?,?)", [
      c.id,
      id(Number(ref)),
    ]);
    return;
  }
  const [u] = await em.execute(
    "select id from xv_res_user where email=? and active",
    [label.toLowerCase()],
  );
  if (!u) fail("Unknown user");
  const company = id(Number(ref));
  await em.execute(
    cmd === "allow"
      ? "insert into xv_company_access values(?,?) on conflict do nothing"
      : "delete from xv_company_access where user_id=? and company_id=?",
    [u.id, company],
  );
}
