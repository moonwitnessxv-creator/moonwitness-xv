import { createRoot } from "react-dom/client";
import { useState } from "react";
import { start } from "./main.js";
type Menu = { view: string; title: string };
type View = { title: string; model: string; fields: string[] };
async function request(path: string, init?: RequestInit) {
  const r = await fetch("/api/v1/" + path, init);
  if (!r.ok)
    throw Error(
      r.status === 401
        ? "Token tidak valid atau akses admin belum diaktifkan."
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
                Authorization: "Bearer " + token,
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
          <input
            aria-label="Token admin"
            type="password"
            name="token"
            placeholder="Token admin"
            required
            autoComplete="off"
          />{" "}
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
async function boot() {
  const health = await request("health");
  if (health.addons.includes("mizan")) {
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
  createRoot(document.getElementById("workspace")!).render(
    <Workspace menus={menus} views={views} />,
  );
}
boot().catch(
  (error) =>
    (document.getElementById("workspace")!.textContent = String(error)),
);
