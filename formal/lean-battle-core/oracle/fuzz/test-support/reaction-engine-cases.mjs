import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Duel } from "../duel.mjs";
import { Battle, Rejected, Unsupported, apply, play } from "../../adapters/ts.mjs";
import { assertReactions } from "../reaction-ledger.mjs";

const engine = await import(pathToFileURL(path.resolve(process.env.ORACLE_ENGINE)).href);
const read = (name) => JSON.parse(fs.readFileSync(new URL(`../../cases/${name}.json`, import.meta.url), "utf8"));
const oldOnly = process.argv.includes("--old-predicates-only"), disconnected = oldOnly || process.env.REACTION_FOLD_OFF === "1";
const evidence = { mode: process.argv[2], oldOnly, disconnected, operations: [], childRolls: 0 };
const retaliation = { roster: [
  { id: "fighter", sheet: "fighter1", init: 20, team: "foes" },
  { id: "barbarian", sheet: "barbarian1", init: 15, team: "party", with: { content: true, level: 10, maxHp: 95,
    subclass: "barbarian_path_of_the_berserker", features: ["extra-attack", "retaliation"], answers: ["retaliation"], without: ["brutal-strike", "reckless-attack"], uses: {} } },
] };

async function open(fixture) {
  const duel = new Duel(null, fixture, {});
  assert.equal((await duel.open()).status, "ok");
  if (disconnected) delete duel.battle.acceptedFold;
  const accepted = duel.battle.onAccepted, rolled = duel.battle.onRoll;
  duel.battle.onAccepted = (...args) => {
    assert.equal(args.length, 5, "onAccepted positional arguments leave sixth stepStart to Duel");
    accepted(...args);
    const [before, after, operation] = args;
    evidence.operations.push({ kind: operation.kind, choice: operation.fill?.value?.choice?.kind,
      responder: operation.fill?.value?.responderId, command: operation.subject?.command,
      before: Object.fromEntries([...before.combatants].map(([id, c]) => [id, c.reactionAvailable])),
      after: Object.fromEntries([...after.combatants].map(([id, c]) => [id, c.reactionAvailable])) });
  };
  duel.battle.onRoll = (...args) => { rolled(...args); if (args[3] === "barbarian") evidence.childRolls++; };
  return duel;
}

function distanceAnswer(duel, feet) {
  const normal = Battle.prototype.tableFact;
  duel.battle.tableFact = function (p) {
    const subject = p.frontier.replaySubject, hole = p.frontier.holes?.[0];
    if (subject?.command !== "retaliationAttack" || hole?.kind !== "targetChoice") return normal.call(this, p);
    return { kind: "ordinarySubject", subject, fills: [engine.sdk.attackTargetFill(hole, subject.reactorId, subject.targetId,
      hole.attack.selection, [], engine.types.movementFeet(feet))] };
  };
}

async function accepted(duel, input) {
  const lines = [input].flat(), result = await duel.commit(duel.battle.actor, [input], lines);
  assert.equal(result.status, "ok", JSON.stringify(result));
  assert.equal(result.accepted, true, JSON.stringify(result));
  return result;
}

