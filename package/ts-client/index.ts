export type Charge = "+" | "-" | "0" | "?";
export type Counts = Record<
  "positive" | "negative" | "neutral" | "unresolved",
  number
>;
export type Analysis = {
  reference: string;
  source: string;
  atoms: Array<{ key: string; evidence: string; charge: Charge }>;
  bonds: Array<{ from: string; to: string; operator: string }>;
};
export type Score = Counts & {
  formula: string;
  index: number | null;
  active: number | null;
  npi: number | null;
  minimum: number | null;
  maximum: number | null;
  raw: number;
  weighted: number;
  coverage: number;
  status: "HOLD" | "REVIEW" | "VERIFY";
};
export function counts(a: Analysis): Counts {
  const keys = {
    "+": "positive",
    "-": "negative",
    "0": "neutral",
    "?": "unresolved",
  } as const;
  const c = { positive: 0, negative: 0, neutral: 0, unresolved: 0 };
  for (const atom of a.atoms) c[keys[atom.charge]]++;
  return c;
}
export function client(base = "", company?: number) {
  async function post<T>(path: string, body: unknown): Promise<T> {
    const res = await fetch(base + "/v1/" + path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(company ? { "X-XV-Company": String(company) } : {}),
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  }
  return {
    score: (input: Counts) => post<Score>("score", input),
    analyze: (input: Analysis) =>
      post<{ id: number | null; score: Score }>("analyses", input),
  };
}
