import { Access } from "./access.js";
import { createRoot } from "react-dom/client";
import { useState } from "react";
import { start } from "./main.js";
type Menu = { view: string; title: string };
type View = { title: string; model: string; fields: string[] };
type User = {
  name: string;
  superuser: boolean;
  groups: string[];
  permissions: string[];
};
let authenticated = false;
async function request(path: string, init?: RequestInit) {
  const r = await fetch("/api/v1/" + path, init);
  if (!r.ok)
    throw Error(
      r.status === 401
        ? "Email, kata sandi, atau sesi tidak valid."
        : r.status === 503
          ? "Database belum aktif."
          : "Gagal memuat data.",
    );
  return r.json();
}
function List({ view }: { view: View }) {
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [message, notify] = useState("");
  return (
    <section>
      <h2>{view.title}</h2>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const token = new FormData(e.currentTarget).get("token");
          e.currentTarget.reset();
          setRows([]);
          notify("Memuat…");
          try {
            const result = await request("models/" + view.model + "/search", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                ...(authenticated ? {} : { Authorization: "Bearer " + token }),
              },
              body: "{}",
            });
            setRows(result);
            notify(result.length ? "" : "Belum ada data.");
          } catch (error) {
            notify(String(error));
          }
        }}
      >
        <p>
          {!authenticated && (
            <input
              aria-label="Token admin"
              type="password"
              name="token"
              placeholder="Token admin"
              required
              autoComplete="off"
            />
          )}{" "}
          <button>Muat data</button>
        </p>
      </form>
      <div style={{ overflowX: "auto" }}>
        <table>
          <thead>
            <tr>
              {view.fields.map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={String(row.id)}>
                {view.fields.map((k) => (
                  <td key={k}>
                    {typeof row[k] === "object"
                      ? JSON.stringify(row[k])
                      : String(row[k] ?? "")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <output>{message}</output>
    </section>
  );
}
function Workspace({ menus, views }: { menus: Menu[]; views: View[] }) {
  const [selected, select] = useState(-1);
  return (
    <details
      onToggle={(e) => {
        if (!e.currentTarget.open) select(-1);
      }}
    >
      <summary>Menu administrasi</summary>
      <footer>
        {menus.map((m, i) => (
          <button key={m.view} onClick={() => select(i)}>
            {m.title}
          </button>
        ))}
      </footer>
      {selected >= 0 && <List key={selected} view={views[selected]} />}
    </details>
  );
}
const post = (path: string, data: object) =>
  request("auth/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
function Login({ setup }: { setup: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <section className="login">
      <small>{setup ? "PENGATURAN AWAL" : "AKUN PENGGUNA"}</small>
      <h2>{setup ? "Buat superuser pertama" : "Masuk ke Moonwitness"}</h2>
      {setup && (
        <p>
          Jalankan <code>pnpm xv auth setup</code> di server. Kode hanya berlaku
          sekali selama 15 menit. System Bot sudah aktif sebagai aktor internal.
        </p>
      )}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget));
          setBusy(true);
          setError("");
          try {
            if (setup) await post("onboard", data);
            await post("login", { email: data.email, password: data.password });
            location.reload();
          } catch {
            setError(
              setup
                ? "Periksa kode, nama, dan email. Jika akun sudah dibuat, muat ulang untuk masuk."
                : "Gagal masuk. Periksa email dan kata sandi atau coba lagi nanti.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        {setup && (
          <>
            <label>
              Kode onboarding
              <input name="code" type="password" autoComplete="off" required />
            </label>
            <label>
              Nama lengkap
              <input name="name" maxLength={120} required />
            </label>
          </>
        )}
        <label>
          Email
          <input name="email" type="email" autoComplete="username" required />
        </label>
        <label>
          Kata sandi {setup ? "(minimal 12 karakter)" : ""}
          <input
            name="password"
            type="password"
            minLength={12}
            maxLength={256}
            autoComplete={setup ? "new-password" : "current-password"}
            required
          />
        </label>
        <button disabled={busy}>
          {busy ? "Memproses…" : setup ? "Buat akun dan masuk" : "Masuk"}
        </button>
        <output role="alert">{error}</output>
      </form>
    </section>
  );
}
function Account({ user }: { user: User }) {
  const [error, notify] = useState("");
  return (
    <>
      <div className="row">
        <div>
          {user.name}
          <small>
            {user.superuser
              ? "Superuser"
              : user.groups.join(" · ") || "Tanpa grup"}
          </small>
        </div>
        <button
          onClick={async () => {
            try {
              await post("logout", {});
              location.reload();
            } catch {
              notify("Gagal keluar. Coba lagi.");
            }
          }}
        >
          Keluar
        </button>
      </div>
      <output>{error}</output>
    </>
  );
}
async function boot() {
  const health = await request("health");
  const root = createRoot(document.getElementById("workspace")!);
  const session = health.authentication ? await request("auth/session") : null;
  const user: User | undefined = session?.user;
  if (session && !user) {
    root.render(<Login setup={session.onboarding} />);
    return;
  }
  authenticated = !!user;
  const allowed = (model: string, op: string) =>
    !user || user.superuser || user.permissions.includes(model + ":" + op);
  if (health.addons.includes("mizan")) {
    document.getElementById("save")!.hidden = !allowed(
      "mizan.analysis",
      "create",
    );
    document.getElementById("editor")!.hidden = false;
    start().catch(
      (error) =>
        (document.getElementById("notice")!.textContent = String(error)),
    );
  }
  const menus: Menu[] = await request("metadata/menus");
  const views = await Promise.all(
    menus.map((m) => request("metadata/views/" + m.view)),
  );
  const visible = views.map((v) => allowed(v.model, "read"));
  root.render(
    <>
      {user && <Account user={user} />}
      {user?.superuser && <Access />}
      {health.persistence && visible.some(Boolean) && (
        <Workspace
          menus={menus.filter((_, i) => visible[i])}
          views={views.filter((_, i) => visible[i])}
        />
      )}
    </>,
  );
}
boot().catch(
  (error) =>
    (document.getElementById("workspace")!.textContent = String(error)),
);
