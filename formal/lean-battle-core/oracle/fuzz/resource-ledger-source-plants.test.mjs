import assert from "node:assert/strict";
import fs from "node:fs";
import { plantSecondWindResourceFault } from "./test-support/resource-ledger-source-plants.mjs";

const reducer = new URL("../../../../packages/battle-runtime/src/battle-reducer/", import.meta.url);
const spending = fs.readFileSync(new URL("unit-features.ts", reducer), "utf8");
const lifecycle = fs.readFileSync(new URL("turn-boundary-lifecycle.ts", reducer), "utf8");
const identities = { actor: "fighter", pool: "fixture-only-pool" };
for (const fault of ["no-payment", "extra-credit", "own-turn-refill"]) {
  const source = fault === "own-turn-refill" ? lifecycle : spending;
  const planted = plantSecondWindResourceFault(source, { ...identities, fault });
  assert.equal(planted.matches, 1);
  assert.equal(planted.source.split(`${planted.probe}.reached++`).length - 1, 1);
  assert.ok(planted.source.includes(JSON.stringify(identities.pool)));
  assert.throws(() => plantSecondWindResourceFault(planted.source, { ...identities, fault }), /not stacked/);
  assert.throws(() => plantSecondWindResourceFault("", { ...identities, fault }), /exactly one/);
  const needle = fault === "own-turn-refill" ? "          ? { ...resource, usedThisTurn: false }"
    : "          ? spendCharacterResourceUse(candidate)";
  const start = source.indexOf(fault === "own-turn-refill" ? "function resetPerTurnCharacterResources("
    : "function finishSelfBonusActionHealingUnitFeature(");
  const branch = source.indexOf(needle, start);
  const duplicate = source.slice(0, branch) + needle + "\n" + source.slice(branch);
  assert.throws(() => plantSecondWindResourceFault(duplicate, { ...identities, fault }), /found 2/);
  if (fault !== "own-turn-refill") {
    const before = source.indexOf("function finishSelfBonusActionHealingUnitFeature(");
    const after = source.indexOf("\nexport function resolveOngoingFeatureUnitFeature(", before);
    assert.equal(planted.source.slice(0, before), source.slice(0, before));
    assert.ok(planted.source.includes(source.slice(after)), "other spender implementations remain untouched");
  }
}
assert.throws(() => plantSecondWindResourceFault(spending, { ...identities, fault: "unknown" }), /Unknown/);
assert.throws(() => plantSecondWindResourceFault(spending, { actor: "fighter", fault: "no-payment" }), /actual scalar/);

const refill = plantSecondWindResourceFault(lifecycle, { ...identities, fault: "own-turn-refill" });
const guard = refill.source.match(/\? \((resource\.resourcePoolRef === [^\n]+)\n\s+\? \(resourceLedgerRefillProbe\.reached/);
assert.ok(guard, "the refill source plant exposes its narrow identity guard");
const matchesOwnerPool = new Function("resource", "combatant", `return ${guard[1]};`);
for (const [actor, pool, expected] of [
  ["fighter", identities.pool, true],
  ["other-fighter", identities.pool, false],
  ["fighter", "other-pool", false],
  ["other-fighter", "other-pool", false],
]) {
  assert.equal(matchesOwnerPool({ resourcePoolRef: pool }, { combatantId: actor }), expected,
    `static refill predicate for ${actor}/${pool}`);
}

console.log("Second Wind isolated source plants: exact scoped source matches and separate variant guards passed. No build or engine branch reach is claimed.");
