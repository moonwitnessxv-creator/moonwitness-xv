import { defineAddon } from "../../ts-kernel/src/index.js";
import serve from "@fastify/static";
import { resolve } from "node:path";
export default defineAddon({
  name: "web",
  title: "Web",
  version: "1.0.0",
  depends: ["base"],
  register(app) {
    app.register(serve, { root: resolve("dist/public") });
  },
});
