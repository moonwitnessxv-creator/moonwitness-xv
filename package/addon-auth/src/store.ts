import { context, migrateScopes, organization } from "./workspace.js";
import type { EntityManager } from "@mikro-orm/postgresql";
import { randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";
import { fail, type Registry } from "../../ts-kernel/src/index.js";

export async function migrate(em: EntityManager, reg: Registry) {
  await em.execute(`
 CREATE TABLE IF NOT EXISTS xv_auth_install (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 bot_id integer UNIQUE NOT NULL REFERENCES xv_res_user ON DELETE RESTRICT,
 setup_hash text, deadline timestamptz, initialized boolean NOT NULL DEFAULT false);
 CREATE TABLE IF NOT EXISTS xv_auth_superuser (
 user_id integer PRIMARY KEY REFERENCES xv_res_user ON DELETE RESTRICT);
 CREATE TABLE IF NOT EXISTS xv_auth_audit (
 id bigserial PRIMARY KEY, actor_id integer NOT NULL REFERENCES xv_res_user,
 event text NOT NULL, company_id integer, created_at timestamptz NOT NULL DEFAULT now());
 CREATE TABLE IF NOT EXISTS xv_auth_password (
 user_id integer PRIMARY KEY REFERENCES xv_res_user ON DELETE CASCADE,
 salt text NOT NULL, digest text NOT NULL);
 CREATE TABLE IF NOT EXISTS xv_auth_session (
 digest text PRIMARY KEY, user_id integer NOT NULL REFERENCES xv_res_user ON DELETE CASCADE,
 expires timestamptz NOT NULL);
 CREATE TABLE IF NOT EXISTS xv_auth_group (
 code text PRIMARY KEY, group_id integer UNIQUE NOT NULL REFERENCES xv_res_group ON DELETE CASCADE);
 CREATE TABLE IF NOT EXISTS xv_auth_member (
 user_id integer REFERENCES xv_res_user ON DELETE CASCADE,
 code text REFERENCES xv_auth_group ON DELETE CASCADE,
 PRIMARY KEY(user_id,code));
 CREATE TABLE IF NOT EXISTS xv_auth_grant (
 code text REFERENCES xv_auth_group ON DELETE CASCADE,
 model text, operation text, PRIMARY KEY(code,model,operation));
 `);
  await em.execute("lock table xv_auth_install in exclusive mode");
  if (!(await em.execute("select bot_id from xv_auth_install")).length) {
    const [bot] = await em.execute(
      "insert into xv_res_user(name,email,active) values('System Bot','system-bot@xv.invalid',false) returning id",
    );
    await em.execute("insert into xv_auth_install(bot_id) values(?)", [bot.id]);
    await audit(em, "auth.install");
  }
  await migrateScopes(em, reg);
}

const derive = (password: string, salt: string) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password,
      salt,
      64,
      { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (err, key) => (err ? reject(err) : resolve(key)),
    ),
  );
export function email(value: unknown) {
  if (
    typeof value !== "string" ||
    value.toLowerCase() === "system-bot@xv.invalid" ||
    value.length > 254 ||
    !/^[^\s@]+@[^\s@]+$/.test(value)
  )
    fail("Invalid email");
  return value.toLowerCase();
}
export const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export async function login(
  em: EntityManager,
  address: unknown,
  password: unknown,
) {
  if (typeof password !== "string" || password.length > 256)
    fail("Invalid credentials", 401);
  const [user] = await em.execute(
    `select u.id,p.salt,p.digest from xv_res_user u
 join xv_auth_password p on u.id=p.user_id where u.active and u.email=?`,
    [email(address)],
  );
  const key = await derive(password, user?.salt ?? "missing-user");
  if (!user || !timingSafeEqual(key, Buffer.from(user.digest, "hex")))
    fail("Invalid credentials", 401);
  const token = randomBytes(32).toString("hex");
  await em.execute("delete from xv_auth_session where expires<=now()");
  const issued = await em.execute(
    `insert into xv_auth_session(digest,user_id,expires)
 select ?,user_id,now()+interval '8 hours' from xv_auth_password where user_id=? and digest=? returning user_id`,
    [digest(token), user.id, user.digest],
  );
  if (!issued.length) fail("Invalid credentials", 401);
  return token;
}
export async function identify(em: EntityManager, token?: string) {
  if (!token) return;
  const [user] = await em.execute<
    {
      id: number;
      name: string;
      email: string;
      superuser: boolean;
      company_id: number | null;
    }[]
  >(
    `select u.id,u.name,u.email,s.company_id, exists(select 1 from xv_auth_superuser where user_id=u.id) as superuser
 from xv_auth_session s join xv_res_user u on s.user_id=u.id
 where s.digest=? and s.expires>now() and u.active`,
    [digest(token)],
  );
  if (!user) return;
  const { company_id, ...actor } = user;
  const scoped = await context(
    em,
    { ...actor, groups: [], permissions: [] },
    company_id,
  );
  if (!company_id && scoped.company)
    await em.execute(
      "update xv_auth_session set company_id=? where digest=? and company_id is null",
      [scoped.company, digest(token)],
    );
  return scoped;
}

