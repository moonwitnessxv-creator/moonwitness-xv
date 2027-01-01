import { useState, useEffect } from "react";
import {
  type Client,
  type Resource,
  type RecordData,
  ClientError,
} from "@moonwitness/client";
import {
  Button,
  Badge,
  Dialog,
  Field,
  Input,
  Textarea,
  Icon,
  EmptyState,
  IconButton,
  Row,
} from "@moonwitness/ui";
import { t, useLanguage } from "../../package/addon-i18n/src/ui.js";
import { english } from "../../package/addon-i18n/src/messages.js";

const labels: Record<string, keyof typeof english> = {
  title: "Judul",
  body: "Isi",
  author: "Penulis",
  published: "Diterbitkan",
  name: "Nama",
  active: "Aktif",
  payload: "Data masukan",
  result: "Hasil",
};
export function label(key: string) {
  const message = Object.hasOwn(labels, key) ? labels[key] : key;
  return Object.hasOwn(english, message)
    ? t(message as keyof typeof english)
    : key;
}
export function failure(error: unknown) {
  if (error instanceof ClientError) {
    if (error.status === 401) return t("Sesi berakhir. Masuk kembali.");
    if (error.status === 409)
      return t("Perusahaan berubah. Muat ulang halaman.");
    if (error.status === 403)
      return t("Halaman tidak tersedia atau akses dibatasi.");
  }
  return t("Gagal memuat data.");
}
function display(value: unknown, key: string) {
  if (typeof value === "boolean") return value ? t("Aktif") : t("Nonaktif");
  if (
    key === "published" &&
    typeof value === "string" &&
    Number.isFinite(Date.parse(value))
  )
    return new Date(value).toLocaleString(document.documentElement.lang);
  return typeof value === "object" && value !== null
    ? JSON.stringify(value, null, 2)
    : String(value ?? "—");
}
type Column = NonNullable<Resource["view"]["columns"]>[number];
function cell(row: RecordData, col: Column) {
  let value = row[col.field];
  if (col.key) {
    value =
      value && typeof value === "object" && Object.hasOwn(value, col.key)
        ? (value as Record<string, unknown>)[col.key]
        : undefined;
  }
  if (col.format === "percent" && typeof value === "number")
    return new Intl.NumberFormat(document.documentElement.lang, {
      style: "percent",
      maximumFractionDigits: 2,
    }).format(value / 100);
  if (col.format === "status")
    return <Badge>{display(value, col.field)}</Badge>;
  return display(value, col.field);
}
function Composer({
  resource,
  api,
  done,
}: {
  resource: Resource;
  api: Client;
  done: () => void;
}) {
  const [busy, setBusy] = useState(false),
    [message, notify] = useState("");
  return (
    <form
      className="x-stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const values: Record<string, unknown> = {};
        setBusy(true);
        try {
          for (const key of resource.create!.fields) {
            const field = resource.fields[key],
              raw = String(data.get(key) ?? "").trim();
            if (field.required && !raw && field.type !== "boolean")
              throw Error();
            if (!raw && !field.required && field.type !== "boolean") continue;
            values[key] =
              field.type === "integer"
                ? Number(raw)
                : field.type === "boolean"
                  ? data.has(key)
                  : field.type === "json"
                    ? JSON.parse(raw)
                    : raw;
          }
          await api.model(resource.view.model).create(values);
          done();
        } catch (err) {
          notify(
            err instanceof ClientError && [401, 409].includes(err.status)
              ? failure(err)
              : t("Gagal menyimpan. Periksa isian dan hak akses."),
          );
        } finally {
          setBusy(false);
        }
      }}
    >
      {resource.create!.fields.map((key) => {
        const field = resource.fields[key];
        const props = { name: key, required: field.required };
        return (
          <Field key={key} label={label(key)}>
            {field.type === "text" || field.type === "json" ? (
              <Textarea {...props} rows={6} />
            ) : field.type === "boolean" ? (
              <input
                name={key}
                type="checkbox"
                defaultChecked={field.default === true}
              />
            ) : (
              <Input
                {...props}
                type={field.type === "integer" ? "number" : "text"}
              />
            )}
          </Field>
        );
      })}
      <output>{message}</output>
      <Button disabled={busy} type="submit">
        {busy ? t("Memproses…") : t("Terbitkan")}
        <Icon name="ArrowRight" />
      </Button>
    </form>
  );
}
export function Records({
  api,
  resource,
  token,
  preview = false,
}: {
  api: Client;
  resource: Resource;
  token?: string;
  preview?: boolean;
}) {
  useLanguage();
  const { view, create } = resource;
  const columns: Column[] =
    view.columns ?? view.fields.map((field) => ({ field, title: field }));
  const [rows, setRows] = useState<RecordData[]>(),
    [error, setError] = useState("");
  const [page, setPage] = useState(0),
    [revision, reload] = useState(0),
    [query, setQuery] = useState("");
  const [selected, select] = useState<RecordData>(),
    [writing, compose] = useState(false);
  const size = preview ? 3 : 10;
  useEffect(() => {
    let active = true;
    setRows(undefined);
    setError("");
    api
      .model(view.model, token)
      .search({
        limit: size + 1,
        offset: size * page,
        newest: true,
        fields: ["id", ...view.fields],
      })
      .then((data) => {
        if (active) setRows(data);
      })
      .catch((err) => active && setError(failure(err)));
    return () => {
      active = false;
    };
  }, [api, view, page, revision, token, size]);
  const visible = rows
    ?.slice(0, size)
    .filter((row) =>
      JSON.stringify(row).toLowerCase().includes(query.trim().toLowerCase()),
    );
  function move(p: number) {
    setPage(p);
    setQuery("");
  }
  return (
    <div className="records">
      {!preview && (
        <div className="tools">
          <Input
            type="search"
            value={query}
            aria-label={t("Cari di halaman ini")}
            placeholder={t("Cari di halaman ini")}
            onChange={(e) => setQuery(e.target.value)}
          />
          <IconButton
            label={t("Perbarui")}
            icon="RefreshCw"
            onClick={() => reload(revision + 1)}
          />
          {create && (
            <Button onClick={() => compose(true)}>
              <Icon name="Plus" />
              {label(create.title)}
            </Button>
          )}
        </div>
      )}
      {error ? (
        <Row>
          <output>{error}</output>
          <Button tone="neutral" onClick={() => location.reload()}>
            {t("Muat ulang")}
          </Button>
        </Row>
      ) : !visible ? (
        <p role="status">{t("Memuat…")}</p>
      ) : !visible.length ? (
        <EmptyState
          title={
            query ? t("Tidak ada hasil yang cocok.") : t("Belum ada data.")
          }
        />
      ) : view.layout === "board" ? (
        <div className="feed">
          {visible.map((row) => (
            <button key={row.id} onClick={() => select(row)}>
              <small>
                {view.fields
                  .slice(2)
                  .map((k) => display(row[k], k))
                  .join("　/　")}
              </small>
              <h3>{display(row[view.fields[0]], view.fields[0])}</h3>
              <p>{display(row[view.fields[1]], view.fields[1])}</p>
            </button>
          ))}
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                {columns.map((c) => (
                  <th key={c.field + "." + c.key}>{label(c.title)}</th>
                ))}
                <th>{t("Detail")}</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.id}>
                  <td>#{row.id}</td>
                  {columns.map((c) => (
                    <td key={c.field + "." + c.key}>
                      <div>{cell(row, c)}</div>
                    </td>
                  ))}
                  <td>
                    <Button tone="neutral" onClick={() => select(row)}>
                      {t("Buka")}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!preview && (
        <footer>
          <Button
            tone="neutral"
            disabled={!page}
            onClick={() => move(page - 1)}
          >
            {t("Sebelumnya")}
          </Button>
          {t("Halaman")} {page + 1}
          <Button
            tone="neutral"
            disabled={!rows || rows.length <= size}
            onClick={() => move(page + 1)}
          >
            {t("Berikutnya")}
          </Button>
        </footer>
      )}
      <Dialog
        open={!!selected}
        close={() => select(undefined)}
        title={label(view.title) + " #" + selected?.id}
      >
        {selected && (
          <dl>
            {view.fields.map((k) => (
              <div key={k}>
                <dt>{label(k)}</dt>
                <dd>{display(selected[k], k)}</dd>
              </div>
            ))}
          </dl>
        )}
      </Dialog>
      {create && (
        <Dialog
          open={writing}
          close={() => compose(false)}
          title={label(create.title)}
        >
          {writing && (
            <Composer
              api={api}
              resource={resource}
              done={() => {
                compose(false);
                move(0);
                reload(revision + 1);
              }}
            />
          )}
        </Dialog>
      )}
    </div>
  );
}
