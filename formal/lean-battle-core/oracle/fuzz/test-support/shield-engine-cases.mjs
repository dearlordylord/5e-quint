import assert from "node:assert/strict";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { Duel } from "../duel.mjs";
import { Battle, Rejected, Unsupported, apply, play } from "../../adapters/ts.mjs";
import { assertReactions } from "../reaction-ledger.mjs";

const engine = await import(pathToFileURL(process.env.ORACLE_ENGINE).href);
const oldShield = process.argv.includes("--old-shield-classifier");
if (oldShield) Battle.prototype.reactionAdmissions = () => [];
const evidence = { mode: process.argv[2], oldShield, operations: [], checks: [] };
const fixture = { roster: [
  { id: "fighter", sheet: "fighter5", init: 20, team: "foes" },
  { id: "wizard", sheet: "wizard5", init: 10, team: "party", with: { subclass: "wizard_evoker" } },
] };
const encode = (value) => JSON.stringify(value, (_key, item) => item instanceof Map ? { map: [...item] } : item instanceof Set ? { set: [...item] } : item);

async function open(setup = fixture) {
  const duel = new Duel(null, setup, {});
  assert.equal((await duel.open()).status, "ok");
  const accepted = duel.battle.onAccepted;
  let resultTag;
  duel.battle.onOperation = (stage, result) => { if (stage === "end") resultTag = result.tag; };
  duel.battle.onAccepted = function (...args) {
    evidence.operations.push({ before: args[0], after: args[1], operation: args[2], offered: this.pending?.frontier, resultTag });
    accepted(...args);
  };
  return duel;
}

async function commit(duel, input) {
  const result = await duel.commit(duel.battle.actor, [input], [input].flat());
  if (result.status === "crash") throw result.error;
  assert.equal(result.status, "ok", encode(result));
  assert.equal(result.accepted, true, encode(result));
  return result;
}

async function interrupt(critical = false) {
  const duel = await open();
  await commit(duel, "attack wizard");
  await commit(duel, critical ? "d20 20" : "d20 9");
  assert.equal(duel.battle.pending.frontier.kind, "interruptDecision");
  assert.equal(duel.battle.acceptedFold.value.reaction.rows.wizard.status, "free");
  return duel;
}

function assertDebit(battle, count = 1) {
  assertReactions(battle.acceptedFold.value.reaction);
  assert.equal(battle.acceptedFold.value.reaction.counts.debits, oldShield ? 0 : count);
  assert.equal(battle.acceptedFold.value.reaction.rows.wizard.status, oldShield ? "uncovered" : "spent");
}

