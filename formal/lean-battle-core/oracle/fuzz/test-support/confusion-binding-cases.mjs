import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Duel, Lean } from "../duel.mjs";
import { play } from "../../adapters/ts.mjs";
import { compareCase } from "../../compare.mjs";
import { known } from "../known.mjs";

const engine = await import(pathToFileURL(path.resolve(process.env.ORACLE_ENGINE)).href);
const planted = process.argv.includes("--planted");
const base = JSON.parse(fs.readFileSync(new URL("../../cases/port-confusion-monster.json", import.meta.url), "utf8"));
const historicalRefusal = 'at input 2 "end & dice 2": TS [rejected: unexpected-input] Lean [accepted]';
const lean = new Lean(process.env.ORACLE_LEAN, process.env.ORACLE_SHEETS);
const evidence = { planted, scenarios: [], failures: [] };
assert.equal(known.filter((entry) => entry.finding === "F35").length, 0, "F35 is case metadata, not a classifier");
const counter = () => engine.confusionBindingFaultEvents?.length ?? 0;

function requireBehaviorHole(battle, sourceId) {
  const hole = battle.hole;
  assert.equal(hole?.kind, "rolledDice", "Confusion must issue a behavior die before the turn can proceed");
  assert.deepEqual(hole.rolledTurnBehavior?.roll, { kind: "behavior", expr: { dice: 1, dieSize: 10 } });
  assert.equal(hole.rolledTurnBehavior.targetId, "ogre");
  assert.equal(hole.rolledTurnBehavior.sourceCombatantId, sourceId);
  const effect = battle.session.state.combatants.get("ogre").activeEffects.find((effect) => effect.kind === "rolledTurnBehavior");
  assert.ok(effect, "the actual accepted cast must retain its effect");
  assert.equal(hole.rolledTurnBehavior.effectRef, effect.effectRef);
  assert.equal(hole.rolledTurnBehavior.sourceProcedureRef, effect.sourceProcedureRef);
  return hole;
}

function refusedFork(battle, input) {
  const fork = battle.fork(), session = fork.session, pending = fork.pending, ledger = fork.acceptedFold;
  const before = fork.observe(), row = play(fork, input);
  assert.equal(row.result, "rejected");
  assert.equal(fork.session, session);
  assert.equal(fork.pending, pending);
  assert.equal(fork.acceptedFold, ledger);
  assert.deepEqual(fork.observe(), before, "a refused input must preserve the pending question and all resources");
  return { input, row, sessionSame: true, pendingSame: true, ledgerSame: true, stateSame: true };
}

async function nativeRefusedEnd(fixture) {
  const result = await lean.ask({ ...fixture, inputs: [...fixture.inputs, "end", "end"] });
  const [pending, refused] = result.log.slice(-2);
  assert.equal(pending.result, "accepted");
  assert.equal(refused.result, "rejected", "native Lean must refuse premature end at its pending question");
  assert.deepEqual(refused.state, pending.state);
  return result;
}

