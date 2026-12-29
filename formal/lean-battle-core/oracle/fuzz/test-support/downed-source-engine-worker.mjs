import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { transactions, br } from "./downed-source-engine-facade.mjs";
import { checkFreshHordeBreaker } from "./downed-source-engine-check.mjs";
import { checkRoll, checkTransition, checkQuestionCount, LawViolation } from "../laws.mjs";

const { Battle, play } = await import(pathToFileURL(process.env.DOWNED_SOURCE_ADAPTER).href);
const mode = process.argv[2];
const fault = ["planted", "property-off"].includes(mode);
const fixture = JSON.parse(fs.readFileSync(new URL("./downed-source-engine.json", import.meta.url), "utf8"));
const evidence = { mode, roots: [], refusals: [], findings: [] };
const clone = (value) => structuredClone(value);
const hp = (battle, id) => Number(battle.session.state.combatants.get(id).hp);
const decisionId = "battle:hunters-prey:horde-breaker:decision";
const holeIs = (battle, holeId) => battle.pending?.frontier.holes?.some((hole) => hole.holeId === holeId) ?? false;

function command(battle, input) {
  const first = transactions.length;
  const answer = play(battle, input);
  assert.equal(answer.result, "accepted", answer.raw);
  return transactions.slice(first);
}

function unchangedAfterRefusal(battle, attempt) {
  const { session, pending } = battle;
  const token = pending.transaction;
  const state = clone(session.state);
  assert.throws(attempt, /invalidFill/);
  assert.equal(battle.session, session);
  assert.equal(battle.pending, pending);
  assert.equal(battle.pending.transaction, token);
  assert.deepEqual(session.state, state);
  const last = transactions.at(-1);
  assert.equal(last.result.tag, "invalid");
  assert.equal(last.input.transaction, last.result.transaction);
  evidence.refusals.push({ resolution: last.result.resolution, sameSession: true, samePending: true, sameToken: true });
}

function pendingRebuke(rangerHp = 1) {
  const battle = new Battle({ ...fixture, roster: fixture.roster.map((member) => member.id === "ranger" ? { ...member, hp: rangerHp } : member) });
  battle.onAccepted = checkTransition;
  battle.onRoll = checkRoll;
  battle.onQuestionCount = checkQuestionCount;
  const attack = battle.acts().find((act) => battle.matches(act, "attack"));
  assert.ok(attack, "the admitted Ranger is actually offered its longsword");
  const records = command(battle, "attack caster");
  unchangedAfterRefusal(battle, () => battle.answer({ kind: "targetChoice", holeId: battle.hole.holeId, value: "caster" }));
  records.push(...command(battle, "d20 15"), ...command(battle, "dice 1"));
  assert.equal(battle.pending.frontier.kind, "interruptDecision");
  const choice = battle.pending.frontier.choices.find((offered) => offered.subject?.reactorId === "caster" && offered.subject.command === "castTriggeredReactionSpell");
  assert.ok(choice, "the engine offers the admitted Warlock's real after-damage reaction");
  assert.equal(battle.pending.frontier.decisionHole.trigger, "afterDamage");
  assert.equal(hp(battle, "ranger"), rangerHp);
  assert.equal(hp(battle, "caster"), 6);
  const root = { fixtureOccurrence: evidence.roots.length + 1, actorId: "ranger", primaryTargetId: "caster", secondTargetId: "second", subject: attack.subject, reactionSubject: choice.subject };
  assert.equal(root.reactionSubject.reactorId, "caster");
  assert.notEqual(root.reactionSubject.procedureRef, root.subject.procedureRef);
  evidence.roots.push(root);
  return { battle, records, root };
}

function acceptRebuke(battle, records, saveFace) {
  const choice = battle.pending.frontier.choices.find((offered) => offered.subject?.reactorId === "caster");
  unchangedAfterRefusal(battle, () => battle.decide({ kind: "resolve", responderId: "second", choice: { kind: "castTriggeredReactionSpell", procedureRef: choice.subject.procedureRef, fills: [] } }, battle.pending));
  records.push(...command(battle, "hellish-rebuke"), ...command(battle, `d20 ${saveFace}`), ...command(battle, "dice 2 2"));
  const accepted = records.findLast(({ input }) => input.operation.subject?.reactorId === "caster" && input.operation.fills?.some((fill) => fill.kind === "rolledDice"));
  assert.ok(accepted);
  assert.notEqual(accepted.result.tag, "invalid");
  return (accepted.result.tag === "needsHoles" ? accepted.result.resolution.session : accepted.result.session).state;
}