export async function manage(
  em: EntityManager,
  reg: Registry,
  args: string[],
  password?: string,
  company?: number,
) {
  const [cmd, key, value, op] = args;
  if (["workspace", "company", "allow", "deny"].includes(cmd))
    return organization(em, args);
  if (cmd === "setup") {
    const code = randomBytes(24).toString("hex");
    const result = await em.execute(
      "update xv_auth_install set setup_hash=?, deadline=now()+interval '15 minutes' where not initialized returning bot_id",
      [digest(code)],
    );
    if (!result.length) fail("Already initialized", 409);
    await audit(em, "auth.setup");
    return code;
  }
  if (cmd === "demote") {
    await em.execute("lock table xv_auth_superuser in exclusive mode");
    const changed = await em.execute(
      `delete from xv_auth_superuser where user_id=(select id from xv_res_user where email=?)
 and (select count(*) from xv_auth_superuser s join xv_res_user u on s.user_id=u.id where u.active)>1 returning user_id`,
      [email(key)],
    );
    if (!changed.length) fail("Keep at least one superuser", 409);
    return;
  }
  if (cmd === "promote") {
    const result = await em.execute(
      "insert into xv_auth_superuser select u.id from xv_res_user u join xv_auth_password p on p.user_id=u.id where u.email=? and u.active and (select initialized from xv_auth_install) returning user_id",
      [email(key)],
    );
    if (!result.length) fail("Complete onboarding first or check user");
    return;
  }
  if (cmd === "create" || cmd === "password") {
    if (!password || password.length < 12 || password.length > 256)
      fail("Password must be 12–256 characters");
    const address = email(key),
      salt = randomBytes(16).toString("hex");
    const hash = (await derive(password, salt)).toString("hex");
    if (cmd === "create")
      await em.execute(
        "insert into xv_res_user(name,email,active) values(?,?,true)",
        [value || address, address],
      );
    const [user] = await em.execute(
      "select id from xv_res_user where email=? for update",
      [address],
    );
    if (!user) fail("Unknown user");
    if (cmd === "create")
      await em.execute(
        "insert into xv_company_access select ?,coalesce(?::integer,initial_company) from xv_auth_install",
        [user.id, company ?? null],
      );
    await em.execute(
      "insert into xv_auth_password values(?,?,?) on conflict(user_id) do update set salt=excluded.salt,digest=excluded.digest",
      [user.id, salt, hash],
    );
    await em.execute("delete from xv_auth_session where user_id=?", [user.id]);
    return;
  }
  if (cmd === "add" || cmd === "remove") {
    const [u] = await em.execute("select id from xv_res_user where email=?", [
      email(key),
    ]);
    if (!u || !value) fail("Unknown user or group");
    await em.execute(
      cmd === "add"
        ? "insert into xv_auth_member(user_id,code,company_id) select ?,?,coalesce(?::integer,initial_company) from xv_auth_install on conflict do nothing"
        : "delete from xv_auth_member where user_id=? and code=? and company_id=coalesce(?::integer,(select initial_company from xv_auth_install))",
      [u.id, value, company ?? (op ? Number(op) : null)],
    );
    return;
  }
  if (!key || !/^[-a-z0-9_]{1,48}$/.test(key)) fail("Invalid group");
  if (cmd === "group") {
    const [group] = await em.execute(
      "insert into xv_res_group(name) values(?) returning id",
      [key],
    );
    await em.execute("insert into xv_auth_group values(?,?)", [key, group.id]);
    return;
  }
  if (cmd === "grant" || cmd === "revoke") {
    const model = reg.models.get(value);
    const own = args[4] === "own";
    if (own && (!model?.scoped || !["read", "write", "delete"].includes(op)))
      fail("Owner rule not supported");
    if (
      !op ||
      (cmd === "grant" &&
        [
          "res.user",
          "res.group",
          "res.company",
          "res.language",
          "res.country",
          "res.currency",
        ].includes(value) &&
        op !== "read") ||
      (cmd === "grant" &&
        (!model ||
          ![
            ...model.access.map(String),
            ...[...reg.actions.values()]
              .filter((a) => a.model === value)
              .map((a) => "action:" + a.name),
          ].includes(op)))
    )
      fail("Unknown or prohibited operation");
    await em.execute(
      cmd === "grant"
        ? "insert into xv_auth_grant values(?,?,?,?) on conflict(code,model,operation) do update set own_only=excluded.own_only"
        : "delete from xv_auth_grant where code=? and model=? and operation=?",
      cmd === "grant" ? [key, value, op, own] : [key, value, op],
    );
    return;
  }
  fail("auth create/password/group/add/remove/grant/revoke");
}
export async function audit(
  em: EntityManager,
  event: string,
  actor?: number,
  company?: number,
) {
  await em.execute(
    "insert into xv_auth_audit(actor_id,event,company_id) select coalesce(?::integer,bot_id),?,? from xv_auth_install",
    [actor ?? null, event, company ?? null],
  );
}
export async function onboard(
  em: EntityManager,
  reg: Registry,
  body: Record<string, unknown>,
) {
  const { name, email: address, code, password } = body;
  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.length > 120 ||
    typeof address !== "string" ||
    typeof password !== "string" ||
    typeof code !== "string"
  )
    fail("Invalid registration");
  const result = await em.execute(
    "update xv_auth_install set initialized=true,setup_hash=null,deadline=null where not initialized and deadline>now() and setup_hash=? returning bot_id",
    [digest(code)],
  );
  if (!result.length) fail("Invalid or expired setup code", 403);
  await manage(em, reg, ["create", address, name.trim()], password);
  await manage(em, reg, ["promote", address]);
  await audit(em, "auth.onboard");
}
