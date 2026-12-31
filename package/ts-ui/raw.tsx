import { t, useLanguage } from "../addon-i18n/src/ui.js";
import {
  useState,
  useId,
  useRef,
  useEffect,
  type ComponentProps as Props,
  type ReactNode,
} from "react";
import { icons, type IconName } from "@moonwitness/assets";
export type Tone = "accent" | "neutral" | "positive" | "danger" | "warning";
export function Icon({
  name,
  size = 20,
  ...props
}: { name: IconName; size?: number } & Props<"svg">) {
  const Symbol = icons[name];
  return <Symbol size={size} aria-hidden="true" {...props} />;
}
export function Button({
  tone = "accent",
  className = "",
  type = "button",
  ...p
}: Props<"button"> & { tone?: Tone }) {
  return (
    <button
      type={type}
      className={"x-button " + className}
      data-tone={tone}
      {...p}
    />
  );
}
export function IconButton({
  icon,
  label,
  ...p
}: Omit<Props<typeof Button>, "children"> & { icon: IconName; label: string }) {
  return (
    <Button tone="neutral" title={label} aria-label={label} {...p}>
      <Icon name={icon} />
    </Button>
  );
}
export function Input(p: Props<"input">) {
  return <input className="x-input" {...p} />;
}
export function Select(p: Props<"select">) {
  return <select className="x-input" {...p} />;
}
export function Textarea(p: Props<"textarea">) {
  return <textarea className="x-input" {...p} />;
}
export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="x-field">
      {label}
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function CheckBox(p: Props<"input">) {
  return <input {...p} type="checkbox" />;
}
export function Switch(p: Props<"input">) {
  return <CheckBox className="x-switch" {...p} role="switch" />;
}
export function Radio(p: Props<"input">) {
  return <input {...p} type="radio" />;
}
export function Slider(p: Props<"input">) {
  return <input {...p} type="range" />;
}
export function Progress(p: Props<"progress">) {
  return <progress max={100} {...p} />;
}
export function Badge({
  tone = "accent",
  ...p
}: Props<"span"> & { tone?: Tone }) {
  return <span className="x-badge" data-tone={tone} {...p} />;
}
export function Avatar({ name, src }: { name: string; src?: string }) {
  return (
    <span className="x-avatar" title={name}>
      {src ? (
        <img src={src} alt={name} />
      ) : (
        name
          .split(" ")
          .map((x) => x[0])
          .join("")
          .slice(0, 2)
          .toUpperCase()
      )}
    </span>
  );
}
export function Spinner() {
  return (
    <span role="status" aria-label="Memuat">
      <Icon name="Loader" className="x-spin" />
    </span>
  );
}
export function Skeleton(p: Props<"div">) {
  return <div aria-hidden className="x-skeleton" {...p} />;
}
export function Divider() {
  return <hr className="x-divider" />;
}
export function Surface(p: Props<"section">) {
  return <section className="x-surface" {...p} />;
}
export function Stack(p: Props<"div">) {
  return <div className="x-stack" {...p} />;
}
export function Row(p: Props<"div">) {
  return <div className="x-row" {...p} />;
}
export function PasswordInput(p: Props<"input">) {
  useLanguage();
  const [show, toggle] = useState(false);
  return (
    <div className="x-inline">
      <Input {...p} type={show ? "text" : "password"} />
      <button
        type="button"
        aria-label={
          show ? t("Sembunyikan kata sandi") : t("Tampilkan kata sandi")
        }
        aria-pressed={show}
        onClick={() => toggle(!show)}
      >
        <Icon name={show ? "EyeOff" : "Eye"} />
      </button>
    </div>
  );
}
export function Accordion({ title, children, ...p }: Props<"details">) {
  return (
    <details {...p}>
      <summary>{title}</summary>
      {children}
    </details>
  );
}
export function Dialog({
  open,
  title,
  close,
  children,
}: {
  open: boolean;
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  useLanguage();
  const ref = useRef<HTMLDialogElement>(null),
    id = useId();
  useEffect(() => {
    const d = ref.current!;
    if (open) d.showModal();
    else d.close();
  }, [open]);
  return (
    <dialog
      className="x-dialog"
      aria-labelledby={id}
      ref={ref}
      onCancel={close}
    >
      <Row>
        <h3 id={id}>{title}</h3>
        <IconButton label={t("Tutup")} icon="X" onClick={close} />
      </Row>
      {children}
    </dialog>
  );
}
