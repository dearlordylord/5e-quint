import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { decodePortableSrdSurface } from "../../packages/surface/src/surface/portable-surface.ts";
const dir = new URL(".", import.meta.url);
const json = (file) => JSON.parse(readFileSync(new URL(file, dir)));
const catalog = json("../../packages/surface/publication/srd-surface.json");
const load = (id) => ({
  rulesExcerpt: catalog.units.find((u) => u.id === id).rulesExcerpt,
  ...JSON.parse(
    execFileSync(
      "dhall-to-json",
      [
        "--omit-empty",
        "--file",
        "../../packages/surface/content/" + id + ".dhall",
      ],
      { cwd: dir },
    ),
  ),
});
const orb = load("chromatic_orb"),
  aura = load("conjure_minor_elementals");
const strike = load("rogue_cunning_strike"),
  sneak = load("rogue_sneak_attack");
function check(label, units, expected) {
  const result = decodePortableSrdSurface({
    kind: catalog.kind,
    units,
    statBlocks: [
      catalog.statBlocks.find((s) => s.id === "stat_block_giant_rat"),
    ],
  });
  console.log(
    label,
    result.tag,
    result.issues?.map((i) => [i.code, i.path]) ?? "",
  );
  assert.equal(result.tag, expected);
  if (expected !== "accepted") assert.equal(result.issues[0].code, "schema");
}
check("fresh Dhall", [orb, aura, strike, sneak], "accepted");
for (const unit of [orb, aura, strike, sneak])
  assert.deepEqual(
    unit.mechanics,
    catalog.units.find((u) => u.id === unit.id).mechanics,
  );
const phase = orb.mechanics.phases[0],
  type = phase.onHit[0].damageType;
assert.equal(phase.continue.next[0].onHit[0].damageType.holeId, type.holeId);
const trip = strike.mechanics.options.find((o) => o.id === "trip");
assert.equal(strike.mechanics.trigger.sourceUnitId, sneak.id);
for (const file of ["dhall.json", "ts.json"]) {
  const p = json(file);
  assert.deepEqual(p.spells.parts[0].options, type.value.options);
  assert.deepEqual(
    p.spells.parts[1].options,
    aura.mechanics.operations[0].effect.damageType.value.options,
  );
  assert.equal(p.strike.before[0].cost, trip.cost.dice);
  assert.equal(p.strike.before[0].from.faces, trip.cost.dieSize);
  assert.deepEqual(p.strike.before[0].after, [
    { ability: trip.save.ability, onFailure: trip.onFail.condition },
  ]);
  const changed = structuredClone(orb);
  changed.mechanics.phases[0].onHit[0].damageType.scope =
    p.spells.parts[0].scope;
  check(file + " explicit scope", [changed], "rejected");
  check(
    file + " new relation",
    [
      {
        ...strike,
        mechanics: { ...strike.mechanics, before: p.strike.before },
      },
      sneak,
    ],
    "rejected",
  );
}
const peer = { ...sneak, id: "synthetic_extra_dice" };
check("peer", [peer], "accepted");
const moved = structuredClone(strike);
moved.mechanics.trigger.sourceUnitId = peer.id;
check("retarget", [moved, peer], "rejected");
