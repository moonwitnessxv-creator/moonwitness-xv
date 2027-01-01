import { Type as T } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import {
  extend,
  XVModel,
  defineAddon,
  fail,
  fields,
} from "../../ts-kernel/src/index.js";
import { score, evaluate, formula } from "./score.js";
import type { Analysis, Counts } from "../../ts-client/index.js";
const strict = { additionalProperties: false };
const number = T.Optional(T.Integer());
const input = T.Object(
  { positive: number, negative: number, neutral: number, unresolved: number },
  strict,
);
const atom = T.Object(
  {
    key: T.String(),
    charge: T.Union([
      T.Literal("+"),
      T.Literal("-"),
      T.Literal("0"),
      T.Literal("?"),
    ]),
    evidence: T.String(),
  },
  strict,
);
const bond = T.Object(
  { from: T.String(), to: T.String(), operator: T.String() },
  strict,
);
const analysis = T.Object(
  {
    reference: T.String(),
    source: T.String(),
    atoms: T.Array(atom),
    bonds: T.Optional(T.Array(bond)),
  },
  strict,
);
@extend("res.user")
class Reviewer extends XVModel {
  static fields = { mizan_reviewer: fields.boolean({ default: false }) };
}
export default defineAddon({
  name: "mizan",
  title: "MĪZĀN",
  version: "1.0.0",
  depends: ["base", "web"],
  models: [
    {
      name: "mizan.analysis",
      table: "analyses",
      migration: "database/migrations/001_init.sql",
      fields: {
        payload: fields.json({ required: true }),
        result: fields.json({ required: true }),
      },
      access: ["read", "create"],
    },
  ],
  extensions: [Reviewer],
  prepareCreate: {
    "mizan.analysis": ({ payload }) => {
      if (!Value.Check(analysis, payload)) fail("Invalid analysis", 422);
      return {
        payload,
        result: evaluate({ ...payload, bonds: payload.bonds ?? [] }),
      };
    },
  },
  actions: [
    {
      model: "mizan.analysis",
      name: "score",
      run: (body) =>
        Value.Check(input, body) ? score(body) : fail("Invalid counts"),
    },
  ],
  views: [
    {
      id: "mizan.history",
      model: "mizan.analysis",
      title: "Riwayat analisis",
      type: "list",
      fields: ["payload", "result"],
      columns: [
        { field: "payload", key: "reference", title: "Referensi" },
        { field: "result", key: "raw", title: "Skor" },
        { field: "result", key: "index", title: "Indeks", format: "percent" },
        {
          field: "result",
          key: "coverage",
          title: "Cakupan",
          format: "percent",
        },
        { field: "result", key: "status", title: "Status", format: "status" },
      ],
    },
  ],
  menus: [{ title: "Riwayat", view: "mizan.history" }],
  register(app, env) {
    app.get("/health", () => ({ formula, persistence: !!env }));
    app.post<{ Body: Counts }>(
      "/v1/score",
      { schema: { body: input } },
      (req) => score(req.body),
    );
    app.post<{ Body: Analysis }>(
      "/v1/analyses",
      { schema: { body: analysis } },
      async (req) => {
        const result = evaluate(req.body);
        if (env?.registry.active.some((a) => a.security) && !req.xv)
          fail("Login required", 401);
        const row = await (req.xv ?? env)
          ?.model("mizan.analysis")
          .create({ payload: req.body });
        return { id: row?.id ?? null, score: result };
      },
    );
  },
});
