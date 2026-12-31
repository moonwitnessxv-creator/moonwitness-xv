import { mkdirSync, writeFileSync } from "node:fs";
import { fail, type Registry } from "../../package/ts-kernel/src/index.js";
export function scaffold(name: string) {
  if (!name || !/^[a-z][a-z0-9-]*$/.test(name)) fail("Invalid addon name");
  const directory = "package/addon-" + name + "/src";
  mkdirSync(directory, { recursive: true });
  writeFileSync(
    directory + "/manifest.ts",
    `import {defineAddon} from '../../ts-kernel/src/index.js'

export default defineAddon({
  name: '${name}', title: '${name}', version: '1.0.0', depends: ['base'],
  models: [], views: [], menus: [],
})
`,
    { flag: "wx" },
  );
}
export function types(reg: Registry) {
  const definitions = [...reg.models.values()].map((m) => {
    const columns = Object.entries(m.fields).map(([key, f]) => {
      const type =
        f.type === "integer"
          ? "number"
          : f.type === "boolean"
            ? "boolean"
            : f.type === "json"
              ? "unknown"
              : "string";
      return "    " + key + ": " + type + (f.required ? "" : " | null");
    });
    return (
      "  " +
      JSON.stringify(m.name) +
      ": {\n    id: number\n" +
      columns.join("\n") +
      "\n  }"
    );
  });
  mkdirSync(".xv", { recursive: true });
  writeFileSync(
    ".xv/models.d.ts",
    "export interface Models {\n" + definitions.join("\n") + "\n}\n",
  );
}