async function clean() {
  for (const name of ["opportunity-spent", "opportunity-hit", "port-reaction-every-turn"]) {
    const fixture = read(name), duel = await open(fixture);
    for (const input of fixture.inputs) await accepted(duel, input);
    assertReactions(duel.battle.acceptedFold.value);
    assert.equal(duel.battle.acceptedFold.value.counts.debits, name === "port-reaction-every-turn" ? 2 : 1);
    evidence[name] = duel.battle.acceptedFold.value;
  }
  const fixture = read("opportunity-spent"), duel = await open(fixture);
  const result = await duel.step("fighter", "leave-reach goblin", () => ["opportunity-attack", "d20 2"]);
  assert.equal(result.status, "ok", JSON.stringify(result));
  assert.equal(duel.battle.acceptedFold.value.counts.debits, 1, "proposal/replay/adoption counts one decision");
  const lineForm = await open(fixture), blockForm = await open(fixture);
  for (const line of fixture.inputs) await accepted(lineForm, line);
  await accepted(blockForm, fixture.inputs.flat());
  assert.deepEqual(lineForm.battle.acceptedFold.value.rows, blockForm.battle.acceptedFold.value.rows);
  assert.equal(lineForm.battle.acceptedFold.value.ordinal, blockForm.battle.acceptedFold.value.ordinal);
  assert.equal(lineForm.battle.acceptedFold.value.counts.debits, blockForm.battle.acceptedFold.value.counts.debits);
  const branch = await open(fixture);
  await accepted(branch, ["leave-reach goblin", "decline"]);
  await accepted(branch, ["leave-reach goblin", "opportunity-attack"]);
  const parent = branch.battle, prefix = parent.acceptedFold, session = parent.session, pending = parent.pending;
  const miss = parent.fork(), hit = parent.fork();
  assert.equal(play(miss, "d20 2").result, "accepted");
  assert.equal(play(hit, "d20 15").result, "accepted");
  assert.equal(play(hit, "dice 3").result, "accepted");
  assert.equal(parent.session, session);
  assert.equal(parent.pending, pending);
  assert.equal(parent.acceptedFold, prefix);
  assert.equal(miss.acceptedFold.value.counts.debits, 1);
  assert.equal(hit.acceptedFold.value.counts.debits, 1);
  assert.equal(prefix.value.counts.declines, 1);
  assert.throws(() => parent.transact(pending, { kind: "ordinarySubject", subject: pending.frontier.replaySubject,
    fills: [{ kind: "attackRoll", holeId: "wrong", value: { naturalD20: 2, total: 6 } }] }), Rejected);
  assert.equal(parent.acceptedFold, prefix);
  assert.equal(parent.session, session);
  assert.equal(parent.pending, pending);
  assert.equal(play(parent, "d20 2").result, "accepted", "same original pending token recovers after refusal");
  await accepted(branch, "end");
  await accepted(branch, "end");
  await accepted(branch, ["leave-reach goblin", "opportunity-attack", "d20 2"]);
  assert.equal(branch.battle.acceptedFold.value.counts.debits, 2, "own start restores one use");
  for (const feet of [5, 10]) {
    const own = await open(retaliation);
    distanceAnswer(own, feet);
    const rollsBefore = evidence.childRolls;
    await accepted(own, ["attack barbarian", "d20 15", "dice 3", "retaliation", ...(feet === 5 ? ["d20 1"] : [])]);
    assert.equal(own.battle.acceptedFold.value.counts.debits, 1);
    assert.equal(own.battle.acceptedFold.value.counts.refunds, feet === 10 ? 1 : 0);
    assert.equal(own.battle.session.state.combatants.get("barbarian").reactionAvailable, feet === 10);
    assert.equal(evidence.childRolls - rollsBefore, feet === 5 ? 1 : 0, "out-of-range child receives no attack roll");
    evidence[`retaliation${feet}`] = own.battle.acceptedFold.value;
  }
  const nested = await open({ roster: [{ ...retaliation.roster[1], init: 20 }, { id: "goblin", sheet: "goblin", init: 15, team: "foes" }] });
  distanceAnswer(nested, 5);
  await accepted(nested, ["leave-reach goblin", "opportunity-attack", "d20 15", "dice 3", "retaliation", "d20 1"]);
  assert.equal(nested.battle.acceptedFold.value.counts.debits, 2, "nested OA and Retaliation spend independent responder rows");
  assert.equal(nested.battle.acceptedFold.value.rows.goblin.status, "spent");
  assert.equal(nested.battle.acceptedFold.value.rows.barbarian.status, "spent");
  evidence.nested = nested.battle.acceptedFold.value;
  const rollback = await open(retaliation);
  await accepted(rollback, ["attack barbarian", "d20 15", "dice 3"]);
  const base = rollback.battle, before = { session: base.session, pending: base.pending, fold: base.acceptedFold };
  const normal = base.tableFact;
  base.tableFact = function (p) {
    if (p.frontier.replaySubject?.command === "retaliationAttack" && p.frontier.holes?.[0]?.kind === "targetChoice")
      return { kind: "ordinarySubject", subject: p.frontier.replaySubject, fills: [{ kind: "targetChoice", holeId: p.frontier.holes[0].holeId, value: "missing", spatialFacts: [] }] };
    return normal.call(this, p);
  };
  assert.throws(() => apply(base, "retaliation"), Rejected);
  assert.equal(base.session, before.session);
  assert.equal(base.pending, before.pending);
  assert.equal(base.acceptedFold, before.fold, "a later automatic refusal rolls back accepted debit in the same transact");
  base.tableFact = normal;
  apply(base, "retaliation");
  assertReactions(base.acceptedFold.value);
  assert.equal(base.acceptedFold.value.counts.debits, 1);
  const stale = await open(fixture), original = stale.battle.session, originalFold = stale.battle.acceptedFold;
  const act = stale.battle.acts().find((a) => stale.battle.matches(a, "attack"));
  stale.battle.seen.set(JSON.stringify(act.subject), act);
  stale.battle.acts = () => [];
  assert.throws(() => apply(stale.battle, "attack goblin"), Unsupported);
  assert.equal(stale.battle.session, original);
  assert.equal(stale.battle.acceptedFold, originalFold, "discarded stale-act probe cannot publish accepted fold");
}

