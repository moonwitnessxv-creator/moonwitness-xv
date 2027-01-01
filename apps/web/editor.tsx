import { useEffect, useState } from "react";
import {
  counts,
  type Analysis,
  type Client,
  type Score,
  type Charge,
} from "@moonwitness/client";
import { Button, Select } from "@moonwitness/ui";
import { t, useLanguage } from "../../package/addon-i18n/src/ui.js";

const pct = (n: number | null) => (n === null ? "—" : n.toFixed(2) + "%");
const summary = (s?: Score) => (s ? s.raw + " / " + pct(s.index) : "…");
export function Editor({ api, canSave }: { api: Client; canSave: boolean }) {
  useLanguage();
  const [sample, setSample] = useState<Analysis>(),
    [draft, setDraft] = useState<Analysis>();
  const [before, setBefore] = useState<Score>(),
    [score, setScore] = useState<Score>();
  const [message, notify] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    api
      .sample()
      .then(async (data) => {
        const initial = await api.score(counts(data));
        if (active) {
          setSample(data);
          setBefore(initial);
          setDraft(data);
        }
      })
      .catch(() => active && notify(t("Gagal memuat data.")));
    return () => {
      active = false;
    };
  }, [api]);
  useEffect(() => {
    if (!draft) return;
    let active = true;
    setScore(undefined);
    notify("");
    api
      .score(counts(draft))
      .then((s) => active && setScore(s))
      .catch(() => active && notify(t("Gagal memuat data.")));
    return () => {
      active = false;
    };
  }, [api, draft]);
  return (
    <div id="editor">
      <main>
        <aside>
          <h2>{draft?.reference}</h2>
          <p>{draft?.source}</p>
          <section>
            {t("Sebelum")}
            <strong>{summary(before)}</strong>
            {t("Simulasi")}
            <strong>{summary(score)}</strong>
            {score && (
              <div>
                {score.status} · {t("Cakupan ")}
                {pct(score.coverage)} · {t("Rentang ")}
                {pct(score.minimum)} – {pct(score.maximum)}
              </div>
            )}
          </section>
          <footer>
            <Button
              tone="neutral"
              disabled={busy}
              onClick={() => {
                notify("");
                setDraft(sample);
              }}
            >
              {t("Atur ulang")}
            </Button>
            {canSave && (
              <Button
                disabled={!draft || busy || !score}
                onClick={async () => {
                  if (!draft) return;
                  setBusy(true);
                  try {
                    const result = await api.analyze(draft);
                    notify(
                      result.id
                        ? t("Tersimpan #") + result.id
                        : t(
                            "Diperiksa tanpa penyimpanan. Database belum aktif.",
                          ),
                    );
                  } catch {
                    notify(t("Gagal menyimpan. Periksa isian dan hak akses."));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {t("Kirim analisis")}
              </Button>
            )}
          </footer>
          <output>{message}</output>
        </aside>
        <div>
          <h2>
            {draft?.atoms.length} {t("unit makna")}
          </h2>
          <p>
            {t(
              "Ubah nilai untuk simulasi. Pilih ? jika belum diputuskan. Skor ini tidak menetapkan kebenaran tafsir.",
            )}
          </p>
          {draft?.atoms.map((atom, i) => (
            <label key={i} className="row">
              <span>
                <small>{atom.key}</small>
                {atom.evidence}
              </span>
              <Select
                value={atom.charge}
                disabled={busy}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    atoms: draft.atoms.map((a, j) =>
                      j === i ? { ...a, charge: e.target.value as Charge } : a,
                    ),
                  })
                }
              >
                {["+", "-", "0", "?"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </Select>
            </label>
          ))}
        </div>
      </main>
    </div>
  );
}
