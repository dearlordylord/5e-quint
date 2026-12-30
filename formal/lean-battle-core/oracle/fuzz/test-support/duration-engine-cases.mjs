import assert from "node:assert/strict";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { Duel } from "../duel.mjs";
import { Rejected, play } from "../../adapters/ts.mjs";
import { advanceAcceptedLedgers, assertAcceptedLedgers } from "../accepted-ledgers.mjs";

const engine = await import(pathToFileURL(process.env.ORACLE_ENGINE).href);
const off = process.argv.includes("--duration-off");
const mode = process.argv[2] ?? "clean";
const evidence = { mode, off, adopted: [], checks: [], operations: [] };
const fixture = { roster: [
  { id: "fighter", sheet: "fighter1", init: 20, team: "party" },
  { id: "skeleton", sheet: "skeleton", init: 10, team: "foes" },
] };
const ledger = (battle) => battle.acceptedFold.value.duration;
const probes = () => engine.durationResetProbe?.reached ?? 0;

async function open() {
  const duel = new Duel(null, fixture, {});
  assert.equal((await duel.open()).status, "ok");
  assert.equal(ledger(duel.battle).rows.find((row) => row.actorId === "fighter").uncovered, null);
  if (off) duel.battle.acceptedFold = { value: duel.battle.acceptedFold.value,
    advance: (value, transition) => Object.freeze({ ...advanceAcceptedLedgers(value, transition), duration: value.duration }) };
  const accepted = duel.battle.onAccepted;
  duel.battle.onAccepted = (...args) => {
    evidence.operations.push({ operation: args[2], before: args[3], after: args[4], reached: probes() });
    accepted(...args);
  };
  evidence.offers = duel.battle.acts().filter((act) => act.subject.tag === "action" && act.subject.action === "dodge");
  assert.equal(evidence.offers.length, 1);
  return duel;
}

async function commit(duel, input) {
  const result = await duel.commit(duel.battle.actor, [input], [input]);
  if (result.status === "crash") throw result.error;
  assert.equal(result.status, "ok", JSON.stringify(result));
  assert.equal(result.accepted, true);
  evidence.adopted.push({ input, duration: ledger(duel.battle), reached: probes() });
}

function pointers(battle) {
  return { session: battle.session, pending: battle.pending, fold: battle.acceptedFold };
}
function unchanged(battle, prior) {
  assert.equal(battle.session, prior.session);
  assert.equal(battle.pending, prior.pending);
  assert.equal(battle.acceptedFold, prior.fold);
}

async function healthy() {
  const duel = await open(), parent = duel.battle, prior = pointers(parent);
  const offer = parent.acts().find((act) => act.subject.tag === "action" && act.subject.action === "dodge");
  assert.throws(() => parent.transact({ word: "dodge" }, { kind: "ordinarySubject", subject: offer.subject,
    fills: [{ kind: "rolledDice", holeId: "unissued", value: [{ results: [1] }] }] }), Rejected);
  unchanged(parent, prior);
  assert.equal((await duel.step("fighter", "dodge", () => [])).status, "ok");
  assert.equal(ledger(duel.battle).grants, 1, "trial and commit adopt one occurrence");
  assert.equal(ledger(parent).grants, 0);
  const granted = duel.battle, grantedPrefix = pointers(granted);
  const discarded = granted.fork();
  assert.equal(play(discarded, "end").result, "accepted");
  assertAcceptedLedgers(discarded.acceptedFold.value);
  unchanged(granted, grantedPrefix);
  assert.equal(ledger(granted).expiries, 0);
  await commit(duel, "end");
  assert.equal(ledger(duel.battle).grants, 1);
  assert.equal(ledger(duel.battle).expiries, 0);
  await commit(duel, "attack fighter");
  const waiting = duel.battle, waitingPrefix = pointers(waiting), transaction = waiting.pending.transaction;
  waiting.ask(); waiting.ask();
  unchanged(waiting, waitingPrefix);
  assert.throws(() => waiting.transact(waiting.pending, { kind: "ordinarySubject",
    subject: waiting.pending.frontier.replaySubject,
    fills: [{ kind: "rolledDice", holeId: "unissued", value: [{ results: [1] }] }] }), Rejected);
  unchanged(waiting, waitingPrefix);
  assert.equal(waiting.pending.transaction, transaction);
  const left = waiting.fork(), right = waiting.fork();
  for (const sibling of [left, right]) {
    assert.equal(play(sibling, "d20 1 1").result, "accepted");
    assertAcceptedLedgers(sibling.acceptedFold.value);
    assert.equal(ledger(sibling).grants, 1);
    assert.equal(ledger(sibling).expiries, 0);
  }
  unchanged(waiting, waitingPrefix);
  await commit(duel, "d20 1 1");
  await commit(duel, "end");
  assert.equal(ledger(duel.battle).expiries, 1);
  assert.equal(ledger(duel.battle).rows.find((row) => row.actorId === "fighter").dodge, null);
  await commit(duel, "dodge");
  assert.equal(ledger(duel.battle).grants, 2);
  const line = await open(), block = await open();
  for (const input of ["dodge", "end", "end", "dodge"]) await commit(line, input);
  assert.equal((await block.commit("fighter", [["dodge", "end", "end", "dodge"]], ["dodge", "end", "end", "dodge"])).status, "ok");
  assert.deepEqual(ledger(line.battle), ledger(block.battle));
  evidence.checks.push("fresh extra-fill refusal restores pointers", "try+commit one adopted grant",
    "discarded end preserves prefix", "pending views do not tick", "real-token refusal/sibling isolation",
    "opponent turn retains Dodge", "independent next-own-start expires", "renewal gets new ordinal", "line/block replay");
}