async function fault(name) {
  const refund = name.includes("refund"), duel = await open(refund ? retaliation : read("opportunity-spent"));
  if (refund) distanceAnswer(duel, name === "missing-refund" ? 10 : 5);
  if (name === "second-use") {
    await accepted(duel, ["leave-reach goblin", "opportunity-attack", "d20 2"]);
    // Relaxed availability also reoffers the old movement's checkpoint. Decline
    // that offer so the next accepted resolve follows a genuinely new movement.
    assert.ok(duel.battle.offer);
    await accepted(duel, "decline");
    assert.equal(duel.battle.pending, null);
  }
  const parent = duel.battle, prefix = parent.acceptedFold, operationsStart = evidence.operations.length;
  const lines = refund ? ["attack barbarian", "d20 15", "dice 3", "retaliation"]
    : ["leave-reach goblin", "opportunity-attack"];
  // Check an accepted pending answer before generating any subsequent roll.
  // A missing debit may otherwise keep reoffering its interrupted movement.
  const committed = await duel.commit(duel.battle.actor, [lines], lines);
  const result = committed.error ? duel.crash(duel.battle.actor, lines, committed.error) : { ...committed, diffs: [] };
  evidence.result = { status: result.status, accepted: result.accepted, text: result.text, diffs: result.diffs };
  evidence.faultHits = engine.reactionFaultHits;
  assert.ok(evidence.faultHits > 0, "the designated real engine source branch ran");
  const acceptedResolve = evidence.operations.slice(operationsStart).find((op) => op.kind === "interruptDecision" && op.choice === (refund ? "retaliationAttack" : "opportunityAttack"));
  assert.ok(acceptedResolve, "real offered interrupt resolve was accepted before the verdict");
  if (name === "second-use") {
    assert.equal(acceptedResolve.before.goblin, false);
    assert.equal(acceptedResolve.after.goblin, false);
  }
  if (refund) {
    assert.equal(acceptedResolve.after.barbarian, false, "refund fault retains the intermediate debit");
    const target = evidence.operations.slice(operationsStart).find((op) => op.command === "retaliationAttack");
    assert.ok(target, "later actual child target operation was accepted");
    assert.equal(target.before.barbarian, false);
    assert.equal(target.after.barbarian, name === "spurious-refund");
  }
  if (oldOnly) {
    assert.equal(result.status, "ok", JSON.stringify(evidence.result));
    assert.equal(result.accepted, true);
  } else {
    assert.equal(result.status, "crash", `new fold must reject reached ${name}; got ${JSON.stringify(evidence.result)}`);
    assert.equal(result.diffs[0].independentLaw, true);
    assert.match(result.text, /reaction:/);
    assert.deepEqual(result.diffs[0].lines, lines);
    assert.equal(duel.battle, parent, "failed candidate cannot be adopted");
    assert.equal(parent.acceptedFold, prefix);
  }
}

try {
  if (process.argv[2] === "clean") await clean();
  else await fault(process.argv[2]);
  console.log(JSON.stringify(evidence));
} catch (error) {
  console.error(JSON.stringify(evidence));
  throw error;
}