async function run(monster) {
  const sourceId = monster ? "glabrezu" : "wizard";
  const fixture = structuredClone(base);
  delete fixture.known;
  fixture.inputs = [];
  if (!monster) fixture.roster[0] = { id: sourceId, sheet: "caster-wizard", init: 25, team: "foes", with: { spells: ["confusion"], cantrips: [] } };
  const observation = { name: monster ? "stat-block" : "character", fixture, rows: [], refusals: [], faultBefore: counter() };
  evidence.scenarios.push(observation);
  const duel = new Duel(null, fixture, {});
  assert.equal((await duel.open()).status, "ok");
  observation.before = duel.log[0].state;
  const input = async (text) => {
    const result = await duel.commit(duel.battle.actor, [text], [text].flat());
    assert.equal(result.status, "ok", JSON.stringify(result));
    assert.equal(result.accepted, true, JSON.stringify(result));
    observation.rows.push(duel.log.at(-1));
    return duel.battle.observe();
  };
  const cast = ["confusion ogre", "d20 1"];
  await input(cast);
  fixture.inputs.push(cast);
  observation.afterCast = duel.battle.observe();
  const nativeCast = await lean.ask(fixture);
  observation.castComparison = compareCase(fixture, { log: duel.log }, nativeCast);
  assert.equal(observation.castComparison.status, "ok", JSON.stringify(observation.castComparison));
  assert.ok(observation.afterCast.creatures.ogre.effects.includes("confusion"));
  assert.ok(observation.afterCast.creatures[sourceId].effects.includes("concentrating"));

  if (planted && monster) {
    const trial = duel.battle.fork(), beforeEnd = counter();
    observation.endWithoutRoll = play(trial, "end");
    observation.endFaultDelta = counter() - beforeEnd;
    assert.equal(observation.endWithoutRoll.result, "accepted");
    assert.equal(trial.ask().kind, "command");
    assert.ok(observation.endFaultDelta > 0, "the disputed end must reach the real binding fault");
    assert.throws(() => requireBehaviorHole(trial, sourceId), (error) => {
      observation.redAssertion = error.message;
      return error.message.includes("Confusion must issue a behavior die");
    });
    observation.unexpectedDice = play(trial, "dice 2");
    assert.equal(observation.unexpectedDice.result, "rejected");
    assert.equal(observation.unexpectedDice.reason, "unexpected-input");
    const block = ["end", "dice 2"], blockTrial = duel.battle.fork();
    observation.disputedBlock = play(blockTrial, block);
    fixture.inputs.push(block);
    const native = await lean.ask(fixture);
    observation.native = native;
    observation.comparison = compareCase(fixture, { log: [...duel.log, observation.disputedBlock] }, native);
    assert.equal(observation.comparison.status, "DIFF");
    assert.equal(observation.comparison.text, historicalRefusal, "the actual original block must reproduce the historical runtime refusal");
    assert.equal(native.log.at(-1).result, "accepted");
    observation.after = blockTrial.observe();
  } else {
    const beforeEnd = counter();
    await input("end");
    observation.endFaultDelta = counter() - beforeEnd;
    observation.firstHole = requireBehaviorHole(duel.battle, sourceId);
    const split = await lean.ask({ ...fixture, inputs: [...fixture.inputs, "end"] });
    observation.nativeSplit = split;
    assert.deepEqual(split.log.at(-1).state.ask, { kind: "die", by: "ogre", dice: "1d10" });
    observation.nativePrematureDieEnd = await nativeRefusedEnd(fixture);
    observation.refusals.push(refusedFork(duel.battle, "end"));
    await input("dice 2");
    fixture.inputs.push(["end", "dice 2"]);
    observation.afterTwo = duel.battle.observe();
    assert.equal(duel.battle.session.state.currentTurnResources.rolledTurnBehavior.kind, "noMovementOrAction");
    observation.refusals.push(refusedFork(duel.battle, [`greatclub ${sourceId}`, "d20 20"]));
    fixture.inputs.push([`greatclub ${sourceId}`, "d20 20"]);
    await input("end");
    assert.equal(duel.battle.ask().kind, "save");
    observation.repeatHole = duel.battle.hole;
    observation.nativePrematureSaveEnd = await nativeRefusedEnd(fixture);
    observation.refusals.push(refusedFork(duel.battle, "end"));
    await input("d20 1");
    fixture.inputs.push(["end", "d20 1"]);
    observation.failedRepeat = duel.battle.observe();
    assert.ok(observation.failedRepeat.creatures.ogre.effects.includes("confusion"));
    assert.ok(observation.failedRepeat.creatures[sourceId].effects.includes("concentrating"));
    await input("end");
    fixture.inputs.push("end");
    observation.secondHole = requireBehaviorHole(duel.battle, sourceId);
    await input("dice 10");
    fixture.inputs.push("dice 10");
    assert.equal(duel.battle.session.state.currentTurnResources.rolledTurnBehavior.kind, "creatureChooses");
    observation.afterTen = duel.battle.observe();
    const miss = [`greatclub ${sourceId}`, "d20 1"];
    await input(miss);
    fixture.inputs.push(miss);
    assert.equal(duel.battle.observe().creatures[sourceId].hp, observation.before.creatures[sourceId].hp);
    await input(["end", "d20 20"]);
    fixture.inputs.push(["end", "d20 20"]);
    observation.successfulRepeat = duel.battle.observe();
    assert.ok(!observation.successfulRepeat.creatures.ogre.effects.includes("confusion"));
    assert.ok(!observation.successfulRepeat.creatures[sourceId].effects.includes("concentrating"));
    await input("end");
    fixture.inputs.push("end");
    observation.after = duel.battle.observe();
    assert.equal(observation.after.actor, "ogre");
    assert.equal(observation.after.ask.kind, "command");
    observation.native = await lean.ask(fixture);
    const replay = new Duel(null, fixture, {});
    await replay.open();
    const rows = fixture.inputs.map((text) => play(replay.battle, text));
    observation.groupedReplay = rows;
    assert.deepEqual(replay.battle.observe(), observation.after, "grouping must preserve all resolved effects/resources");
    observation.comparison = compareCase(fixture, { log: [replay.log[0], ...rows] }, observation.native);
    assert.equal(observation.comparison.status, "ok", JSON.stringify(observation.comparison));
    assert.equal(observation.native.log.at(-1).state.ask.kind, "command");
    const initialEffects = observation.native.log[1].state.creatures.ogre.effects;
    assert.ok(initialEffects.length > 0);
    assert.ok(initialEffects.every((effect) => observation.native.log[4].state.creatures.ogre.effects.includes(effect)));
    assert.ok(initialEffects.every((effect) => !observation.native.log[8].state.creatures.ogre.effects.includes(effect)));
  }
  observation.faultAfter = counter();
  observation.faultDelta = observation.faultAfter - observation.faultBefore;
  observation.faultEvents = (engine.confusionBindingFaultEvents ?? []).slice(observation.faultBefore, observation.faultAfter);
  if (planted && monster) assert.ok(observation.faultEvents.every((event) => event.sourceCombatantId === sourceId && event.origin === "statBlock"));
  else assert.equal(observation.faultDelta, 0, "character binding must remain unchanged under the stat-block-only fault");
}

try {
  for (const monster of [true, false]) {
    try { await run(monster); }
    catch (error) { evidence.failures.push({ name: monster ? "stat-block" : "character", message: error.message, stack: error.stack }); }
  }
} finally {
  lean.stop();
  evidence.nativeRequests = lean.asked;
  fs.writeFileSync(process.env.F35_EVIDENCE, JSON.stringify(evidence, (_key, value) => value instanceof Map ? { entries: [...value] } : value, 2) + "\n");
}
assert.deepEqual(evidence.failures, []);
console.log(JSON.stringify({ planted, histories: evidence.scenarios.length, nativeRequests: evidence.nativeRequests }));
