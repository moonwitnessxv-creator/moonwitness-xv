import "./theme.js";
import "./app.css";
import "./portal.css";
import { useEffect, useState, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import {
  client,
  type Health,
  type Session,
  type Resource,
  type Client,
  type User,
} from "@moonwitness/client";
import { kickflip, noodles, fourLah, type IconName } from "@moonwitness/assets";
import {
  Brand,
  Icon,
  Row,
  Button,
  ThemePicker,
  Dialog,
  Input,
  IconButton,
} from "@moonwitness/ui";
import {
  LanguagePicker,
  t,
  useLanguage,
} from "../../package/addon-i18n/src/ui.js";
import { Records, label, failure } from "./records.js";
import { Login } from "./login.js";
import { Access } from "./access.js";
import { Editor } from "./editor.js";

type State = {
  health: Health;
  session?: Session;
  api: Client;
  resources: Resource[];
};
type Page = {
  route: string;
  title: string;
  icon: IconName;
  resource?: Resource;
};
function pages({ health, session, resources }: State) {
  const items: Page[] = [];
  if (health.addons.includes("mizan"))
    items.push({ route: "mizan", title: "MĪZĀN", icon: "Activity" });
  for (const resource of resources)
    items.push({
      route: "view/" + encodeURIComponent(resource.view.id),
      title: label(resource.menu.title),
      icon:
        resource.view.layout === "board"
          ? "MessageCircle"
          : resource.view.model === "res.user"
            ? "Users"
            : "Table",
      resource,
    });
  if (session?.user?.superuser && session.user.company)
    items.push({
      route: "access",
      title: t("Akses pengguna"),
      icon: "ShieldCheck",
    });
  return items;
}
function settings() {
  return (
    <Row>
      <LanguagePicker />
      <ThemePicker />
    </Row>
  );
}
function Landing({ state, login }: { state: State; login: boolean }) {
  const { health, session } = state;
  const pending = health.authentication && !session?.user;
  const link = pending ? "#/login" : "#/app";
  const title = pending
    ? session?.onboarding
      ? t("Mulai pengaturan")
      : t("Masuk")
    : t("Buka dashboard");
  return (
    <>
      <header id="mast">
        <div className="top">
          <a href="#/">
            <Brand />
          </a>
          <Row>
            <a href="/cast/">NoFace</a>
            <a href="/design/">Design Kit</a>
            {settings()}
          </Row>
        </div>
      </header>
      {login && session && pending ? (
        <>
          <a className="back" href="#/">
            <Icon name="ArrowLeft" />
            {t("Kembali")}
          </a>
          <Login setup={session.onboarding} local={session.localSetup} />
        </>
      ) : (
        <div className="front">
          <section className="cover">
            <div>
              <b className="stamp">MOONWITNESS XV　/　VOL. 01</b>
              <h1>
                {t("Satu ruang.")}
                <br />
                <em>{t("Banyak suara.")}</em>
              </h1>
              <p>
                {t(
                  "Uji analisis MĪZĀN, simpan hasilnya, dan bagikan gagasan dengan tim di ruang kerja perusahaan Anda.",
                )}
              </p>
              <a className="x-link" href={link}>
                {title}
                <Icon name="ArrowRight" />
              </a>
            </div>
            <img src={kickflip} alt="NoFace" />
          </section>
          <div className="feature-grid">
            {[
              ...(health.addons.includes("mizan")
                ? [
                    {
                      title: "MĪZĀN",
                      url: pending ? link : "#/app/mizan",
                      copy: t(
                        "Buka ruang kerja untuk memulai simulasi dan meninjau hasil.",
                      ),
                      image: noodles,
                    },
                  ]
                : []),
              {
                title: "Design Kit",
                url: "/design/",
                copy: t(
                  "Lihat palet, komponen, ikon, dan ilustrasi Moonwitness.",
                ),
                image: fourLah,
              },
              {
                title: "NoFace 37",
                url: "/cast/",
                copy: t("Kenali 37 karakter dan cerita mereka di Kota Sela."),
                image: "/cast/4.png",
              },
            ].map((x) => (
              <a key={x.title} href={x.url}>
                <img src={x.image} alt="" />
                <div>
                  <h2>
                    {x.title} <Icon name="ArrowUpRight" />
                  </h2>
                  <p>{x.copy}</p>
                </div>
              </a>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
function Account({ api, user }: { api: Client; user: User }) {
  const [error, notify] = useState("");
  return (
    <>
      <select
        className="x-input company"
        aria-label={t("Workspace dan perusahaan")}
        value={user.company ?? ""}
        onChange={async (e) => {
          try {
            await api.switchCompany(Number(e.target.value));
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
      <IconButton
        icon="LogOut"
        label={t("Keluar")}
        onClick={async () => {
          try {
            await api.logout();
            location.replace("#/");
            location.reload();
          } catch {
            notify(t("Gagal keluar. Coba lagi."));
          }
        }}
      />
      <output>{error}</output>
    </>
  );
}
const url = (page: Page) => "#/app/" + page.route;
function Dashboard({ state, items }: { state: State; items: Page[] }) {
  const user = state.session?.user,
    company = user?.companies.find((c) => c.id === user.company);
  const board = items.find((p) => p.resource?.view.layout === "board");
  return (
    <>
      <section className="welcome">
        <div>
          <b className="stamp">{company?.workspace ?? "MOONWITNESS XV"}</b>
          <h1>
            {t("Selamat datang")}
            {user ? ", " + user.name : ""}!
          </h1>
          <Row>
            {company && (
              <span>
                <Icon name="Building2" />
                {company.name}
              </span>
            )}
            {user && (
              <span>
                <Icon name="Shield" />
                {user.superuser
                  ? "Superuser"
                  : user.groups.join(", ") || t("Tanpa grup")}
              </span>
            )}
          </Row>
        </div>
        <img src={fourLah} alt="4-Lah" />
      </section>
      <h2 className="subhead">
        {t("Aplikasi")} <small>{items.length}</small>
      </h2>
      <div className="launchers">
        {items.map((p) => (
          <a key={p.route} href={url(p)}>
            <Icon name={p.icon} size={25} />
            <strong>{p.title}</strong>
            <Icon name="ArrowUpRight" size={17} />
          </a>
        ))}
      </div>
      {!items.length && (
        <p>{t("Belum ada modul yang tersedia. Hubungi pengelola akses.")}</p>
      )}
      {board?.resource && (
        <>
          <div className="subhead">
            <h2>{t("Kiriman terbaru")}</h2>
            <a href={url(board)}>{t("Lihat semua")} →</a>
          </div>
          <Records preview resource={board.resource} api={state.api} />
        </>
      )}
    </>
  );
}
function ModelPage({ page, state }: { page: Page; state: State }) {
  const [token, setToken] = useState("");
  return (
    <>
      <h1>{label(page.resource!.view.title)}</h1>
      {page.resource!.view.layout === "board" && (
        <p>{t("Papan internal perusahaan")}</p>
      )}
      {!state.health.authentication && !token ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setToken(String(new FormData(e.currentTarget).get("token")));
            e.currentTarget.reset();
          }}
        >
          <Input
            required
            type="password"
            name="token"
            aria-label={t("Token admin")}
            placeholder={t("Token admin")}
          />
          <Button type="submit">{t("Muat data")}</Button>
        </form>
      ) : (
        <Records resource={page.resource!} api={state.api} token={token} />
      )}
    </>
  );
}
const normalize = (value: string) =>
  value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
function Desk({ state, route }: { state: State; route: string }) {
  const { api, session } = state,
    user = session?.user;
  const items = pages(state),
    current = items.find((p) => p.route === route);
  const [openedEditor, setOpenedEditor] = useState(route === "mizan");
  useEffect(() => {
    if (route === "mizan") setOpenedEditor(true);
  }, [route]);
  const [search, find] = useState(false),
    [query, type] = useState(""),
    [drawer, expand] = useState(false);
  useEffect(() => {
    if (search)
      document.querySelector<HTMLInputElement>(".results input")?.focus();
  }, [search]);
  const links: Page[] = [
    { route: "", title: t("Beranda"), icon: "LayoutDashboard" },
    ...items,
  ];
  const match = links.filter((p) =>
    normalize(p.title).includes(normalize(query.trim())),
  );
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        type("");
        find(true);
      }
      if (e.key === "Escape") expand(false);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  function link(p: Page) {
    return (
      <a
        key={p.route}
        href={url(p)}
        aria-current={route === p.route ? "page" : undefined}
        onClick={() => {
          find(false);
          expand(false);
        }}
      >
        <Icon name={p.icon} />
        {p.title}
      </a>
    );
  }
  return (
    <div className="desk">
      {drawer && (
        <button
          className="scrim"
          aria-label={t("Tutup navigasi")}
          onClick={() => expand(false)}
        />
      )}
      <nav
        className={"rail " + (drawer ? "opened" : "")}
        aria-label={t("Panel navigasi")}
      >
        <a href="#/">
          <Brand />
        </a>
        <small>{t("Ruang kerja")}</small>
        {links.map(link)}
        <small>{t("Jelajahi")}</small>
        <a href="/design/">
          <Icon name="Palette" />
          Design Kit
        </a>
        <a href="/cast/">
          <Icon name="Image" />
          NoFace 37
        </a>
      </nav>
      <div className="content">
        <div className="bar">
          <div className="toggle">
            <IconButton
              label={t("Panel navigasi")}
              icon="Menu"
              onClick={() => expand(true)}
            />
          </div>
          <button
            className="finder"
            aria-label={t("Cari aplikasi")}
            onClick={() => {
              type("");
              find(true);
            }}
          >
            <Icon name="Search" />
            <kbd>Ctrl K</kbd>
          </button>
          {user && <Account api={api} user={user} />}
          {settings()}
        </div>
        <div className="page">
          {route && (
            <div className="crumb">
              <a href="#/app">{t("Beranda")}</a> / {current?.title}
            </div>
          )}
          {!route ? (
            <Dashboard items={items} state={state} />
          ) : !current ? (
            <p>{t("Halaman tidak tersedia atau akses dibatasi.")}</p>
          ) : current.resource ? (
            <ModelPage key={route} page={current} state={state} />
          ) : route === "access" && user?.company ? (
            <>
              <h1>{current.title}</h1>
              <Access company={user.company} companies={user.companies} />
            </>
          ) : null}
          {openedEditor && items.some((p) => p.route === "mizan") && (
            <div hidden={route !== "mizan"}>
              <h1>MĪZĀN</h1>
              <Editor
                api={api}
                canSave={
                  !user ||
                  (!!user.company &&
                    (user.superuser ||
                      user.permissions.includes("mizan.analysis:create")))
                }
              />
            </div>
          )}
        </div>
      </div>
      <Dialog
        open={search}
        close={() => find(false)}
        title={t("Cari aplikasi")}
      >
        <div className="results">
          <Input
            type="search"
            aria-label={t("Cari aplikasi")}
            value={query}
            onChange={(e) => type(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && match.length) {
                location.hash = url(match[0]);
                find(false);
              }
            }}
          />
          {match.map(link)}
          {!match.length && t("Tidak ada hasil yang cocok.")}
        </div>
      </Dialog>
    </div>
  );
}
function subscribe(fn: () => void) {
  window.addEventListener("hashchange", fn);
  return () => window.removeEventListener("hashchange", fn);
}
function App({ state }: { state: State }) {
  useLanguage();
  const path = useSyncExternalStore(subscribe, () => location.hash || "#/");
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [path]);
  const internal = path === "#/app" || path.startsWith("#/app/");
  if (internal && (!state.health.authentication || state.session?.user))
    return <Desk state={state} route={path.slice(6)} />;
  return <Landing state={state} login={internal || path === "#/login"} />;
}
const root = createRoot(document.getElementById("root")!);
async function boot() {
  const publicApi = client();
  const health = await publicApi.health();
  const session = health.authentication ? await publicApi.session() : undefined;
  const api = client("", session?.user?.company);
  const resources =
    health.persistence && (!health.authentication || session?.user)
      ? await api.workspace()
      : [];
  root.render(<App state={{ health, session, api, resources }} />);
}
root.render(<p role="status">{t("Memuat…")}</p>);
boot().catch((error) =>
  root.render(
    <Row>
      <output>{failure(error)}</output>
      <Button onClick={() => location.reload()}>{t("Muat ulang")}</Button>
    </Row>,
  ),
);