async function clean() {
  for (const critical of [false, true]) {
    const duel = await interrupt(critical), original = duel.battle;
    const prefix = original.acceptedFold, pending = original.pending, session = original.session;
    original.ask(); original.ask();
    assert.equal(original.acceptedFold, prefix);
    const selected = original.reactionChoices().filter(({ choice }) => choice.subject?.procedureRef === original.reactionAdmissions()[0]?.procedureRef);
    assert.equal(selected.length, oldShield ? 0 : 1);
    const selectedChoice = original.reactionChoices().find(({ choice }) => {
      const invocation = engine.br.battleSelectedSpellInvocationForProcedure(original.session, "wizard", choice.subject.procedureRef);
      return invocation.resource.tag === "spellSlot" && Number(invocation.resource.slotLevel) === 1;
    }).choice;
    const value = { kind: "resolve", responderId: "wizard", choice: { kind: selectedChoice.subject.command, procedureRef: selectedChoice.subject.procedureRef, fills: [] } };
    for (const invalid of [
      { holeId: "unissued", value },
      { holeId: pending.frontier.decisionHole.holeId, value: { ...value, choice: { ...value.choice, procedureRef: "unissued" } } },
      { holeId: pending.frontier.decisionHole.holeId, value: { ...value, responderId: "fighter" } },
    ]) {
      assert.throws(() => original.transact(pending, { kind: "interruptDecision", fill: { kind: "interruptDecision", ...invalid } }), Rejected);
      assert.equal(original.session, session);
      assert.equal(original.pending, pending);
      assert.equal(original.pending.transaction, pending.transaction);
      assert.equal(original.acceptedFold, prefix);
    }
    const resolved = original.fork(), declined = original.fork();
    assert.equal(play(resolved, "shield").result, "accepted");
    assertDebit(resolved);
    assert.equal(play(declined, "decline shield").result, "accepted");
    assert.equal(declined.acceptedFold.value.reaction.counts.debits, 0);
    assert.equal(declined.acceptedFold.value.reaction.rows.wizard.status, "free");
    assert.equal(original.session, session);
    assert.equal(original.acceptedFold, prefix);
    assert.equal(prefix.value.reaction.counts.debits, 0);
    await commit(duel, "shield");
    assertDebit(duel.battle);
    assert.equal(duel.battle.session.state.combatants.get("wizard").reactionAvailable, false);
    assert.equal(Number(duel.battle.session.state.combatants.get("wizard").origin.spellcasting.spellSlots[0].expended), 1);
    assert.equal(duel.battle.session.state.combatants.get("wizard").activeEffects.some((effect) => effect.kind === "spellArmorClassBonus"), true);
    if (critical) {
      assert.equal(duel.battle.pending.frontier.kind, "ordinaryHoles");
      assert.equal(duel.battle.pending.frontier.holes[0].kind, "rolledDice");
      duel.battle.ask(); duel.battle.ask();
      assertDebit(duel.battle);
      const afterShield = { fold: duel.battle.acceptedFold, session: duel.battle.session, pending: duel.battle.pending };
      assert.throws(() => duel.battle.transact(afterShield.pending, { kind: "interruptDecision", fill: {
        kind: "interruptDecision", holeId: pending.frontier.decisionHole.holeId, value,
      } }), Rejected);
      assert.equal(duel.battle.acceptedFold, afterShield.fold);
      assert.equal(duel.battle.session, afterShield.session);
      assert.equal(duel.battle.pending, afterShield.pending);
      const lowDamage = duel.battle.fork(), highDamage = duel.battle.fork();
      assert.equal(play(lowDamage, "dice 1 1").result, "accepted");
      assert.equal(play(highDamage, "dice 2 2").result, "accepted");
      assertDebit(lowDamage); assertDebit(highDamage);
      assert.notEqual(lowDamage.session.state.combatants.get("wizard").hp, highDamage.session.state.combatants.get("wizard").hp);
      assert.equal(duel.battle.acceptedFold, afterShield.fold);
      assert.equal(duel.battle.session, afterShield.session);
      await commit(duel, "dice 1 1");
      assertDebit(duel.battle);
      assert.deepEqual(duel.battle.acceptedFold.value, lowDamage.acceptedFold.value);
    } else assert.equal(duel.battle.pending, null);
    await commit(duel, "end");
    assert.equal(duel.battle.session.state.combatants.get("wizard").reactionAvailable, true);
    assert.equal(duel.battle.acceptedFold.value.reaction.rows.wizard.status, "free");
    assert.equal(duel.battle.acceptedFold.value.reaction.counts.debits, oldShield ? 0 : 1);
    await commit(duel, "end");
    evidence.checks.push(critical ? "critical parent pending, no double debit, own-start reset" : "settled Shield, refusal original-token recovery, discarded child, adopted child");
  }
  const rollback = await interrupt(true), battle = rollback.battle;
  const original = { session: battle.session, pending: battle.pending, fold: battle.acceptedFold };
  const tableFact = battle.tableFact;
  battle.tableFact = function (pending) {
    if (pending.frontier.kind === "ordinaryHoles") return { kind: "ordinarySubject", subject: pending.frontier.replaySubject,
      fills: [{ kind: "rolledDice", holeId: "wrong-after-shield", value: [{ results: [1] }] }] };
    return tableFact.call(this, pending);
  };
  const before = evidence.operations.length;
  assert.throws(() => apply(battle, "shield"), Rejected);
  assert.ok(evidence.operations.slice(before).some((item) => item.operation.kind === "interruptDecision" && item.after.combatants.get("wizard").reactionAvailable === false));
  assert.equal(battle.session, original.session);
  assert.equal(battle.pending, original.pending);
  assert.equal(battle.acceptedFold, original.fold);
  battle.tableFact = tableFact;
  apply(battle, "shield");
  assertDebit(battle);
  const line = await open(), block = await open();
  for (const input of ["attack wizard", "d20 9", "shield"]) await commit(line, input);
  await commit(block, ["attack wizard", "d20 9", "shield"]);
  assert.deepEqual(line.battle.acceptedFold.value, block.battle.acceptedFold.value);
  const stale = line.battle, fold = stale.acceptedFold, session = stale.session;
  const attack = stale.acts().find((act) => stale.matches(act, "attack"));
  assert.ok(attack);
  stale.seen.set(JSON.stringify(attack.subject), attack);
  stale.acts = () => [];
  assert.throws(() => apply(stale, "attack-again wizard"), Unsupported);
  assert.equal(stale.session, session);
  assert.equal(stale.acceptedFold, fold);
  evidence.checks.push("accepted debit before late automatic refusal rolls back; same token recovers", "line/block replay equal; accepted stale-act probe restores prefix");
  const upcast = await interrupt(), offered = upcast.battle.pending;
  const higher = upcast.battle.reactionChoices().find(({ choice }) => {
    const invocation = engine.br.battleSelectedSpellInvocationForProcedure(upcast.battle.session, "wizard", choice.subject.procedureRef);
    return invocation.resource.tag === "spellSlot" && Number(invocation.resource.slotLevel) === 2;
  }).choice;
  upcast.battle.decide({ kind: "resolve", responderId: "wizard", choice: {
    kind: higher.subject.command, procedureRef: higher.subject.procedureRef, fills: [],
  } }, offered);
  assert.equal(upcast.battle.acceptedFold.value.reaction.rows.wizard.status, "uncovered");
  assert.equal(upcast.battle.acceptedFold.value.reaction.uncovered["payment:castTriggeredReactionSpell"], 1);
  evidence.checks.push("actual offered higher-slot Shield remains uncovered");
}

