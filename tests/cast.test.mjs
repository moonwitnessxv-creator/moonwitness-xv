import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { crew } from "../package/ts-assets/cast/crew.mjs";

test("NoFace publishes 37 distinct stories and portrait slots", () => {
  const published = JSON.parse(
    readFileSync("dist/public/cast/registry.json", "utf8"),
  );
  assert.deepEqual(published, crew);
  for (const field of ["name", "id", "story", "hex"])
    assert.equal(new Set(crew.map((c) => c[field])).size, 37);
  assert.equal(
    new Set(crew.map((c) => [c.sheet, c.row, c.column].join("/"))).size,
    37,
  );
  assert.deepEqual(
    ["Spektrum", "Relay", "Inti"].map(
      (g) => crew.filter((c) => c.group === g).length,
    ),
    [25, 10, 2],
  );
});

test("Design Kit and gallery share the full NoFace cast", async () => {
  const { unzipSync } = await import("fflate");
  const kit = unzipSync(readFileSync("dist/public/moonwitness-kit.zip"));
  const gallery = unzipSync(readFileSync("dist/public/noface-37.zip"));
  for (const file of ["registry.json", ...new Set(crew.map(c => c.sheet + ".png"))]) {
    const data = readFileSync("dist/public/cast/" + file);
    assert.ok(data.equals(kit["art/cast/" + file]));
    assert.ok(data.equals(gallery[file]));
  }
});
