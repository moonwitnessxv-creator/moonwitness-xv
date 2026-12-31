import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { unzipSync, strFromU8 } from "fflate";
import { icons } from "../package/ts-assets/icons.ts";
import { themes } from "../package/ts-design/index.ts";

test("Design Kit ships the catalog, icons, artwork, tokens and licenses", () => {
  const folder = "dist/public/";
  assert.match(
    readFileSync(folder + "design/index.html", "utf8"),
    /Design Kit/,
  );
  const bundle = unzipSync(readFileSync(folder + "moonwitness-kit.zip"));
  for (const name of Object.keys(icons))
    assert.match(strFromU8(bundle["icons/" + name + ".svg"]), /^<svg/);
  for (const name of [
    "art/kickflip.png",
    "art/noodles.png",
    "art/mark.svg",
    "tokens.css",
    "Lucide-LICENSE.txt",
    "fonts/Anton-LICENSE.txt",
    "fonts/Manrope Variable-LICENSE.txt",
  ])
    assert.ok(bundle[name]?.length, name);
  assert.deepEqual(JSON.parse(strFromU8(bundle["design.json"])).themes, themes);
});