async function fault() {
  const duel = await interrupt(), parent = duel.battle, prefix = parent.acceptedFold;
  const result = await duel.commit(parent.actor, ["shield"], ["shield"]);
  evidence.faultHits = engine.reactionFaultHits;
  assert.ok(evidence.faultHits > 0);
  const operation = evidence.operations.at(-1);
  assert.equal(operation.operation.fill.value.choice.kind, "castTriggeredReactionSpell");
  assert.equal(operation.before.combatants.get("wizard").reactionAvailable, true);
  assert.equal(operation.after.combatants.get("wizard").reactionAvailable, true);
  assert.equal(Number(operation.after.combatants.get("wizard").origin.spellcasting.spellSlots[0].expended), 1);
  assert.equal(operation.after.combatants.get("wizard").activeEffects.some((effect) => effect.kind === "spellArmorClassBonus"), true);
  evidence.result = { status: result.status, accepted: result.accepted, error: result.error?.message, reaction: result.error?.reaction };
  if (oldShield) {
    assert.equal(result.status, "ok");
    assert.equal(result.accepted, true);
    const existing = JSON.parse(fs.readFileSync(new URL("../../cases/opportunity-spent.json", import.meta.url), "utf8")), oa = await open(existing);
    for (const input of existing.inputs) await commit(oa, input);
    assert.equal(oa.battle.acceptedFold.value.reaction.counts.debits, 1, "old OA coverage remains active");
    evidence.oldOaDebit = 1;
  } else {
    assert.equal(duel.battle, parent);
    assert.equal(parent.acceptedFold, prefix);
    assert.equal(result.status, "crash");
    assert.equal(result.error.law, "reaction");
    throw result.error;
  }
}

try {
  if (process.argv[2] === "fault") await fault();
  else await clean();
} catch (error) {
  evidence.error = { message: error.message, law: error.law, reaction: error.reaction };
  throw error;
} finally {
  fs.writeFileSync(process.env.SHIELD_EVIDENCE_PATH, `${encode(evidence)}\n`);
  console.log(JSON.stringify({ mode: evidence.mode, checks: evidence.checks, error: evidence.error }));
}
