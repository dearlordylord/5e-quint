import assert from "node:assert/strict";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { Duel } from "../duel.mjs";
import { Battle, Rejected, play } from "../../adapters/ts.mjs";
import { advanceAcceptedLedgers, assertAcceptedLedgers } from "../accepted-ledgers.mjs";

const engine = await import(pathToFileURL(process.env.ORACLE_ENGINE).href);
const off = process.argv.includes("--resource-off");
const mode = process.argv[2] ?? "clean";
const evidence = { mode, off, adopted: [], checks: [], operations: [] };
const fixture = { roster: [
  { id: "fighter", sheet: "fighter1", init: 20, hp: 5, team: "party" },
  { id: "opponent", sheet: "skeleton", init: 10, team: "foes" },
] };
const ledger = (battle) => battle.acceptedFold.value.resource.ledger;
const probes = () => Object.fromEntries(["resourceLedgerSpendProbe", "resourceLedgerRefillProbe"]
  .filter((key) => engine[key]).map((key) => [key, engine[key].reached]));

async function open() {
  const duel = new Duel(null, fixture, {});
  assert.equal((await duel.open()).status, "ok");
  assert.equal(duel.battle.acceptedFold.value.resource.uncovered, null);
  assert.equal(ledger(duel.battle).expectedRemaining, 2);
  if (off) {
    // Keep Reaction/Shield and every old law running; disconnect Resource alone.
    duel.battle.acceptedFold = { value: duel.battle.acceptedFold.value,
      advance: (value, transition) => {
        const next = advanceAcceptedLedgers(value, transition);
        return Object.freeze({ reaction: next.reaction, resource: value.resource });
      } };
  }
  const accepted = duel.battle.onAccepted;
  duel.battle.onAccepted = (...args) => {
    assert.equal(args.length, 5);
    evidence.operations.push({ operation: args[2], before: args[3], after: args[4], probes: probes() });
    accepted(...args);
  };
  evidence.binding = ledger(duel.battle);
  evidence.opening = duel.battle.resourceOpening();
  return duel;
}

async function commit(duel, input) {
  const result = await duel.commit(duel.battle.actor, [input], [input]);
  if (result.status === "crash") throw result.error;
  assert.equal(result.status, "ok", JSON.stringify(result));
  assert.equal(result.accepted, true, JSON.stringify(result));
  evidence.adopted.push({ input, resource: duel.battle.acceptedFold.value.resource, probes: probes() });
}

async function turns(duel) { await commit(duel, "end"); await commit(duel, "end"); }

async function healthy() {
  const duel = await open();
  await commit(duel, "second-wind");
  const parent = duel.battle, prefix = parent.acceptedFold, pending = parent.pending, session = parent.session;
  const transaction = pending.transaction;
  assert.equal(ledger(parent).pending.ordinal, 1);
  parent.ask(); parent.ask();
  assert.equal(parent.acceptedFold, prefix);
  for (const fill of [
    { kind: "rolledDice", holeId: "unissued", value: [{ results: [1] }] },
    { kind: "rolledDice", holeId: pending.frontier.holes[0].holeId, value: [{ results: [11] }] },
  ]) {
    assert.throws(() => parent.transact(pending, { kind: "ordinarySubject", subject: pending.frontier.replaySubject, fills: [fill] }), Rejected);
    assert.equal(parent.session, session);
    assert.equal(parent.pending, pending);
    assert.equal(parent.pending.transaction, transaction);
    assert.equal(parent.acceptedFold, prefix);
  }
  const discarded = parent.fork(), sibling = parent.fork();
  assert.equal(play(discarded, "dice 1").result, "accepted");
  assert.equal(play(sibling, "dice 2").result, "accepted");
  assertAcceptedLedgers(discarded.acceptedFold.value);
  assertAcceptedLedgers(sibling.acceptedFold.value);
  assert.equal(ledger(discarded).acceptedUses, 1);
  assert.equal(ledger(sibling).acceptedUses, 1);
  assert.equal(parent.acceptedFold, prefix);
  assert.equal(ledger(parent).acceptedUses, 0);
  await commit(duel, "dice 1");
  assert.equal(ledger(duel.battle).acceptedUses, 1);
  assert.equal(ledger(duel.battle).expectedRemaining, 1);
  await turns(duel);
  assert.equal(ledger(duel.battle).expectedRemaining, 1);
  await commit(duel, "second-wind");
  assert.equal(ledger(duel.battle).pending.ordinal, 2);
  await commit(duel, "dice 1");
  assert.equal(ledger(duel.battle).acceptedUses, 2);
  assert.equal(ledger(duel.battle).nextOrdinal, 3);
  await turns(duel);
  assert.equal(ledger(duel.battle).expectedRemaining, 0);
  assert.equal(duel.battle.acts().filter((act) => act.presentation?.unitId === "fighter_second_wind").length, 0);
  const line = await open(), block = await open();
  for (const input of ["second-wind", "dice 1", "end", "end", "second-wind", "dice 1"]) await commit(line, input);
  const result = await block.commit("fighter", [["second-wind", "dice 1"]], ["second-wind", "dice 1"]);
  assert.equal(result.status, "ok");
  await turns(block);
  assert.equal((await block.commit("fighter", [["second-wind", "dice 1"]], ["second-wind", "dice 1"])).status, "ok");
  assert.deepEqual(line.battle.acceptedFold.value, block.battle.acceptedFold.value);
  const trial = await open();
  assert.equal((await trial.step("fighter", "second-wind", () => ["dice 1"])).status, "ok");
  assert.equal(ledger(trial.battle).acceptedUses, 1, "try+commit adopt one use, not two callbacks");
  await turns(trial);
  assert.equal((await trial.step("fighter", "second-wind", () => ["dice 1"])).status, "ok");
  assert.equal(ledger(trial.battle).acceptedUses, 2);
  evidence.checks.push("two adopted uses", "live-token invalid die/hole restore", "discard/sibling isolation", "line/block whole-fold replay", "try/commit not double debit", "third use absent");
}

async function fault() {
  const duel = await open();
  await commit(duel, "second-wind");
  await commit(duel, "dice 1");
  evidence.beforeReturnProbes = probes();
  if (mode === "own-turn-refill") await turns(duel);
  evidence.afterReturnProbes = probes();
}

try {
  if (mode === "clean") await healthy(); else await fault();
  evidence.exit = 0;
} catch (error) {
  evidence.exit = 1;
  evidence.error = { name: error.constructor.name, message: error.message, law: error.law, evidence: error.evidence };
  process.exitCode = 1;
} finally {
  evidence.probes = probes();
  if (process.env.RESOURCE_EVIDENCE_PATH) fs.writeFileSync(process.env.RESOURCE_EVIDENCE_PATH, `${JSON.stringify(evidence, null, 2)}\n`);
  console.log(JSON.stringify(evidence));
}
