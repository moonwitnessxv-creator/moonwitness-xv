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

import type { Field, View } from "../ts-kernel/src/index.js";
export type Company = { id: number; workspace: string; name: string };
export type User = {
  name: string;
  company?: number;
  companies: Company[];
  groups: string[];
  permissions: string[];
  superuser: boolean;
};
export type Session = {
  user: User | null;
  onboarding: boolean;
  localSetup: boolean;
};
export type Health = {
  addons: string[];
  persistence: boolean;
  authentication: boolean;
};
export type Resource = {
  menu: { title: string; view: string };
  view: View;
  create?: View;
  fields: Record<string, Field>;
};
export type RecordData = Record<string, unknown> & { id: number };
export type Search = {
  limit?: number;
  offset?: number;
  fields?: string[];
  newest?: boolean;
  domain?: [string, "=", string | number | boolean][];
};
export type AdminData = {
  workspaces: { id: number; name: string }[];
  scoped: string[];
  users: {
    companies: number[];
    email: string;
    name: string;
    groups: string[];
    superuser: boolean;
  }[];
  groups: { code: string; permissions: string[] }[];
  operations: [string, string][];
};

export class ClientError extends Error {
  constructor(readonly status: number) {
    super("HTTP " + status);
  }
}
export function client(base = "", company?: number) {
  async function send<T>(
    path: string,
    body?: unknown,
    token?: string,
  ): Promise<T> {
    const response = await fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        ...(company ? { "X-XV-Company": String(company) } : {}),
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new ClientError(response.status);
    return response.json();
  }
  const api = "/api/v1/";
  const auth = api + "auth/";
  return {
    health: () => send<Health>(api + "health"),
    session: () => send<Session>(auth + "session"),
    onboard: (data: object) => send(auth + "onboard", data),
    login: (data: object) => send(auth + "login", data),
    logout: () => send(auth + "logout", {}),
    switchCompany: (id: number) => send(auth + "company", { company: id }),
    admin: () => send<AdminData>(auth + "admin"),
    manage: (args: FormDataEntryValue[], password?: FormDataEntryValue) =>
      send(auth + "admin", { args, password }),
    workspace: () => send<Resource[]>(api + "metadata/workspace"),
    model: (name: string, token?: string) => {
      const path = api + "models/" + encodeURIComponent(name) + "/";
      return {
        search: (params: Search = {}) =>
          send<RecordData[]>(path + "search", params, token),
        read: (id: number) => send<RecordData>(path + "read", { id }, token),
        create: (values: Record<string, unknown>) =>
          send<{ id: number }>(path + "create", values, token),
      };
    },
    sample: () => send<Analysis>("/sample.json"),
    score: (input: Counts) => send<Score>("/v1/score", input),
    analyze: (input: Analysis) =>
      send<{ id: number | null; score: Score }>("/v1/analyses", input),
  };
}
export type Client = ReturnType<typeof client>;
