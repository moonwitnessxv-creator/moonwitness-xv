import { defineAddon, fields, fail } from "../../ts-kernel/src/index.js";
const model = "community.post";
export default defineAddon({
  name: "community",
  title: "Community",
  version: "1.0.0",
  depends: ["web", "auth"],
  models: [
    {
      name: model,
      scoped: true,
      access: ["read", "create"],
      fields: {
        title: fields.char({ required: true }),
        body: fields.text({ required: true }),
        author: fields.char({ required: true }),
        published: fields.char({ required: true }),
      },
    },
  ],
  prepareCreate: {
    [model]({ title, body }, actor) {
      if (!actor?.company) return fail("Select a company", 403);
      if (
        typeof title !== "string" ||
        !title.trim() ||
        title.length > 120 ||
        typeof body !== "string" ||
        !body.trim() ||
        body.length > 4000
      )
        return fail("Invalid post", 422);
      return {
        title: title.trim(),
        body: body.trim(),
        author: actor.name,
        published: new Date().toISOString(),
      };
    },
  },
  views: [
    {
      id: "community.feed",
      title: "Komunitas",
      model,
      type: "list",
      layout: "board",
      fields: ["title", "body", "author", "published"],
      form: "community.compose",
    },
    {
      id: "community.compose",
      title: "Tulis kiriman",
      model,
      type: "form",
      fields: ["title", "body"],
    },
  ],
  menus: [{ title: "Komunitas", view: "community.feed" }],
});