function takeRebuke(battle, records) {
  acceptRebuke(battle, records, 1);
  const dropped = records.find(({ input, result }) => {
    const session = result.tag === "needsHoles" ? result.resolution.session : result.session;
    return input.operation.subject?.reactorId === "caster" && session?.state.combatants.get("ranger").hp === 0;
  });
  assert.ok(dropped, "accepted real Rebuke must drop the original attacker");
  const after = dropped.result.tag === "needsHoles" ? dropped.result.resolution.session.state : dropped.result.session.state;
  const ranger = after.combatants.get("ranger");
  assert.equal(ranger.standaloneConditions.unconscious, true);
  assert.equal(ranger.zeroHpLifecycle.deathSaves.tag, "dying");
  assert.equal(after.combatants.get("caster").hp, 6, "the already-begun primary damage remains");
  assert.equal(after.combatants.get("caster").reactionAvailable, false);
  assert.deepEqual(after.combatants.get("caster").origin.spellcasting.spellSlots, [{ slotPool: "pactMagic", spellLevel: 1, count: 1, expended: 1 }]);
  assert.equal(after.combatants.get("second").hp, 13);
  return dropped;
}

function finishHordeBreaker(battle, records) {
  const rangerHp = hp(battle, "ranger");
  assert.ok(holeIs(battle, decisionId));
  records.push(...command(battle, "hunters-prey.horde @second:near-horde"));
  assert.ok(holeIs(battle, "battle:hunters-prey:horde-breaker:attack-roll"));
  const target = records.flatMap(({ input }) => input.operation.fills ?? []).find((fill) => fill.holeId === "battle:hunters-prey:horde-breaker:target");
  assert.equal(target.value, "second");
  records.push(...command(battle, "d20 15"), ...command(battle, "dice 1"));
  assert.equal(battle.pending, null);
  assert.equal(hp(battle, "second"), 9);
  assert.equal(hp(battle, "caster"), 6);
  assert.equal(hp(battle, "ranger"), rangerHp);
}

function completeSecond(battle, records) {
  records.push(...command(battle, "decline hellish-rebuke"));
  finishHordeBreaker(battle, records);
  assert.equal(hp(battle, "ranger"), 1);
  assert.equal(battle.session.state.combatants.get("caster").reactionAvailable, true);
  assert.deepEqual(battle.session.state.combatants.get("caster").origin.spellcasting.spellSlots, [{ slotPool: "pactMagic", spellLevel: 1, count: 1, expended: 0 }]);
}

function rebukeMatrix() {
  evidence.rebukeHistories = [];
  for (const initialHp of [1, 5]) for (const saveFace of [1, 20]) {
    const transactionStart = transactions.length;
    const candidate = pendingRebuke(initialHp);
    const reachedBefore = globalThis.__downedSourcePlantReached ?? 0;
    const rebukeState = acceptRebuke(candidate.battle, candidate.records, saveFace);
    const damage = saveFace === 20 ? 2 : 4;
    const remainingHp = Math.max(0, initialHp - damage);
    assert.equal(hp(candidate.battle, "ranger"), remainingHp);
    assert.equal(hp(candidate.battle, "caster"), 6);
    assert.equal(hp(candidate.battle, "second"), 13);
    const caster = rebukeState.combatants.get("caster");
    assert.equal(caster.reactionAvailable, false);
    assert.deepEqual(caster.origin.spellcasting.spellSlots, [{ slotPool: "pactMagic", spellLevel: 1, count: 1, expended: 1 }]);
    checkFreshHordeBreaker(candidate.root, candidate.records);
    if (remainingHp === 0) {
      assert.equal(candidate.battle.session.state.combatants.get("ranger").standaloneConditions.unconscious, true);
      assert.equal(candidate.battle.pending, null);
      assert.equal(candidate.records.some(({ result }) => result.frontier?.holes?.some((hole) => hole.holeId === decisionId || hole.holeId === "battle:hunters-prey:horde-breaker:attack-roll")), false);
    } else {
      finishHordeBreaker(candidate.battle, candidate.records);
    }
    const plantReachedDelta = (globalThis.__downedSourcePlantReached ?? 0) - reachedBefore;
    assert.equal(plantReachedDelta, 0);
    evidence.rebukeHistories.push({ initialHp, saveFace, damage, remainingHp, outcome: remainingHp === 0 ? "downed-no-follow-up" : "surviving-follow-up-completed", secondTargetHp: hp(candidate.battle, "second"), settled: candidate.battle.pending === null, reactionAvailableAfterRebuke: caster.reactionAvailable, reactionAvailableAtSettlement: candidate.battle.session.state.combatants.get("caster").reactionAvailable, transactionStart, transactionEnd: transactions.length, plantReachedDelta, root: candidate.root });
  }
}