async function fault() {
  const duel = await open();
  await commit(duel, "dodge");
  await commit(duel, "end");
  const parent = duel.battle, prior = pointers(parent);
  evidence.beforeDueStartReached = probes();
  try { await commit(duel, "end"); }
  catch (error) {
    unchanged(duel.battle, prior);
    evidence.failedCandidatePreservedParent = true;
    throw error;
  }
  evidence.afterDueStartReached = probes();
}

async function patientDefense() {
  const setup = { roster: [
    { id: "monk", sheet: "fighter1", init: 20, team: "party",
      with: { class: "monk", level: 2, weapon: "quarterstaff", armor: undefined, mastery: false, features: [], uses: {} } },
    { id: "skeleton", sheet: "skeleton", init: 10, team: "foes" },
  ] };
  const duel = new Duel(null, setup, {});
  assert.equal((await duel.open()).status, "ok");
  const offer = duel.battle.acts().find((act) => act.subject.tag === "monkFocusOption"
    && act.subject.option === "patientDefense" && act.subject.mode === "focusDisengageDodge");
  assert.ok(offer, "must reach actual offered Patient Defense, not synthesize its subject");
  evidence.patientDefense = { offer, before: ledger(duel.battle) };
  const result = await duel.step("monk", "monks-focus/patient-defense-focus", () => []);
  if (result.status === "crash") throw result.error;
  assert.equal(result.status, "ok", JSON.stringify(result));
  assert.equal(duel.battle.session.state.combatants.get("monk").dodging, true);
  assert.equal(ledger(duel.battle).rows.find((row) => row.actorId === "monk").uncovered, "unsupported-admission");
  assert.equal(ledger(duel.battle).rows.find((row) => row.actorId === "skeleton").uncovered, null);
  assert.equal(ledger(duel.battle).grants, 0);
  assertAcceptedLedgers(duel.battle.acceptedFold.value);
  evidence.patientDefense.after = ledger(duel.battle);
  evidence.checks.push("real offered Patient Defense accepted, actor excluded without a false Duration finding");
}

try {
  if (mode === "clean") await healthy();
  else if (mode === "delta") { await healthy(); await patientDefense(); }
  else await fault();
  evidence.exit = 0;
} catch (error) {
  evidence.exit = 1;
  evidence.error = { name: error.constructor.name, message: error.message, law: error.law, evidence: error.evidence };
  process.exitCode = 1;
} finally {
  evidence.reached = probes();
  fs.writeFileSync(process.env.DURATION_EVIDENCE_PATH, `${JSON.stringify(evidence, null, 2)}\n`);
  console.log(JSON.stringify(evidence));
}
