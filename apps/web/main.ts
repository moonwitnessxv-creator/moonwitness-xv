import { t, subscribe } from "../../package/addon-i18n/src/ui.js";
import {
  client,
  counts,
  type Analysis,
  type Score,
  type Charge,
} from "@moonwitness/client";

const el = (id: string) => document.getElementById(id)!;
const pct = (x: number | null) => (x === null ? "—" : x.toFixed(2) + "%");
const summary = (s: Score) => s.raw + " / " + pct(s.index);
const report = (error: unknown) => {
  el("notice").textContent = String(error);
};
export async function start(company?: number) {
  const api = client("", company);
  const sample: Analysis = await (await fetch("/sample.json")).json();
  let draft = structuredClone(sample);
  let version = 0;
  el("source").textContent = sample.source;
  el("before").textContent = summary(await api.score(counts(sample)));
  async function refresh() {
    const current = ++version;
    el("after").textContent = "…";
    el("detail").textContent = el("notice").textContent = "";
    try {
      const s = await api.score(counts(draft));
      if (current !== version) return;
      el("after").textContent = summary(s);
      el("detail").textContent = [
        s.status,
        t("Cakupan ") + pct(s.coverage),
        t("Rentang ") + pct(s.minimum) + " – " + pct(s.maximum),
      ].join(" · ");
    } catch (e) {
      if (current === version) report(e);
    }
  }
  function render() {
    el("atoms").replaceChildren();
    for (const atom of draft.atoms) {
      const row = document.createElement("label");
      row.className = "row";
      const text = document.createElement("span");
      const key = document.createElement("small");
      key.textContent = atom.key;
      text.append(key, atom.evidence);
      const select = document.createElement("select");
      for (const value of ["+", "-", "0", "?"])
        select.add(new Option(value, value));
      select.value = atom.charge;
      select.onchange = () => {
        atom.charge = select.value as Charge;
        refresh();
      };
      row.append(text, select);
      el("atoms").append(row);
    }
    refresh();
  }
  el("reset").onclick = () => {
    draft = structuredClone(sample);
    render();
  };
  const save = el("save") as HTMLButtonElement;
  save.onclick = async () => {
    const current = version;
    save.disabled = true;
    try {
      const { id } = await api.analyze(draft);
      if (current === version)
        el("notice").textContent = id
          ? t("Tersimpan #") + id
          : t("Diperiksa tanpa penyimpanan. Database belum aktif.");
    } catch (e) {
      report(e);
    } finally {
      save.disabled = false;
    }
  };
  render();
  subscribe(() => void refresh());
}

for (const node of document.querySelectorAll<HTMLElement>(
  "#editor [data-en]",
)) {
  const original = node.textContent;
  function update() {
    node.textContent =
      document.documentElement.lang === "en" ? node.dataset.en! : original;
  }
  subscribe(update);
  update();
}
