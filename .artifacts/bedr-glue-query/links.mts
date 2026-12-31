// pnpm exec node .artifacts/bedr-glue-query/links.mts
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { decodePortableSrdSurface } from "../../packages/surface/src/surface/portable-surface.ts";
const catalog = JSON.parse(
  readFileSync(
    new URL(
      "../../packages/surface/publication/srd-surface.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
const read = (name: string) =>
  [...catalog.units, ...catalog.statBlocks].find((u) => u.id === name);
const shield = read("shield"),
  missile = read("magic_missile");
const strike = read("rogue_cunning_strike"),
  sneak = read("rogue_sneak_attack");
function check(label: string, units: unknown[], expected: string) {
  const result = decodePortableSrdSurface({
    kind: "srd-5.2.1-surface-catalog",
    units,
    statBlocks: [read("stat_block_giant_rat")],
  });
  const actual =
    result.tag === "accepted"
      ? "accepted"
      : result.issues.map((i) => i.code + " " + i.path).join(", ");
  console.log(label, actual);
  assert.ok(actual.startsWith(expected));
}
check("Shield alone", [shield], "dangling-authored-dependency");
check("Shield pair", [shield, missile], "accepted");
check("Strike alone", [strike], "dangling-authored-dependency");
check("Strike pair", [strike, sneak], "accepted");
const alt = "synthetic_peer";
const retargeted = structuredClone(shield);
retargeted.mechanics.castingTime.trigger.triggers[1].spellId = alt;
check("Missing trigger only", [retargeted, missile], "accepted");
retargeted.mechanics.phases[0].effects[1].spellId = alt;
check("Retargeted pair", [retargeted, { ...missile, id: alt }], "accepted");
const changed = structuredClone(strike);
changed.mechanics.trigger.sourceUnitId = alt;
check("Retargeted Strike", [changed, { ...sneak, id: alt }], "schema");
assert.deepEqual(read("druidcraft").mechanics, read("elementalism").mechanics);
