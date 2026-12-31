import {
  t,
  useLanguage,
  LanguagePicker,
} from "../../package/addon-i18n/src/ui.js";
import "./theme.js";
import "./app.css";
import {
  DataTable,
  Brand,
  Icon,
  AuthPanel,
  Row,
  Input,
  Field,
  PasswordInput,
  Button,
  ThemePicker,
} from "@moonwitness/ui";
import { Access } from "./access.js";
import { createRoot } from "react-dom/client";
import { useState } from "react";
import { start } from "./main.js";
type Menu = { view: string; title: string };
type View = { title: string; model: string; fields: string[] };
type User = {
  company?: number;
  companies: { id: number; name: string; workspace: string }[];
  name: string;
  superuser: boolean;
  groups: string[];
  permissions: string[];
};
let authenticated = false,
  company: number | undefined;
async function request(path: string, init?: RequestInit) {
  const headers = new Headers(init?.headers);
  if (company) headers.set("X-XV-Company", String(company));
  const r = await fetch("/api/v1/" + path, { ...init, headers });
  if (!r.ok)
    throw Error(
      r.status === 401
        ? t("Email, kata sandi, atau sesi tidak valid.")
        : r.status === 503
          ? t("Database belum aktif.")
          : t("Gagal memuat data."),
    );
  return r.json();
}
function List({ view }: { view: View }) {
  useLanguage();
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
          notify(t("Memuat…"));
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
            notify(result.length ? "" : t("Belum ada data."));
          } catch (error) {
            notify(String(error));
          }
        }}
      >
        <p>
          {!authenticated && (
            <input
              aria-label={t("Token admin")}
              type="password"
              name="token"
              placeholder={t("Token admin")}
              required
              autoComplete="off"
            />
          )}{" "}
          <Button type="submit">{t("Muat data")}</Button>
        </p>
      </form>
      <DataTable
        headers={view.fields}
        rows={rows.map((row) =>
          view.fields.map((k) =>
            typeof row[k] === "object"
              ? JSON.stringify(row[k])
              : String(row[k] ?? ""),
          ),
        )}
      />
      <output>{message}</output>
    </section>
  );
}
function Workspace({ menus, views }: { menus: Menu[]; views: View[] }) {
  useLanguage();
  const [selected, select] = useState(-1);
  return (
    <details
      onToggle={(e) => {
        if (!e.currentTarget.open) select(-1);
      }}
    >
      <summary>{t("Menu administrasi")}</summary>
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
function Login({ setup, local }: { setup: boolean; local: boolean }) {
  useLanguage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <AuthPanel
      subtitle={setup ? t("PENGATURAN AWAL") : t("AKUN PENGGUNA")}
      title={setup ? t("Buat superuser pertama") : t("Masuk ke Moonwitness")}
    >
      {setup && local && (
        <p>
          {t("Akun ini akan mengelola pengguna, perusahaan, dan hak akses.")}
        </p>
      )}
      {setup && !local && (
        <p>
          {" "}
          {t(
            "Untuk mendaftar tanpa kode, buka aplikasi langsung di desktop cloud. Jika Anda mengakses dari luar, masukkan kode sekali pakai dari pengelola server.",
          )}{" "}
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
                ? local
                  ? t(
                      "Periksa nama dan email. Jika akun sudah dibuat, muat ulang untuk masuk.",
                    )
                  : t(
                      "Periksa kode, nama, dan email. Jika akun sudah dibuat, muat ulang untuk masuk.",
                    )
                : t(
                    "Gagal masuk. Periksa email dan kata sandi atau coba lagi nanti.",
                  ),
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        {setup && !local && (
          <Field label={t("Kode onboarding")}>
            <Input name="code" type="password" autoComplete="off" required />
          </Field>
        )}
        {setup && (
          <Field label={t("Nama lengkap")}>
            <Input
              name="name"
              placeholder={t("Nama Anda")}
              autoComplete="name"
              maxLength={120}
              required
            />
          </Field>
        )}
        <Field label="Email">
          <Input
            name="email"
            placeholder={t("nama@contoh.id")}
            type="email"
            autoComplete="username"
            required
          />
        </Field>
        <Field label={t("Kata sandi")}>
          <PasswordInput
            name="password"
            placeholder={t("Minimal 12 karakter")}
            minLength={12}
            maxLength={256}
            autoComplete={setup ? "new-password" : "current-password"}
            required
          />
        </Field>
        <Button type="submit" disabled={busy}>
          {busy
            ? t("Memproses…")
            : setup
              ? t("Buat akun dan masuk")
              : t("Masuk")}
          <Icon name="ArrowRight" />
        </Button>
        <output role="alert">{error}</output>
      </form>
    </AuthPanel>
  );
}
function Account({ user }: { user: User }) {
  useLanguage();
  const [error, notify] = useState("");
  return (
    <>
      <div className="row">
        <div>
          {user.name}
          <small>
            {user.superuser
              ? "Superuser"
              : user.groups.join(" · ") || t("Tanpa grup")}
          </small>
        </div>
        <select
          aria-label={t("Workspace dan perusahaan")}
          value={user.company ?? ""}
          onChange={async (e) => {
            try {
              await post("company", { company: Number(e.target.value) });
              location.reload();
            } catch {
              notify(t("Akses berubah. Muat ulang halaman."));
            }
          }}
        >
          {!user.company && (
            <option value="" disabled>
              {user.companies.length
                ? t("Pilih perusahaan")
                : t("Belum ada akses perusahaan")}
            </option>
          )}
          {user.companies.map((c) => (
            <option key={c.id} value={c.id}>
              {c.workspace} / {c.name}
            </option>
          ))}
        </select>
        <button
          onClick={async () => {
            try {
              await post("logout", {});
              location.reload();
            } catch {
              notify(t("Gagal keluar. Coba lagi."));
            }
          }}
        >
          {" "}
          {t("Keluar")}{" "}
        </button>
      </div>
      <output>{error}</output>
    </>
  );
}
createRoot(document.getElementById("mast")!).render(
  <div className="top">
    <Brand />
    <Row>
      <a href="/cast/">NoFace</a>
      <a href="/design/">
        <Icon name="Layers" />
        Design Kit
      </a>
      <Row>
        <LanguagePicker />
        <ThemePicker />
      </Row>
    </Row>
  </div>,
);
async function boot() {
  const health = await request("health");
  const root = createRoot(document.getElementById("workspace")!);
  const session = health.authentication ? await request("auth/session") : null;
  const user: User | undefined = session?.user;
  if (session && !user) {
    root.render(
      <Login setup={session.onboarding} local={session.localSetup} />,
    );
    return;
  }
  authenticated = !!user;
  company = user?.company;
  const allowed = (model: string, op: string) =>
    !user || user.superuser || user.permissions.includes(model + ":" + op);
  if (health.addons.includes("mizan")) {
    document.getElementById("save")!.hidden = !allowed(
      "mizan.analysis",
      "create",
    );
    document.getElementById("editor")!.hidden = false;
    start(company).catch(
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
      {user?.superuser && (
        <Access company={user.company!} companies={user.companies} />
      )}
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
