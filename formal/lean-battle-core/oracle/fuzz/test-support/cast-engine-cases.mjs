import assert from "node:assert/strict";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { Duel } from "../duel.mjs";
import { Rejected, play } from "../../adapters/ts.mjs";
import { assertAcceptedLedgers, advanceAcceptedLedgers } from "../accepted-ledgers.mjs";
import { assertReactions } from "../reaction-ledger.mjs";
import { assertResourceLedger } from "../resource-ledger.mjs";
import { assertDuration } from "../duration-ledger.mjs";
import { checkState } from "../laws.mjs";

const engine = await import(pathToFileURL(process.env.ORACLE_ENGINE).href);
const mode = process.argv[2] ?? "clean", off = process.argv.includes("--cast-off");
const evidence = { mode, off, executions: [], checks: [] };
const setup = { roster: [
  { id: "cleric", sheet: "cleric3", team: "party", init: 18, with: { spells: ["bless"], slots: [2, 0] } },
  { id: "A", sheet: "fighter1", team: "party", init: 16 },
  { id: "B", sheet: "fighter1", team: "party", init: 15 },
] };
const cast = (battle) => battle.acceptedFold.value.cast;
const probes = () => engine.castCleanupProbe?.reached ?? 0;
const pointers = (battle) => ({ session: battle.session, pending: battle.pending, fold: battle.acceptedFold });
const unchanged = (battle, prior) => {
  assert.equal(battle.session, prior.session);
  assert.equal(battle.pending, prior.pending);
  assert.equal(battle.acceptedFold, prior.fold);
};
const payloads = (battle, target) => battle.session.state.combatants.get(target).activeEffects
  .filter((effect) => effect.spellCombiningKey === "bless");
const offered = (battle) => {
  const acts = battle.acts().filter((act) => battle.matches(act, "bless"));
  assert.equal(acts.length, 1, "one actual selected level-one Bless offer");
  return acts[0].subject;
};
function record(label, battle, extra = {}) {
  evidence.executions.push({ label, ...extra, actor: battle.actor, cast: cast(battle), reached: probes(),
    concentration: battle.session.state.combatants.get("cleric").concentration,
    A: payloads(battle, "A"), B: payloads(battle, "B") });
}
function oldChecks(battle) {
  const value = battle.acceptedFold.value;
  checkState(battle.session.state);
  assertReactions(value.reaction);
  if (value.resource.ledger) assertResourceLedger(value.resource.ledger);
  assertDuration(value.duration);
}
async function open() {
  const duel = new Duel(null, setup, {});
  assert.equal((await duel.open()).status, "ok");
  assert.equal(cast(duel.battle).uncovered, null);
  if (off) duel.battle.acceptedFold = { value: duel.battle.acceptedFold.value,
    advance: (value, transition) => Object.freeze({ ...advanceAcceptedLedgers(value, transition), cast: value.cast }) };
  record("opened", duel.battle, { actualOffer: offered(duel.battle) });
  return duel;
}
async function commit(duel, input) {
  const result = await duel.commit(duel.battle.actor, [input], [input]);
  if (result.status === "crash") throw result.error;
  assert.equal(result.status, "ok", JSON.stringify(result));
  assert.equal(result.accepted, true);
  assert.equal(duel.battle.pending, null);
  record(input, duel.battle);
}
async function throughFirst(duel) {
  const subject = offered(duel.battle);
  await commit(duel, "bless A");
  const first = payloads(duel.battle, "A");
  assert.equal(first.length, 1);
  assert.ok(first[0].effectRef);
  assert.equal(first[0].sourceProcedureRef, subject.procedureRef);
  assert.equal(probes(), 0, "cleanup omission must not be reached on first cast");
  for (let i = 0; i < 3; i++) await commit(duel, "end");
  assert.deepEqual(offered(duel.battle), subject);
  return { subject, effectRef: first[0].effectRef };
}

