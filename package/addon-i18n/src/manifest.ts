import { defineAddon } from "../../ts-kernel/src/index.js";
import { languages, fallback } from "./locale.js";
export default defineAddon({
  name: "i18n",
  title: "Languages",
  version: "1.0.0",
  depends: ["base"],
  register(app) {
    app.get("/api/v1/languages", async () => ({ languages, fallback }));
  },
});
