import {
  t,
  useLanguage,
  LanguagePicker,
} from "../../../package/addon-i18n/src/ui.js";
import "../theme.js";
import "./kit.css";
import { createRoot } from "react-dom/client";
import { useState, type ReactNode } from "react";
import {
  artwork,
  stickers,
  kickflip,
  fourLah,
  noodles,
  icons,
  type IconName,
} from "@moonwitness/assets";
import { swatches } from "@moonwitness/design";
import * as UI from "@moonwitness/ui";
import {
  Brand,
  ThemePicker,
  Icon,
  IconButton,
  Button,
  Input,
  Select,
  Field,
  Textarea,
  CheckBox,
  Switch,
  Radio,
  Slider,
  Progress,
  Avatar,
  Badge,
  Surface,
  Stack,
  Row,
  Divider,
  Spinner,
  Skeleton,
  Dialog,
  PasswordInput,
  Accordion,
  Stat,
  Alert,
  Pager,
  Breadcrumbs,
  DataTable,
  EmptyState,
  Segments,
  Search,
} from "@moonwitness/ui";

function Section({
  id,
  n,
  title,
  children,
}: {
  id: string;
  n: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="chapter" id={id}>
      <h2>
        <em>{n}</em>
        {title}
      </h2>
      {children}
    </section>
  );
}
function Foundation() {
  useLanguage();
  return (
    <Section id="design" n="01" title="Design set">
      <Surface>
        <Stack>
          <Row>
            <h3>{t("Warna semantik")}</h3>
            <a href="#top">{t("Ganti tema ↑")}</a>
          </Row>
          <div className="swatches">
            {swatches.map((key) => (
              <div key={key}>
                <div style={{ background: "var(--" + key + ")" }} />
                <code>--{key}</code>
              </div>
            ))}
          </div>
          <Divider />
          <div className="cols">
            <div>
              <small>DISPLAY / ANTON</small>
              <h2>
                NO FACE.
                <br />
                ALL FUN!
              </h2>
            </div>
            <Stack>
              <small>BODY / MANROPE</small>
              <h3>Aa Bb Cc • 1234567890</h3>
              <p>
                {t(
                  "Satu identitas visual untuk setiap workspace. Pilih tema di atas untuk melihat komponen berubah.",
                )}
              </p>
              <code>Space / 4 · 8 · 12 · 16 · 24 · 32</code>
            </Stack>
          </div>
        </Stack>
      </Surface>
    </Section>
  );
}
function Raw() {
  useLanguage();
  const [value, set] = useState(68),
    [open, show] = useState(false),
    [count, click] = useState(0);
  return (
    <Section id="raw" n="02" title="Raw components">
      <div className="cols">
        <Surface>
          <Stack>
            <h3>{t("Aksi & status")}</h3>
            <Row>
              <Button onClick={() => show(true)}>
                <Icon name="Plus" /> {t("Buka dialog")}{" "}
              </Button>
              <Button tone="neutral" onClick={() => click(count + 1)}>
                {" "}
                {t("Klik ·")} {count}
              </Button>
              <Button disabled>{t("Nonaktif")}</Button>
            </Row>
            <Dialog
              open={open}
              title={t("Contoh dialog")}
              close={() => show(false)}
            >
              <Stack>
                <p>{t("Tekan Esc atau tombol di bawah untuk kembali.")}</p>
                <Button onClick={() => show(false)}>{t("Selesai")}</Button>
              </Stack>
            </Dialog>
            <Row>
              {(
                ["positive", "warning", "danger", "neutral", "accent"] as const
              ).map((t) => (
                <Badge key={t} tone={t}>
                  {t}
                </Badge>
              ))}
            </Row>
            <Divider />
            <Row>
              <Avatar name="No Face" src={stickers.NoFace} />
              <Avatar name="Moon Witness" />
              <Spinner />
              <IconButton
                label={t("Atur ulang")}
                icon="RefreshCw"
                onClick={() => {
                  click(0);
                  set(68);
                }}
              />
            </Row>
            <Skeleton />
            <Row>
              <label>
                <Switch defaultChecked /> {t("Aktif")}{" "}
              </label>
              <label>
                <CheckBox /> {t("Simpan")}{" "}
              </label>
              <label>
                <Radio name="channel" defaultChecked /> A
              </label>
              <label>
                <Radio name="channel" /> B
              </label>
            </Row>
            <Field label={t("Progres · ") + value + "%"}>
              <Slider
                value={value}
                onChange={(e) => set(Number(e.target.value))}
              />
            </Field>
            <Progress aria-label={t("Progres")} value={value} />
          </Stack>
        </Surface>
        <Surface>
          <Stack>
            <h3>{t("Formulir")}</h3>
            <Field label={t("Nama")}>
              <Input placeholder={t("Nama lengkap")} />
            </Field>
            <Field label={t("Kata sandi")}>
              <PasswordInput
                placeholder={t("Contoh interaksi")}
                autoComplete="off"
              />
            </Field>
            <Field label={t("Peran")}>
              <Select>
                <option>Editor</option>
                <option>Reviewer</option>
              </Select>
            </Field>
            <Field label={t("Catatan")} hint={t("Data contoh tidak disimpan.")}>
              <Textarea placeholder={t("Tulis sesuatu…")} rows={3} />
            </Field>
          </Stack>
        </Surface>
      </div>
    </Section>
  );
}
function Blocks() {
  useLanguage();
  const [page, setPage] = useState(1),
    [tab, select] = useState(0);
  return (
    <Section id="blocks" n="03" title="Blocks">
      <Stack>
        <Breadcrumbs
          items={[
            { label: t("Katalog"), href: "#top" },
            { label: t("Contoh blok") },
          ]}
        />
        <div className="cols">
          <Stat
            label={t("Komponen React")}
            value={Object.keys(UI).length}
            detail={<Badge>UI</Badge>}
          />
          <Stat
            label={t("Ikon tersedia")}
            value={Object.keys(icons).length}
            detail={<Badge tone="positive">SVG</Badge>}
          />
        </div>
        <Alert tone="positive">{t("Contoh workspace siap digunakan.")}</Alert>
        <Surface>
          <Stack>
            <Segments
              items={[t("Anggota"), t("Undangan")]}
              active={tab}
              onChange={select}
            />
            {tab === 0 ? (
              <>
                <DataTable
                  headers={[t("Nama"), t("Peran"), "Status"]}
                  rows={[
                    [
                      page === 1 ? "Ayu" : "Nanda",
                      page === 1 ? "Reviewer" : "Editor",
                      <Badge tone="positive">{t("Aktif")}</Badge>,
                    ],
                  ]}
                />
                <Pager page={page} total={2} onPage={setPage} />
              </>
            ) : (
              <EmptyState title={t("Belum ada undangan")}>
                <img
                  src={noodles}
                  width="150"
                  alt={t("NoFace menunggu sambil makan mi")}
                />
                <p>{t("Undangan baru akan muncul di sini.")}</p>
              </EmptyState>
            )}
            <Accordion title={t("Cara memakai blok")}>
              <code>
                import {"{ DataTable, Pager }"} from '@moonwitness/ui/blocks'
              </code>
            </Accordion>
          </Stack>
        </Surface>
      </Stack>
    </Section>
  );
}
function Library() {
  useLanguage();
  const [query, filter] = useState("");
  const names = (Object.keys(icons) as IconName[]).filter((k) =>
    k.toLowerCase().includes(query.toLowerCase().trim()),
  );
  return (
    <Section id="icons" n="04" title={t("Ikon")}>
      <Stack>
        <Row>
          <Search
            onChange={(e) => filter(e.target.value)}
            placeholder={t("Cari ikon, misalnya Moon")}
          />
          <Badge>{names.length} SVG</Badge>
        </Row>
        <div className="tiles">
          {names.map((k) => (
            <button
              key={k}
              title={t("Unduh ") + k + ".svg"}
              onClick={(e) => {
                const svg = e.currentTarget
                  .querySelector("svg")!
                  .cloneNode(true) as SVGElement;
                svg.setAttribute("stroke", "#17141a");
                const anchor = document.createElement("a");
                anchor.href =
                  "data:image/svg+xml;charset=utf-8," +
                  encodeURIComponent(
                    new XMLSerializer().serializeToString(svg),
                  );
                anchor.download = k + ".svg";
                anchor.click();
              }}
            >
              <Icon name={k} size={26} />
              <small>{k}</small>
            </button>
          ))}
        </div>
        {!names.length && <EmptyState title={t("Ikon tidak ditemukan")} />}
        <small>
          {" "}
          {t(
            "Lucide · Klik ikon untuk mengunduh SVG. Lisensi disertakan dalam ZIP.",
          )}{" "}
        </small>
      </Stack>
    </Section>
  );
}
function Art() {
  useLanguage();
  return (
    <Section id="art" n="05" title={t("Artwork & stiker")}>
      <Row>
        <a className="x-link" href="/cast/">
          {" "}
          {t("Galeri karakter")}{" "}
        </a>
        <a className="x-link" href="/noface-37.zip" download>
          {" "}
          {t("Unduh 37 karakter")}{" "}
        </a>
      </Row>
      <div className="art">
        {Object.entries({
          "4-Lah": fourLah,
          Kickflip: kickflip,
          Noodles: noodles,
          ...stickers,
          ...artwork,
        }).map(([title, url]) => (
          <a
            key={title}
            href={url}
            download={
              title +
              (title === "4-Lah" || title === "Kickflip" || title === "Noodles"
                ? ".png"
                : ".svg")
            }
          >
            <img loading="lazy" src={url} alt={title} />
            <Row>
              {title}
              <Icon name="Download" size={17} />
            </Row>
          </a>
        ))}
      </div>
    </Section>
  );
}
function Kit() {
  useLanguage();
  return (
    <div id="top">
      <header>
        <a href="/">
          <Brand />
        </a>
        <Row>
          <LanguagePicker />
          <ThemePicker />
        </Row>
      </header>
      <div className="poster">
        <div>
          <b>MOONWITNESS XV &nbsp; / &nbsp; VOL. 01</b>
          <h1>
            NOFACE
            <br />
            <span>DESIGN KIT</span>
          </h1>
          <a className="x-link" href="/moonwitness-kit.zip" download>
            <Icon name="Download" /> {t("Unduh paket aset")}{" "}
          </a>
        </div>
        <img src={fourLah} alt="4-Lah — The Bos" />
      </div>
      <nav>
        <a href="/cast/">{t("Karakter")}</a>
        {Object.entries({
          design: "Design set",
          raw: "Raw",
          blocks: "Blocks",
          icons: t("Ikon"),
          art: "Artwork",
        }).map(([id, name]) => (
          <a key={id} href={"#" + id}>
            {name}
          </a>
        ))}
        <a href="#top" aria-label={t("Ke atas")}>
          <Icon name="ArrowUp" />
        </a>
      </nav>
      <Foundation />
      <Raw />
      <Blocks />
      <Library />
      <Art />
      <footer>
        <a href="/">{t("← Kembali ke aplikasi")}</a>
      </footer>
    </div>
  );
}
createRoot(document.getElementById("kit")!).render(<Kit />);
