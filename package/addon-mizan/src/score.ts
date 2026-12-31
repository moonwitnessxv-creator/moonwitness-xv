import {
  counts,
  type Counts,
  type Score,
  type Analysis,
} from "../../ts-client/index.js";
import { fail } from "../../ts-kernel/src/index.js";
export const formula = "MIZAN_4357_V1";
const percent = (x: number, y: number) => (y ? (100 * x) / y : null);
const index = (p: number, n: number) =>
  percent(57 * p - 43 * n, 57 * p + 43 * n);
export function score({
  positive: p = 0,
  negative: n = 0,
  neutral: u = 0,
  unresolved: q = 0,
}: Partial<Counts>): Score {
  if ([p, n, u, q].some((v) => !Number.isInteger(v) || v < 0 || v > 1e6))
    fail("Invalid counts", 422);
  const total = p + n + u + q,
    delta = 57 * p - 43 * n;
  if (!total) fail("Empty analysis", 422);
  return {
    positive: p,
    negative: n,
    neutral: u,
    unresolved: q,
    formula,
    raw: p - n,
    weighted: delta / 100,
    index: index(p, n),
    npi: percent(p - n, total - q),
    active: percent(p - n, p + n),
    coverage: percent(total - q, total)!,
    minimum: index(p, n + q),
    maximum: index(p + q, n),
    status: q || !delta ? "HOLD" : delta < 0 ? "REVIEW" : "VERIFY",
  };
}
export function evaluate(a: Analysis) {
  const seen = new Set<string>();
  if (!a.reference.trim()) fail("Missing reference", 422);
  for (const { key, evidence, charge } of a.atoms) {
    if (
      !key.trim() ||
      seen.has(key) ||
      !evidence.trim() ||
      !a.source.includes(evidence) ||
      !["+", "-", "0", "?"].includes(charge)
    )
      fail("Invalid atom", 422);
    seen.add(key);
  }
  for (const b of a.bonds ?? [])
    if (
      !seen.has(b.from) ||
      !seen.has(b.to) ||
      b.from === b.to ||
      !b.operator.trim()
    )
      fail("Invalid bond", 422);
  return score(counts(a));
}
