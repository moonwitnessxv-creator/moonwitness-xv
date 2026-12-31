import { useState } from "react";
type Data = {
  users: {
    email: string;
    name: string;
    groups: string[];
    superuser: boolean;
  }[];
  groups: { code: string; permissions: string[] }[];
  operations: [string, string][];
};
export function Access() {
  const [state, set] = useState<Data>();
  const [message, notify] = useState("");
  const [cmd, choose] = useState("create");
  const [busy, setBusy] = useState(false);
  async function load() {
    const r = await fetch("/api/v1/auth/admin");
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
              if (cmd === "grant" || cmd === "revoke")
                args.push(...JSON.parse(String(args.pop())));
              setBusy(true);
              try {
                const r = await fetch("/api/v1/auth/admin", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ args, password }),
                });
                if (!r.ok) throw Error();
                form.reset();
                await load();
                notify("Perubahan tersimpan.");
              } catch {
                notify("Periksa isian, duplikasi, dan sesi Anda.");
              } finally {
                setBusy(false);
              }
            }}
          >
            <select
              aria-label="Tindakan"
              value={cmd}
              onChange={(e) => {
                choose(e.target.value);
                notify("");
              }}
            >
              {Object.entries({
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
            </select>
            {cmd === "create" && (
              <>
                <input type="email" name="email" placeholder="Email" required />
                <input name="name" placeholder="Nama lengkap" required />
                <input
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
              <input
                name="group"
                placeholder="Kode grup, misalnya editor"
                required
              />
            )}
            {["add", "remove", "promote", "demote"].includes(cmd) && (
              <select name="email" aria-label="Pengguna" required>
                {state.users.map((u) => (
                  <option key={u.email}>{u.email}</option>
                ))}
              </select>
            )}
            {["add", "remove", "grant", "revoke"].includes(cmd) && (
              <select name="group" aria-label="Grup" required>
                {state.groups.map((g) => (
                  <option key={g.code}>{g.code}</option>
                ))}
              </select>
            )}
            {["grant", "revoke"].includes(cmd) && (
              <select name="permission" aria-label="Izin" required>
                {state.operations.map((pair) => (
                  <option key={pair.join(":")} value={JSON.stringify(pair)}>
                    {pair.join(" · ")}
                  </option>
                ))}
              </select>
            )}
            <button disabled={busy}>Simpan</button>
          </form>
          <h3>Pengguna</h3>
          {state.users.map((u) => (
            <div className="row" key={u.email}>
              <span>
                {u.name}
                <small>{u.email}</small>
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
