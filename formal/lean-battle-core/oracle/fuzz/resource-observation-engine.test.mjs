import assert from "node:assert/strict";
import fs from "node:fs";
import { Battle, opening } from "../adapters/ts.mjs";
import { compareCase } from "../compare.mjs";

const read = (name) => JSON.parse(fs.readFileSync(new URL(`../cases/${name}.json`, import.meta.url), "utf8"));

// This echo checks the observation schema only; it is not an independent rules oracle.
function schemaEcho(row) {
  const copy = structuredClone(row);
  for (const creature of Object.values(copy.state.creatures)) {
    creature.concentrating = creature.effects.includes("concentrating");
    creature.effects = creature.effects.filter((effect) => effect !== "concentrating");
  }
  return { log: [copy] };
}

for (const [name, id, level] of [["ask-searing-smite", "paladin", 7], ["port-innate-sorcery", "sorcerer", 6]]) {
  const fixture = read(name);
  fixture.inputs = [];
  Object.assign(fixture.roster.find((entry) => entry.id === id).with, { content: true, level, uses: {} });
  const battle = new Battle(fixture);
  const resources = battle.session.state.combatants.get(id).origin.resources;
  const points = resources.find((resource) => ["point_pool", "charge_pool"].includes(resource.resource.kind));
  assert.ok(points, `${id} opening reaches a real point pool`);
  const word = battle.resourceName(id, points);
  const row = opening(battle);
  assert.equal(row.state.creatures[id].uses[word], Number(points.pointsRemaining), `${id} reports points, not absent use counts`);
  assert.deepEqual(row, JSON.parse(JSON.stringify(row)), "direct Duel and serialized adapter keep the same observables");
  assert.equal(compareCase(fixture, { log: [row] }, schemaEcho(row)).status, "ok");

  const live = battle.session.state.combatants.get(id);
  const replace = (replacement) => {
    const combatants = new Map(battle.session.state.combatants);
    combatants.set(id, { ...live, origin: { ...live.origin,
      resources: resources.map((resource) => resource === points ? replacement : resource) } });
    battle.session = { ...battle.session, state: { ...battle.session.state, combatants } };
  };
  replace({ ...points, pointsRemaining: 0 });
  assert.equal(opening(battle).state.creatures[id].uses[word], 0, "zero points remain an observable zero");

  const { pointsRemaining, ...missing } = points;
  replace(missing);
  const malformed = opening(battle);
  const rejected = compareCase(fixture, { log: [malformed] }, schemaEcho(row));
  assert.equal(rejected.status, "SKIP");
  assert.equal(rejected.infrastructure, true);
  assert.match(rejected.error, /TS printed a malformed creature/, "missing remaining points are not defaulted or filtered away");

  const counted = resources.find((resource) => typeof resource.usesRemaining === "number");
  assert.ok(counted, `${id} opening also reaches a use-count resource`);
  assert.equal(row.state.creatures[id].uses[battle.resourceName(id, counted)], Number(counted.usesRemaining), "use counts keep their original value");
}
console.log("Real Paladin and Sorcerer point pools, use counts, zero points, direct/serialized parity and missing-point rejection checked.");
