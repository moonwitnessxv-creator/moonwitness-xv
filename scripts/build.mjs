import { copyFileSync } from "node:fs";
for (const path of ["dist/sample.json", "dist/public/sample.json"])
  copyFileSync("apps/web/sample.json", path);
