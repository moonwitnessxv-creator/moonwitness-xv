import { copyFileSync } from "node:fs";
for (const path of ["dist/sample.json", "dist/public/sample.json"])
  copyFileSync("apps/web/sample.json", path);
import { readFileSync, writeFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { zipSync, strToU8 } from "fflate";
import { icons } from "../package/ts-assets/icons.ts";
import { themes, swatches } from "../package/ts-design/index.ts";
const files = {};
for (const [name, component] of Object.entries(icons)) {
  files["icons/" + name + ".svg"] = strToU8(
    renderToStaticMarkup(
      createElement(component, { size: 48, color: "#17141a" }),
    ),
  );
}
for (const name of [
  "mark.svg",
  "bolt.svg",
  "orbit.svg",
  "burst.svg",
  "Selene.svg",
  "Aurora.svg",
  "Ember.svg",
  "kickflip.png",
  "noodles.png",
])
  files["art/" + name] = readFileSync("package/ts-assets/" + name);
files["Lucide-LICENSE.txt"] = readFileSync(
  "package/ts-assets/node_modules/lucide-react/LICENSE",
);
files["tokens.css"] = strToU8(
  readFileSync("package/ts-design/style.css", "utf8").replace(
    /^@import.*$/gm,
    "",
  ),
);
files["design.json"] = strToU8(JSON.stringify({ themes, swatches }, null, 2));
for (const [name, dir, font, weight] of [
  ["Anton", "@fontsource/anton", "anton-latin-400-normal.woff2", "400"],
  [
    "Manrope Variable",
    "@fontsource-variable/manrope",
    "manrope-latin-wght-normal.woff2",
    "200 800",
  ],
]) {
  const base = "package/ts-design/node_modules/" + dir;
  files["fonts/" + font] = readFileSync(base + "/files/" + font);
  files["fonts/" + name + "-LICENSE.txt"] = readFileSync(base + "/LICENSE");
  files["tokens.css"] = strToU8(
    `@font-face{font-family:"${name}";font-weight:${weight};src:url(./fonts/${font}) format("woff2");font-display:swap}
` + new TextDecoder().decode(files["tokens.css"]),
  );
}

import { mkdirSync } from "node:fs";
import { crew, intro } from "../package/ts-assets/cast/crew.mjs";
const gallery = Object.fromEntries(
  Object.entries(files).filter(([k]) => k.startsWith("fonts/")),
);
for (const sheet of new Set(crew.map((c) => c.sheet))) {
  gallery[sheet + ".png"] = readFileSync(
    "package/ts-assets/cast/" + sheet + ".png",
  );
}
gallery["registry.json"] = strToU8(JSON.stringify(crew, null, 2));
for (const name of ["cast.css", "filter.js"])
  gallery[name] = readFileSync("apps/web/cast/" + name);
const cards = crew
  .map(
    (
      c,
    ) => `<article id="no${c.id}" data-group="${c.group}" style="--tone:${c.hex}">
<div class="art" role="img" aria-label="${c.name}" style="background-image:url(./${c.sheet}.png);background-size:${c.sheet === 5 ? 100 : 300}%;background-position:${c.column * 50}% ${c.row * 50}%"></div>
<div class="copy"><b>#${String(c.id).padStart(2, "0")}　/　${c.group}　✦　${c.color}</b>
<h2>${c.name}${c.alias ? " · " + c.alias : ""}</h2><p>${c.story}</p></div></article>`,
  )
  .join("");
gallery["index.html"] = strToU8(
  readFileSync("apps/web/cast/index.html", "utf8")
    .replace("<!--intro-->", intro)
    .replace("<!--cards-->", cards),
);
mkdirSync("dist/public/cast/fonts", { recursive: true });
for (const [file, data] of Object.entries(gallery))
  writeFileSync("dist/public/cast/" + file, data);
writeFileSync("dist/public/noface-37.zip", zipSync(gallery, { level: 0 }));
for (const [file, data] of Object.entries(gallery)) {
  if (file.endsWith(".png") || file === "registry.json")
    files["art/cast/" + file] = data;
}
writeFileSync("dist/public/moonwitness-kit.zip", zipSync(files, { level: 3 }));