async function pendingControls() {
  const duel = await open(), parent = duel.battle, prefix = pointers(parent), trial = parent.fork();
  const subject = offered(trial), operation = { kind: "ordinarySubject", subject, fills: [] };
  const provenance = trial.castSubmission(operation), answer = trial.tableFact;
  trial.tableFact = () => null;
  try { trial.transact({ word: "bless", targets: ["A"] }, operation); }
  finally { delete trial.tableFact; }
  assert.equal(trial.tableFact, answer);
  assert.ok(trial.pending?.transaction);
  assert.equal(cast(trial).ledger.acceptedCasts, 0);
  assert.equal(cast(trial).ledger.nextOrdinal, 2);
  assert.equal(cast(trial).uncovered, null);
  unchanged(parent, prefix);
  const pendingPrefix = pointers(trial), pendingLedger = cast(trial);
  evidence.executions.push({ label: "actual-pending-question", provenance, operation,
    frontier: trial.pending.frontier, cast: pendingLedger });
  trial.ask(); trial.ask();
  unchanged(trial, pendingPrefix);
  const valid = trial.tableFact(trial.pending);
  assert.equal(valid.fills[0].kind, "spellTargetList");
  const invalid = structuredClone(valid);
  invalid.fills[0].value.targetIds = ["absent-combatant"];
  assert.throws(() => trial.transact(trial.pending, invalid), Rejected);
  unchanged(trial, pendingPrefix);
  const siblings = ["A", "B"].map((target) => {
    const child = trial.fork();
    child.pending = { ...child.pending, targets: [target] };
    const fill = child.tableFact(child.pending);
    evidence.executions.push({ label: "actual-target-answer", target, operation: fill });
    child.transact(child.pending, fill);
    assertAcceptedLedgers(child.acceptedFold.value);
    assert.equal(child.pending, null);
    assert.equal(cast(child).uncovered, null);
    assert.equal(cast(child).ledger.acceptedCasts, 1);
    assert.deepEqual(cast(child).ledger.live.targets, [target]);
    const acceptedPrefix = pointers(child);
    assert.throws(() => child.transact({ word: "bless", targets: [target] }, fill), Rejected);
    unchanged(child, acceptedPrefix);
    return child;
  });
  unchanged(trial, pendingPrefix);
  assert.equal(cast(trial), pendingLedger);
  assert.notDeepEqual(cast(siblings[0]).ledger.live.targets, cast(siblings[1]).ledger.live.targets);
  unchanged(parent, prefix);
  const result = await duel.step("cleric", "bless A", () => []);
  if (result.status === "crash") throw result.error;
  assert.equal(result.status, "ok", JSON.stringify(result));
  assert.equal(cast(duel.battle).ledger.acceptedCasts, 1, "proposal and adoption count once");
  assert.equal(cast(parent).ledger.acceptedCasts, 0);
  evidence.checks.push("real root and target question provenance", "pending/refusal pointer preservation",
    "A/B sibling independence", "stale continuation refuses without an extra ordinal", "discarded candidates preserve prefix", "try+commit counts once");
}

async function healthy() {
  const duel = await open(), first = await throughFirst(duel);
  await commit(duel, "bless B");
  assert.equal(cast(duel.battle).uncovered, null);
  assert.equal(cast(duel.battle).ledger.acceptedCasts, 2);
  assert.equal(cast(duel.battle).ledger.recasts, 1);
  assert.equal(cast(duel.battle).ledger.firstMismatch, null);
  assert.equal(payloads(duel.battle, "A").length, 0);
  assert.equal(payloads(duel.battle, "B").length, 1);
  assert.notEqual(payloads(duel.battle, "B")[0].effectRef, first.effectRef);
  assert.equal(payloads(duel.battle, "B")[0].sourceProcedureRef, first.subject.procedureRef);
  await pendingControls();
  const lines = ["bless A", "end", "end", "end", "bless B"];
  const line = await open(), block = await open();
  for (const input of lines) await commit(line, input);
  const result = await block.commit("cleric", [lines], lines);
  if (result.status === "crash") throw result.error;
  assert.equal(result.status, "ok", JSON.stringify(result));
  assert.equal(result.accepted, true);
  assert.deepEqual(cast(line.battle), cast(block.battle));
  evidence.checks.push("same selected Bless procedure on A then B retires A", "two adopted casts", "line/block replay");
}

async function fault() {
  const duel = await open(), first = await throughFirst(duel), parent = duel.battle, prefix = pointers(parent);
  const candidate = parent.fork();
  const result = play(candidate, "bless B");
  assert.equal(result.result, "accepted", JSON.stringify(result));
  assert.equal(candidate.pending, null);
  assert.ok(probes() > 0, "second same-procedure cast must reach cleanup omission");
  assert.ok(payloads(candidate, "A").some((effect) => effect.effectRef === first.effectRef));
  assert.equal(payloads(candidate, "B").length, 1);
  assert.equal(candidate.session.state.combatants.get("cleric").concentration.sourceProcedureRef, first.subject.procedureRef);
  oldChecks(candidate);
  record("reached-retained-A-old-laws-pass", candidate, { first });
  evidence.oldChecksPass = true;
  unchanged(parent, prefix);
  if (!off) {
    assert.equal(cast(candidate).ledger.firstMismatch?.code, "prior-occurrence-retained");
    const failed = await duel.commit("cleric", ["bless B"], ["bless B"]);
    assert.equal(failed.status, "crash");
    assert.equal(failed.error.law, "cast-bless-occurrence");
    unchanged(duel.battle, prefix);
    evidence.failedCandidatePreservedParent = true;
    throw failed.error;
  }
  await commit(duel, "bless B");
  assert.ok(payloads(duel.battle, "A").some((effect) => effect.effectRef === first.effectRef));
  evidence.checks.push("identical reached omission passes with only Cast disconnected");
}

try {
  if (mode === "clean") await healthy();
  else if (mode === "fault") await fault();
  else throw new Error(`unknown mode ${mode}`);
  evidence.exit = 0;
} catch (error) {
  evidence.exit = 1;
  evidence.error = { name: error.constructor.name, message: error.message, law: error.law, evidence: error.evidence };
  process.exitCode = 1;
} finally {
  evidence.reached = probes();
  fs.writeFileSync(process.env.CAST_EVIDENCE_PATH, `${JSON.stringify(evidence, null, 2)}\n`);
  console.log(JSON.stringify({ mode, off, exit: evidence.exit, reached: evidence.reached, error: evidence.error }));
}
