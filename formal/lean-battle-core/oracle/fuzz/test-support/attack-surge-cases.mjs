import assert from "node:assert/strict";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { Duel } from "../duel.mjs";
import { assertReactions } from "../reaction-ledger.mjs";
const engine = await import(pathToFileURL(process.env.ORACLE_ENGINE));
const evidence = { selectedCases: 1, expectationOff: process.argv.includes("--expectation-off"), operations: [] };
const encode = (_key, value) => value instanceof Map ? { map: [...value] } : value instanceof Set ? { set: [...value] } : value;
try {
  const duel = new Duel(null, { roster: [{ id: "fighter", sheet: "fighter5", init: 20 }, { id: "target", sheet: "skeleton", init: 10 }] }, {});
  assert.equal((await duel.open()).status, "ok");
  async function commit(input) {
    const before = duel.battle.session.state, offered = duel.battle.pending ? null : duel.battle.acts();
    const result = await duel.commit("fighter", [input], [input]);
    evidence.operations.push({ input, offered, before, result, after: duel.battle.session.state });
    assert.equal(result.status, "ok", result.error?.stack ?? JSON.stringify(result));
    assert.equal(result.accepted, true);
  }
  for (const input of ["attack target", "d20 2", "attack-again target", "d20 2"]) await commit(input);
  assert.equal(duel.battle.pending, null);
  assert.equal(duel.battle.session.state.currentTurnResources.actionResources.length, 0);
  const offered = duel.battle.acts().filter((act) => act.presentation?.unitId === "fighter_action_surge");
  assert.equal(offered.length, 1);
  const subject = offered[0].subject;
  const before = duel.battle.session.state.combatants.get(subject.actorId).origin.resources;
  await commit("action-surge");
  assert.equal(duel.battle.pending, null, "genuine Surge must settle");
  const after = duel.battle.session.state.combatants.get(subject.actorId).origin.resources;
  const paid = after.filter((item) => before.some((prior) => prior.resourcePoolRef === item.resourcePoolRef && prior.usesRemaining === item.usesRemaining + 1));
  assert.equal(paid.length, 1, "one actual source pool paid");
  assert.equal(paid[0].usedThisTurn, true);
  evidence.identity = { actor: subject.actorId, procedure: subject.procedureRef, pool: paid[0].resourcePoolRef };
  const grants = duel.battle.session.state.currentTurnResources.actionResources;
  evidence.grants = grants;
  evidence.reached = engine.attackSurgeProbe?.reached ?? 0;
  assertReactions(duel.battle.acceptedFold.value);
  if (process.env.EXPECT_PLANT === "1") assert.equal(evidence.reached, 1, "exact Surge install reached once");
  for (const grant of grants) {
    assert.equal(grant.kind, "action"); assert.equal(grant.source, "unit");
    assert.equal(grant.sourceOwnerId, subject.actorId); assert.equal(grant.sourceProcedureRef, subject.procedureRef);
    assert.deepEqual(grant.restriction, { kind: "exclude", actions: ["magic"] });
  }
  if (!evidence.expectationOff) assert.equal(grants.length, 1, "Action Surge grants exactly one owner-bound non-Magic action");
  evidence.status = "pass";
} catch (error) { evidence.status = "fail"; evidence.error = error.stack; console.error(error); process.exitCode = 1; }
finally { fs.writeFileSync(process.env.SURGE_CASE_RECEIPT, JSON.stringify(evidence, encode, 2) + "\n"); console.log(JSON.stringify({ selectedCases: 1, status: evidence.status, reached: evidence.reached, identity: evidence.identity, grants: evidence.grants })); }
