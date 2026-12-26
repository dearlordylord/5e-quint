// Real landed-engine route diagnostic only. No cast ledger or accepted hook.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { Battle, play } from "../adapters/ts.mjs";

const battle = new Battle({ roster: [
  { id: "cleric", sheet: "cleric3", team: "caster", init: 18, with: { spells: ["bless"], slots: [2, 0] } },
  { id: "A", sheet: "fighter1", team: "targets", init: 16 },
  { id: "B", sheet: "fighter1", team: "targets", init: 15 },
] });
const json = (value) => JSON.parse(JSON.stringify(value, (_, v) => v instanceof Map ? [...v] : v));
function record(label, extra = {}) {
  console.log(JSON.stringify({ label, ...extra, pending: json(battle.pending ?? null),
    actor: battle.actor, offered: json(battle.acts()),
    combatants: [...battle.session.state.combatants].map(([id, c]) => ({ id,
      concentration: c.concentration, activeEffects: c.activeEffects })) }));
}
function input(line) {
  const result = play(battle, line);
  record(line, { result });
  assert.equal(result.result, "accepted", JSON.stringify(result));
  assert.equal(battle.pending, null, "fixture must finish its automatic questions");
}
console.log(JSON.stringify({ diagnostic: "healthy Bless same-procedure A-to-B and offered ending",
  sha: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  node: process.version, ledgerConnected: false }));
record("initial");
const select = () => {
  const act = battle.acts().find((a) => battle.matches(a, "bless"));
  assert.ok(act, "actual offered Bless is required");
  return json(act.subject);
};
const first = select();
input("bless A");
const firstEffect = battle.session.state.combatants.get("A").activeEffects.find((e) => e.spellCombiningKey === "bless");
assert.ok(firstEffect?.effectRef);
const procedure = battle.session.state.combatants.get("cleric").concentration.sourceProcedureRef;
assert.equal(firstEffect.sourceProcedureRef, procedure);
input("end"); input("end"); input("end");
const second = select();
assert.deepEqual(second, first, "same actual selected procedure/slot subject");
input("bless B");
const secondEffect = battle.session.state.combatants.get("B").activeEffects.find((e) => e.spellCombiningKey === "bless");
assert.ok(secondEffect?.effectRef);
assert.notEqual(firstEffect.effectRef, secondEffect.effectRef);
assert.equal(secondEffect.sourceProcedureRef, procedure);
assert.equal(battle.session.state.combatants.get("cleric").concentration.sourceProcedureRef, procedure);
assert.equal(battle.session.state.combatants.get("A").activeEffects.length, 0);
const ending = battle.acts().find((a) => a.subject.command === "endConcentration");
assert.ok(ending, "End Concentration must actually be offered");
record("selected-ending", { selectedSubject: json(ending.subject) });
battle.submit({ word: "fixture-offered-end-concentration", targets: [] }, ending.subject);
record("after-ending");
assert.equal(battle.pending, null);
assert.equal(battle.session.state.combatants.get("cleric").concentration, null);
assert.ok([...battle.session.state.combatants.values()].every((c) => c.activeEffects.length === 0));
console.log(JSON.stringify({ outcome: "healthy-route-pass", sameSelectedSubject: true,
  ledgerTransportQualified: false }));