function healthy() {
  const source = pendingRebuke();
  const { session, pending } = source.battle;
  const state = clone(session.state);
  const pendingFields = clone({ ...pending, transaction: undefined });
  const declined = source.battle.fork();
  const declinedRecords = [...source.records];
  completeSecond(declined, declinedRecords);
  checkFreshHordeBreaker(source.root, declinedRecords);
  assert.equal(source.battle.session, session, "discarded sibling cannot replace the source session");
  assert.equal(source.battle.pending, pending);
  assert.deepEqual(session.state, state);
  assert.deepEqual({ ...pending, transaction: undefined }, pendingFields);
  const taken = source.battle.fork();
  const takenRecords = [...source.records];
  takeRebuke(taken, takenRecords);
  checkFreshHordeBreaker(source.root, takenRecords);
  assert.equal(taken.pending, null);
  assert.equal(takenRecords.some(({ result }) => result.frontier?.holes?.some((hole) => hole.holeId === decisionId)), false);
  assert.equal(takenRecords.some(({ result }) => result.frontier?.holes?.some((hole) => hole.holeId === "battle:hunters-prey:horde-breaker:attack-roll")), false);
  assert.equal(source.battle.session, session);
  assert.equal(source.battle.pending.transaction, pending.transaction);
  assert.deepEqual(session.state, state);
  assert.deepEqual({ ...pending, transaction: undefined }, pendingFields);
  assert.equal(hp(source.battle, "ranger"), 1);
  checkFreshHordeBreaker(source.root, source.records);
  const replay = pendingRebuke();
  takeRebuke(replay.battle, replay.records);
  checkFreshHordeBreaker(replay.root, replay.records);
  checkFreshHordeBreaker(replay.root, replay.records);
  assert.deepEqual(br.snapshotBattle(replay.battle.session.state), br.snapshotBattle(taken.session.state), "fresh exact-prefix replay reaches the same actual terminal snapshot");
  rebukeMatrix();
  assert.equal(globalThis.__downedSourcePlantReached ?? 0, 0);
  evidence.controls = { declinedSiblingCompletedThenDiscarded: true, takenSiblingNoFollowUp: true, pendingSourceUnchanged: true, freshPrefixReplay: true, repeatedPureCheck: true, survivingRebukeFollowUpsCompleted: true };
}

function planted() {
  const candidate = pendingRebuke();
  const reachedBefore = globalThis.__downedSourcePlantReached ?? 0;
  takeRebuke(candidate.battle, candidate.records);
  evidence.plantReachedDelta = (globalThis.__downedSourcePlantReached ?? 0) - reachedBefore;
  assert.ok(evidence.plantReachedDelta > 0, "the unique single-guard plant must actually reach this downed-source history");
  assert.ok(holeIs(candidate.battle, decisionId), "the plant must produce the forbidden offer, not a setup failure or refused command");
  let finding;
  if (mode !== "property-off") {
    try { checkFreshHordeBreaker(candidate.root, candidate.records); }
    catch (error) {
      assert.ok(error instanceof LawViolation);
      assert.equal(error.law, "downed-follow-up-offer");
      finding = { law: error.law, message: error.message };
    }
  }
  assert.ok(finding, "Expected downed-follow-up-offer finding from the actual reached plant");
  evidence.findings.push(finding);
  command(candidate.battle, "hunters-prey.horde @second:near-horde");
  assert.ok(holeIs(candidate.battle, "battle:hunters-prey:horde-breaker:attack-roll"));
  const answers = candidate.battle.propose(() => 15);
  assert.equal(answers.length, 1);
  const before = transactions.length;
  assert.throws(() => play(candidate.battle, answers[0]), (error) => error instanceof LawViolation && error.law === "downed-attack");
  assert.equal(transactions.length, before, "existing checkRoll rejects the forbidden roll before an engine submission");
  evidence.oldPredicates = { newPropertyDisconnectedForContinuation: true, law: "downed-attack", forbiddenRollActuallyAttempted: answers[0], engineSubmissionPrevented: true };
}

try {
  if (fault) planted(); else healthy();
  console.log(`${mode}: bounded actual-engine downed source checks passed; plant reached ${globalThis.__downedSourcePlantReached ?? 0}`);
} finally {
  evidence.plantReached = globalThis.__downedSourcePlantReached ?? 0;
  const identities = new WeakMap();
  let nextIdentity = 0;
  const identity = (token) => {
    if (!token) return null;
    if (!identities.has(token)) identities.set(token, ++nextIdentity);
    return identities.get(token);
  };
  evidence.transactions = transactions.map(({ input, result }) => ({ inputTokenIdentity: identity(input.transaction), outputTokenIdentity: identity(result.transaction), input, result }));
  fs.writeFileSync(path.join(process.env.DOWNED_SOURCE_EVIDENCE, `${mode}.json`), JSON.stringify(evidence, (_key, value) => value instanceof Map ? { map: [...value] } : value instanceof Set ? { set: [...value] } : value, 2));
}
