import { t, useLanguage } from "../addon-i18n/src/ui.js";
import { useState, type ReactNode, type ComponentProps } from "react";
import { fourLah, mark, type IconName } from "@moonwitness/assets";
import { themes, setTheme, type Theme } from "@moonwitness/design";
import {
  Icon,
  IconButton,
  Badge,
  Row,
  Stack,
  Button,
  Input,
  Surface,
  Select,
  type Tone,
} from "./raw.js";
export function Brand() {
  return (
    <span className="x-brand">
      <img src={mark} alt="" width="38" />
      Moonwitness <b>XV</b>
    </span>
  );
}
export function Alert({
  tone = "neutral",
  children,
}: {
  tone?: Tone;
  children: ReactNode;
}) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className="x-alert"
      data-tone={tone}
    >
      <Icon name={tone === "positive" ? "CircleCheck" : "Info"} />
      {children}
    </div>
  );
}
export function EmptyState({
  icon = "Inbox",
  title,
  children,
}: {
  icon?: IconName;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="x-empty">
      <Icon name={icon} size={38} />
      <h3>{title}</h3>
      {children}
    </div>
  );
}
export function Stat({
  label,
  value,
  detail,
}: {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
}) {
  return (
    <Surface>
      <small>{label}</small>
      <div className="x-stat">{value}</div>
      {detail}
    </Surface>
  );
}
export function Search(p: ComponentProps<"input">) {
  return (
    <div className="x-inline">
      <Icon name="Search" />
      <Input type="search" aria-label="Cari" placeholder="Cari…" {...p} />
    </div>
  );
}
export function Breadcrumbs({
  items,
}: {
  items: { label: string; href?: string }[];
}) {
  return (
    <nav aria-label="Lokasi" className="x-row">
      {items.map(({ label, href }, i) => (
        <span className="x-row" key={i}>
          {i > 0 && <Icon name="ChevronRight" size={14} />}
          {href ? <a href={href}>{label}</a> : label}
        </span>
      ))}
    </nav>
  );
}
export function Segments({
  items,
  active,
  onChange,
}: {
  items: string[];
  active: number;
  onChange: (i: number) => void;
}) {
  return (
    <Row>
      {items.map((item, i) => (
        <Button
          key={item}
          tone={active === i ? "accent" : "neutral"}
          aria-pressed={active === i}
          onClick={() => onChange(i)}
        >
          {item}
        </Button>
      ))}
    </Row>
  );
}
export function Pager({
  page,
  total,
  onPage,
}: {
  page: number;
  total: number;
  onPage: (page: number) => void;
}) {
  useLanguage();
  return (
    <Row>
      <IconButton
        icon="ChevronLeft"
        label={t("Sebelumnya")}
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
      />
      {page} / {total}
      <IconButton
        icon="ChevronRight"
        label={t("Berikutnya")}
        disabled={page >= total}
        onClick={() => onPage(page + 1)}
      />
    </Row>
  );
}
export function DataTable({
  headers,
  rows,
}: {
  headers: string[];
  rows: ReactNode[][];
}) {
  return (
    <div className="x-scroll">
      <table>
        <thead>
          <tr>
            {headers.map((h, i) => (
              <th key={i}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function ThemePicker() {
  useLanguage();
  const root = document.documentElement;
  const [dark, mode] = useState(root.dataset.mode === "dark");
  function apply(name: Theme, d: boolean) {
    setTheme(name, d);
    mode(d);
    localStorage.setItem("xv-design", name + ":" + root.dataset.mode);
  }
  return (
    <Row>
      <Select
        aria-label={t("Tema")}
        defaultValue={root.dataset.theme}
        onChange={(e) => apply(e.target.value as Theme, dark)}
      >
        {themes.map((t) => (
          <option key={t}>{t}</option>
        ))}
      </Select>
      <IconButton
        icon={dark ? "Sun" : "Moon"}
        label={dark ? t("Mode terang") : t("Mode gelap")}
        onClick={() => apply((root.dataset.theme as Theme) || themes[0], !dark)}
      />
    </Row>
  );
}
export function AuthPanel({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="x-auth">
      <div className="x-cover">
        <img
          src={fourLah}
          alt="4-Lah — The Bos, berhoodie dengan tato koi dan peoni"
        />
        <span aria-hidden="true">★ 4-LAH　/　37</span>
      </div>
      <section className="login">
        <Stack>
          <div>
            <Badge>{subtitle}</Badge>
          </div>
          <h1>{title}</h1>
          {children}
        </Stack>
      </section>
    </div>
  );
}
