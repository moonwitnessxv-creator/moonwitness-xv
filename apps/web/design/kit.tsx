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
  return (
    <Section id="design" n="01" title="Design set">
      <Surface>
        <Stack>
          <Row>
            <h3>Warna semantik</h3>
            <a href="#top">Ganti tema ↑</a>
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
                Satu identitas visual untuk setiap workspace. Pilih tema di atas
                untuk melihat komponen berubah.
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
  const [value, set] = useState(68),
    [open, show] = useState(false),
    [count, click] = useState(0);
  return (
    <Section id="raw" n="02" title="Raw components">
      <div className="cols">
        <Surface>
          <Stack>
            <h3>Aksi & status</h3>
            <Row>
              <Button onClick={() => show(true)}>
                <Icon name="Plus" />
                Buka dialog
              </Button>
              <Button tone="neutral" onClick={() => click(count + 1)}>
                Klik · {count}
              </Button>
              <Button disabled>Nonaktif</Button>
            </Row>
            <Dialog open={open} title="Contoh dialog" close={() => show(false)}>
              <Stack>
                <p>Tekan Esc atau tombol di bawah untuk kembali.</p>
                <Button onClick={() => show(false)}>Selesai</Button>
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
                label="Atur ulang"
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
                <Switch defaultChecked /> Aktif
              </label>
              <label>
                <CheckBox /> Simpan
              </label>
              <label>
                <Radio name="channel" defaultChecked /> A
              </label>
              <label>
                <Radio name="channel" /> B
              </label>
            </Row>
            <Field label={"Progres · " + value + "%"}>
              <Slider
                value={value}
                onChange={(e) => set(Number(e.target.value))}
              />
            </Field>
            <Progress aria-label="Progres" value={value} />
          </Stack>
        </Surface>
        <Surface>
          <Stack>
            <h3>Formulir</h3>
            <Field label="Nama">
              <Input placeholder="Nama lengkap" />
            </Field>
            <Field label="Kata sandi">
              <PasswordInput
                placeholder="Contoh interaksi"
                autoComplete="off"
              />
            </Field>
            <Field label="Peran">
              <Select>
                <option>Editor</option>
                <option>Reviewer</option>
              </Select>
            </Field>
            <Field label="Catatan" hint="Data contoh tidak disimpan.">
              <Textarea placeholder="Tulis sesuatu…" rows={3} />
            </Field>
          </Stack>
        </Surface>
      </div>
    </Section>
  );
}
function Blocks() {
  const [page, setPage] = useState(1),
    [tab, select] = useState(0);
  return (
    <Section id="blocks" n="03" title="Blocks">
      <Stack>
        <Breadcrumbs
          items={[{ label: "Katalog", href: "#top" }, { label: "Contoh blok" }]}
        />
        <div className="cols">
          <Stat
            label="Komponen React"
            value={Object.keys(UI).length}
            detail={<Badge>UI</Badge>}
          />
          <Stat
            label="Ikon tersedia"
            value={Object.keys(icons).length}
            detail={<Badge tone="positive">SVG</Badge>}
          />
        </div>
        <Alert tone="positive">Contoh workspace siap digunakan.</Alert>
        <Surface>
          <Stack>
            <Segments
              items={["Anggota", "Undangan"]}
              active={tab}
              onChange={select}
            />
            {tab === 0 ? (
              <>
                <DataTable
                  headers={["Nama", "Peran", "Status"]}
                  rows={[
                    [
                      page === 1 ? "Ayu" : "Nanda",
                      page === 1 ? "Reviewer" : "Editor",
                      <Badge tone="positive">Aktif</Badge>,
                    ],
                  ]}
                />
                <Pager page={page} total={2} onPage={setPage} />
              </>
            ) : (
              <EmptyState title="Belum ada undangan">
                <img
                  src={noodles}
                  width="150"
                  alt="NoFace menunggu sambil makan mi"
                />
                <p>Undangan baru akan muncul di sini.</p>
              </EmptyState>
            )}
            <Accordion title="Cara memakai blok">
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
  const [query, filter] = useState("");
  const names = (Object.keys(icons) as IconName[]).filter((k) =>
    k.toLowerCase().includes(query.toLowerCase().trim()),
  );
  return (
    <Section id="icons" n="04" title="Ikon">
      <Stack>
        <Row>
          <Search
            onChange={(e) => filter(e.target.value)}
            placeholder="Cari ikon, misalnya Moon"
          />
          <Badge>{names.length} SVG</Badge>
        </Row>
        <div className="tiles">
          {names.map((k) => (
            <button
              key={k}
              title={"Unduh " + k + ".svg"}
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
        {!names.length && <EmptyState title="Ikon tidak ditemukan" />}
        <small>
          Lucide · Klik ikon untuk mengunduh SVG. Lisensi disertakan dalam ZIP.
        </small>
      </Stack>
    </Section>
  );
}
function Art() {
  return (
    <Section id="art" n="05" title="Artwork & stiker">
      <Row>
        <a className="x-link" href="/cast/">
          Galeri karakter
        </a>
        <a className="x-link" href="/noface-37.zip" download>
          Unduh 37 karakter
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
  return (
    <div id="top">
      <header>
        <a href="/">
          <Brand />
        </a>
        <ThemePicker />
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
            <Icon name="Download" />
            Unduh paket aset
          </a>
        </div>
        <img src={fourLah} alt="4-Lah — The Bos" />
      </div>
      <nav>
        <a href="/cast/">Karakter</a>
        {Object.entries({
          design: "Design set",
          raw: "Raw",
          blocks: "Blocks",
          icons: "Ikon",
          art: "Artwork",
        }).map(([id, name]) => (
          <a key={id} href={"#" + id}>
            {name}
          </a>
        ))}
        <a href="#top" aria-label="Ke atas">
          <Icon name="ArrowUp" />
        </a>
      </nav>
      <Foundation />
      <Raw />
      <Blocks />
      <Library />
      <Art />
      <footer>
        <a href="/">← Kembali ke aplikasi</a>
      </footer>
    </div>
  );
}
createRoot(document.getElementById("kit")!).render(<Kit />);
