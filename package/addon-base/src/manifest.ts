import {
  model,
  XVModel,
  defineAddon,
  fields as f,
  type Model,
} from "../../ts-kernel/src/index.js";
const label = f.char({ required: true });
const editable = (name: string, fields: Model["fields"]): Model => ({
  name,
  fields,
  access: ["read", "create", "write", "delete"],
});
@model({ name: "res.user", access: ["read", "create", "write", "delete"] })
class ResUser extends XVModel {
  static fields = {
    name: label,
    email: f.char({ unique: true, required: true }),
    active: f.boolean({ default: true }),
    company: f.many2one("res.company"),
  };
}
export default defineAddon({
  name: "base",
  title: "Pengaturan",
  version: "1.0.0",
  depends: [],
  models: [
    ...["company", "partner", "group", "language", "country", "currency"].map(
      (key) => editable("res." + key, { name: label }),
    ),
    ResUser,
    ...[
      "addon",
      "model",
      "model.field",
      "model.data",
      "config",
      "sequence",
      "view",
      "menu",
      "action",
      "access",
      "rule",
    ].map((key): Model => ({
      name: "ir." + key,
      fields: {
        name: f.char({ required: true, unique: true }),
        metadata: f.json(),
      },
      access: key === "config" ? [] : ["read"],
    })),
  ],
  views: [
    {
      id: "base.users",
      model: "res.user",
      type: "list",
      title: "Pengguna",
      fields: ["name", "email", "active"],
    },
  ],
  menus: [{ title: "Pengguna", view: "base.users" }],
});
