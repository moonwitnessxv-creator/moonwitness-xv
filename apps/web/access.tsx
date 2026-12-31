import { Button, Input, Select } from "@moonwitness/ui";
import { useState } from "react";
type Company = { id: number; name: string; workspace: string };
type Data = {
  workspaces: { id: number; name: string }[];
  scoped: string[];
  users: {
    companies: number[];
    email: string;
    name: string;
    groups: string[];
    superuser: boolean;
  }[];
  groups: { code: string; permissions: string[] }[];
  operations: [string, string][];
};
export function Access({
  company,
  companies,
}: {
  company: number;
  companies: Company[];
}) {
  const [permission, pick] = useState<string[]>([]);
  const [state, set] = useState<Data>();
  const [message, notify] = useState("");
  const [cmd, choose] = useState("create");
  const [busy, setBusy] = useState(false);
  async function load() {
    const r = await fetch("/api/v1/auth/admin", {
      headers: { "X-XV-Company": String(company) },
    });
    if (!r.ok) throw Error();
    set(await r.json());
  }
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open)
          load().catch(() => notify("Gagal memuat akses."));
      }}
    >
      <summary>Kelola pengguna dan hak akses</summary>
      {state && (
        <section>
          <form
            className="access"
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget,
                data = new FormData(form);
              if (
                cmd === "promote" &&
                !window.confirm(
                  "Berikan seluruh hak superuser kepada " +
                    data.get("email") +
                    "?",
                )
              )
                return;
              const args = [cmd, ...data.values()];
              let password;
              if (cmd === "create") password = args.pop();
              if (cmd === "grant" || cmd === "revoke") {
                args.splice(2, 1, ...JSON.parse(String(args[2])));
              }
              setBusy(true);
              try {
                const r = await fetch("/api/v1/auth/admin", {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    "X-XV-Company": String(company),
                  },
                  body: JSON.stringify({ args, password }),
                });
                if (!r.ok) throw Error();
                if (cmd === "company") {
                  location.reload();
                  return;
                }
                form.reset();
                pick([]);
                await load();
                notify("Perubahan tersimpan.");
              } catch {
                notify("Periksa isian, duplikasi, dan sesi Anda.");
              } finally {
                setBusy(false);
              }
            }}
          >
            <Select
              aria-label="Tindakan"
              value={cmd}
              onChange={(e) => {
                choose(e.target.value);
                pick([]);
                notify("");
              }}
            >
              {Object.entries({
                workspace: "Buat workspace",
                company: "Buat perusahaan",
                allow: "Beri akses perusahaan",
                deny: "Cabut akses perusahaan",
                create: "Buat pengguna",
                group: "Buat grup",
                add: "Masukkan ke grup",
                remove: "Keluarkan dari grup",
                grant: "Berikan izin",
                revoke: "Cabut izin",
                promote: "Jadikan superuser",
                demote: "Cabut hak superuser",
              }).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </Select>
            {["workspace", "company"].includes(cmd) && (
              <Input
                key={cmd}
                name="label"
                required
                maxLength={120}
                placeholder={
                  cmd === "workspace" ? "Nama workspace" : "Nama perusahaan"
                }
              />
            )}
            {cmd === "company" && (
              <Select name="workspace" aria-label="Workspace" required>
                {state.workspaces.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </Select>
            )}
            {cmd === "create" && (
              <>
                <Input type="email" name="email" placeholder="Email" required />
                <Input name="name" placeholder="Nama lengkap" required />
                <Input
                  name="password"
                  type="password"
                  placeholder="Kata sandi (12+ karakter)"
                  minLength={12}
                  maxLength={256}
                  autoComplete="new-password"
                  required
                />
              </>
            )}
            {cmd === "group" && (
              <Input
                name="group"
                placeholder="Kode grup, misalnya editor"
                required
              />
            )}
            {["add", "remove", "promote", "demote", "allow", "deny"].includes(
              cmd,
            ) && (
              <Select name="email" aria-label="Pengguna" required>
                {state.users.map((u) => (
                  <option key={u.email}>{u.email}</option>
                ))}
              </Select>
            )}
            {["allow", "deny"].includes(cmd) && (
              <Select aria-label="Perusahaan" name="company" required>
                {companies.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.workspace} / {c.name}
                  </option>
                ))}
              </Select>
            )}
            {["add", "remove", "grant", "revoke"].includes(cmd) && (
              <Select name="group" aria-label="Grup" required>
                {state.groups.map((g) => (
                  <option key={g.code}>{g.code}</option>
                ))}
              </Select>
            )}
            {["grant", "revoke"].includes(cmd) && (
              <Select
                name="permission"
                aria-label="Izin"
                required
                defaultValue=""
                onChange={(e) => pick(JSON.parse(e.target.value))}
              >
                <option disabled value="">
                  Pilih izin
                </option>
                {state.operations.map((pair) => (
                  <option key={pair.join(":")} value={JSON.stringify(pair)}>
                    {pair.join(" · ")}
                  </option>
                ))}
              </Select>
            )}
            {cmd === "grant" &&
              state.scoped.includes(permission[0]) &&
              ["read", "write", "delete"].includes(permission[1]) && (
                <Select name="rule" aria-label="Aturan record">
                  <option value="own">Milik sendiri</option>
                  <option value="all">Seluruh perusahaan aktif</option>
                </Select>
              )}
            <Button type="submit" disabled={busy}>
              Simpan
            </Button>
          </form>
          <p>
            Keanggotaan grup berlaku di perusahaan aktif. Izin grup berlaku di
            semua perusahaan yang memakai grup itu.
          </p>
          <h3>Pengguna dan perusahaan</h3>
          {state.users.map((u) => (
            <div className="row" key={u.email}>
              <span>
                {u.name}
                <small>{u.email}</small>
                <small>
                  {u.superuser
                    ? "Semua perusahaan"
                    : companies
                        .filter((c) => u.companies.includes(c.id))
                        .map((c) => c.workspace + " / " + c.name)
                        .join(", ") || "Belum ada perusahaan"}
                </small>
              </span>
              {u.superuser ? "Superuser" : u.groups.join(", ") || "Tanpa grup"}
            </div>
          ))}
          <h3>Grup dan izin</h3>
          {state.groups.map((g) => (
            <div className="row" key={g.code}>
              {g.code}
              <small>{g.permissions.join(", ") || "Tanpa izin"}</small>
            </div>
          ))}
        </section>
      )}
      <output role="status">{message}</output>
    </details>
  );
}
