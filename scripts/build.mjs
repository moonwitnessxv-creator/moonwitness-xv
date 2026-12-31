import { copyFileSync } from "node:fs";
for (const file of ["index.html", "sample.json"])
  copyFileSync("apps/web/" + file, "dist/" + file);
