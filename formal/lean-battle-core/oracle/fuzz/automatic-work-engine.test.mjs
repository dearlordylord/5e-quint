import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

// The adapter imports this facade through its actual ORACLE_ENGINE boundary.
process.env.ORACLE_REAL_ENGINE = process.env.ORACLE_ENGINE;
process.env.ORACLE_ENGINE = fileURLToPath(new URL("./test-support/repeated-grovel-engine.mjs", import.meta.url));
const { repeatGrovel } = await import("./test-support/repeated-grovel-engine.mjs");
const { Battle, play, apply, answerAll } = await import("../adapters/ts.mjs");
const { Duel } = await import("./duel.mjs");
const { checkAutomaticWork, LawViolation } = await import("./laws.mjs");
const fixture = JSON.parse(fs.readFileSync(new URL("../cases/port-command-grovel.json", import.meta.url), "utf8"));

function prepared() {
  repeatGrovel(1);
  const battle = new Battle(fixture);
  battle.onAutomaticWork = checkAutomaticWork;
  assert.equal(play(battle, fixture.inputs[0]).result, "accepted");
  return battle;
}
const base = prepared(), baseWork = base.automaticWork;
assert.equal(base.automaticOrigin, undefined, "scope is restored after normal automatic work");
const clean = base.fork(), control = repeatGrovel(1);
assert.equal(play(clean, "end").result, "accepted");
assert.equal(control.calls, 1, "clean control reaches the real autonomous Grovel transaction");
const overhead = clean.automaticWork - 1;
assert.ok(overhead >= 0);

const edge = base.fork(), atLimit = repeatGrovel(40 - overhead);
assert.equal(play(edge, "end").result, "accepted");
assert.equal(edge.automaticWork, 40, "the allowed cumulative edge completes");
assert.equal(atLimit.calls, 40 - overhead, "repeated transactions actually reached the engine");
assert.equal(edge.automaticOrigin, false);

const exceeded = base.fork(), fault = repeatGrovel(41);
assert.throws(() => play(exceeded, "end"), (error) => {
  assert.ok(error instanceof LawViolation);
  assert.equal(error.unit, "automatic-submissions");
  assert.equal(error.attempted, 41);
  assert.equal(error.maximum, 40);
  return true;
});
assert.equal(fault.calls, 40 - overhead, "excess submission is rejected before calling the engine");
assert.equal(exceeded.automaticOrigin, false, "nested exception restores manual origin");
assert.equal(base.automaticWork, baseWork, "another candidate cannot spend the base allowance");
const retry = base.fork();
assert.equal(retry.automaticWork, 0, "refused or failed candidate has no shared allowance");
repeatGrovel(1);
assert.equal(play(retry, "end").result, "accepted");
assert.equal(retry.automaticWork, clean.automaticWork);
assert.equal(retry.fork().automaticWork, 0, "the next command begins with a fresh allowance");

// Real manual commands are not automatic work: this intentionally exceeds 40
// engine submissions without taking a new fork or resetting its allowance.
repeatGrovel(1);
const attackFixture = JSON.parse(fs.readFileSync(new URL("../cases/attack-hit.json", import.meta.url), "utf8"));
const manual = new Battle(attackFixture).fork();
manual.onAutomaticWork = checkAutomaticWork;
for (let i = 0; i < 81; i++) {
  const ended = play(manual, "end");
  assert.equal(ended.result, "accepted", `manual turn ${i + 1}: ${ended.raw}`);
}
assert.equal(manual.automaticWork, 0, "81 genuine manual turn submissions do not spend the automatic allowance");

// A real zone command queues its target saves. Fork while the first save is pending:
// the copied task must submit against the fork, leaving the source pending.
repeatGrovel(1);
const zoneFixture = JSON.parse(fs.readFileSync(new URL("../cases/port-cloudkill.json", import.meta.url), "utf8"));
const source = new Battle(zoneFixture);
source.onAutomaticWork = checkAutomaticWork;
apply(source, "cloudkill ogre fighter");
assert.ok(source.queue.length > 0, "real zone command retained a queued save");
const sourceSession = source.session, sourcePending = source.pending, sourceWork = source.automaticWork;
// The transaction is an opaque immutable engine token: preserve its identity,
// deeply snapshot the adapter-owned answer fields without erasing its prototype.
const { transaction, ...pendingFields } = source.pending;
const pendingBefore = { ...structuredClone(pendingFields), transaction };
const queued = source.fork();
for (let answers = 0; queued.pending; answers++) {
  assert.ok(answers < 20, "the clean queued-save fixture must complete");
  answerAll(queued, queued.propose(() => 1));
}
assert.equal(queued.pending, null, "the fork completed its queued target save");
assert.equal(queued.queue.length, 0);
assert.ok(queued.automaticWork > 0, "queued engine work spends the executing fork allowance");
assert.equal(source.session, sourceSession, "queued fork work cannot change the source engine session");
assert.equal(source.pending, sourcePending, "queued fork work cannot replace the source pending answer");
assert.deepEqual(source.pending, pendingBefore, "answering the fork cannot mutate the source pending-answer container");
assert.equal(source.automaticWork, sourceWork, "queued fork work cannot spend the source automatic allowance");
assert.ok(source.queue.length > 0, "draining the fork did not drain the source queue");

// The normal Duel installs the new guard; no replaced law callback is needed.
repeatGrovel(1);
const duel = new Duel(null, fixture, {});
await duel.open();
assert.equal((await duel.step("wizard", ["command/grovel ogre"], () => ["d20 1"])).status, "ok");
const planted = repeatGrovel(100);
const result = await duel.step("wizard", ["end"], () => []);
assert.equal(result.status, "crash");
assert.equal(result.diffs[0].independentLaw, true);
assert.match(result.text, /automatic submissions/);
assert.deepEqual(result.diffs[0].lines, ["end"]);
assert.ok(planted.calls > 1, "Duel finding follows real recursive engine calls");
assert.equal(duel.steps.length, 1, "failed command was not committed");
console.log(`Cumulative automatic work: clean Grovel control, 40-submission edge, rejection before 41, fork isolation and real Duel fault wiring passed (overhead ${overhead}).`);
