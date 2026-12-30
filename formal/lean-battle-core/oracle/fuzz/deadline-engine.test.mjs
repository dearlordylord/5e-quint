import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { crew } from "./supervisor.mjs";
import { Checkpoint, atomic, readCheckpoint } from "./checkpoint.mjs";
import { failedBattle } from "./fuzz.mjs";

const root = fs.mkdtempSync(path.join(os.tmpdir(), "oracle-deadline-test-"));
const fixture = (name) => JSON.parse(fs.readFileSync(new URL(`../cases/${name}.json`, import.meta.url), "utf8"));
const attack = fixture("attack-hit");
attack.inputs = [["attack goblin", "d20 10", "dice 4"], "end"];
const grovel = fixture("port-command-grovel");
grovel.inputs = grovel.inputs.slice(0, 2);
const realEngine = process.env.ORACLE_ENGINE;
assert.ok(realEngine, "run with the actual built ORACLE_ENGINE");
process.env.ORACLE_REAL_ENGINE = realEngine;
process.env.ORACLE_ENGINE = fileURLToPath(new URL("./test-support/hanging-engine.mjs", import.meta.url));
process.env.FUZZ_ENGINE_ONLY = "1";
const workerURL = fileURLToPath(new URL("./fuzz.mjs", import.meta.url));
const timings = [];

async function run(label, jobs, { branch = "control", commandMilliseconds = 1_000, startupMilliseconds = 10_000 } = {}) {
  const directory = path.join(root, label);
  fs.mkdirSync(directory);
  const marker = path.join(directory, "marker.json"), trace = path.join(directory, "trace.jsonl");
  process.env.ORACLE_HANG_CONFIGURATION = JSON.stringify({ branch, marker, trace });
  const results = [];
  const timingStart = timings.length;
  await crew(jobs, { workerURL, parallel: 1, seedMilliseconds: ["open", "selection", "after-refusal", "after-finding"].includes(branch) ? 5_000 : 30_000, startupMilliseconds, commandMilliseconds, checkpointRoot: directory, measurements: timings, done(job, value, failure) { results.push({ job, value, failure, result: value ?? failedBattle(job, failure) }); } });
  atomic(path.join(directory, "results.json"), results);
  atomic(path.join(directory, "timings.json"), timings.slice(timingStart));
  return { results, marker, trace };
}

const control = await run("control", [{ seed: 1, fixture: attack }, { seed: 2, fixture: grovel }], { commandMilliseconds: 10_000 });
for (const { value } of control.results) {
  assert.equal(value?.broken, undefined);
  assert.equal(value.steps, value.wanted);
  assert.deepEqual(value.found, []);
}
assert.equal(fs.existsSync(control.marker), false, "pass-through control must not plant a hang");

for (const branch of ["before-ready", "open", "proposal", "accepted-fill", "automatic", "commit", "selection", "after-refusal", "after-finding", "committed-before-end"]) {
  const first = branch === "automatic" ? grovel : attack;
  const runResult = await run(branch, [{ seed: 11, fixture: first }, { seed: 12, fixture: attack }], { branch, startupMilliseconds: branch === "before-ready" ? 5_000 : 10_000, commandMilliseconds: 1_000 });
  assert.equal(runResult.results.length, 2, `${branch} consumes its seed once and recovers for the next seed`);
  assert.ok(fs.existsSync(runResult.marker), `${branch} must reach its intended engine wrapper, not merely exit nonzero`);
  const marker = JSON.parse(fs.readFileSync(runResult.marker));
  assert.equal(marker.branch, branch);
  const [failed, next] = runResult.results;
  const expected = branch === "before-ready" ? "startup-timeout" : ["open", "selection", "after-refusal", "after-finding"].includes(branch) ? "seed-timeout" : "command-timeout";
  assert.equal(failed.failure?.cause, expected);
  assert.equal(next.value?.steps, attack.inputs.length, `${branch} fresh seed completes real engine work`);
  assert.equal(next.value?.broken, undefined);
  assert.equal(failed.result.found.filter((finding) => finding.sig === "termination: command-timeout").length, expected === "command-timeout" ? 1 : 0);
  if (branch === "before-ready") {
    assert.match(failed.result.failures[0].text, /checkpoint error/);
    assert.equal(failed.result.replayPath, undefined);
    continue;
  }
  const evidence = readCheckpoint(failed.failure.checkpointDir, failed.failure.id, failed.failure.attempt);
  assert.ok(fs.existsSync(failed.result.replayPath));
  const replay = JSON.parse(fs.readFileSync(failed.result.replayPath));
  assert.deepEqual(replay.inputs, [...evidence.current.snapshot.steps.flatMap((step) => step.inputs), ...(evidence.current.state === "active" && !evidence.current.candidateCommitted ? evidence.current.inputs : [])]);
  assert.equal(failed.result.steps, evidence.current.snapshot.steps.length, "only committed commands enter the summary");
  if (["selection", "after-refusal", "after-finding"].includes(branch)) {
    assert.equal(evidence.current.state, "idle");
    assert.equal(evidence.current.pendingOperation, null);
    assert.deepEqual(evidence.current.inputs, []);
    assert.equal(failed.result.steps, branch === "selection" ? 1 : 0);
    assert.equal(failed.result.found.length, branch === "after-finding" ? 1 : 0);
    if (branch === "selection") assert.deepEqual(replay.inputs, ["attack goblin", "d20 10", "dice 4"]);
    if (branch === "after-refusal") { assert.equal(failed.result.refused, 1); assert.deepEqual(replay.inputs, []); }
    if (branch === "after-finding") assert.match(failed.result.found[0].sig, /hp-bounds/);
    continue;
  }
  if (branch === "committed-before-end") {
    assert.equal(evidence.current.candidateCommitted, true);
    assert.equal(failed.result.steps, 1);
    assert.deepEqual(replay.inputs, ["attack goblin", "d20 10", "dice 4"]);
    assert.equal(evidence.current.pendingOperation, null);
    continue;
  }
  if (expected === "command-timeout") {
    assert.ok(evidence.current.pendingOperation, "hang leaves one operation pending");
    assert.equal(evidence.current.acceptedOperations.some((accepted) => accepted.ordinal === evidence.current.pendingOperation.ordinal), false);
    assert.equal(marker.operation.ordinal, evidence.current.pendingOperation.ordinal);
    assert.deepEqual(marker.line, evidence.current.pendingLine);
    if (branch === "accepted-fill") assert.ok(evidence.current.acceptedOperations.some((accepted) => accepted.lineIndex === 1), "returned attack-roll fill survives a later hanging damage fill");
    if (branch === "automatic") assert.ok(evidence.current.acceptedOperations.length > 0, "manual acceptance survives hung automatic continuation");
    if (branch === "commit") { assert.equal(evidence.current.mode, "lines"); assert.equal(evidence.current.completedLines.length, 0, "proposal completions do not leak into the commit retry"); }
    const planted = await run(`${branch}-exact-replay`, [{ seed: 21, replay: evidence }], { branch, commandMilliseconds: 1_000 });
    assert.equal(planted.results[0].failure?.cause, "command-timeout");
    const repeated = JSON.parse(fs.readFileSync(planted.marker));
    assert.equal(repeated.operation.ordinal, marker.operation.ordinal);
    assert.equal(repeated.line.index, marker.line.index);
    const clean = await run(`${branch}-clean-replay`, [{ seed: 22, replay: evidence }], { commandMilliseconds: 10_000 });
    assert.equal(clean.results[0].value?.broken, undefined, "the clean real engine can replay the stored candidate");
    if (branch === "proposal") {
      assert.equal(clean.results[0].value?.status, "crash");
      assert.match(clean.results[0].value?.got.text, /replay exhausted recorded answer batches/, "a prefix hung before its first question has no invented future answers");
      const completed = await run(`${branch}-clean-completion`, [{ seed: 23, fixture: first }], { commandMilliseconds: 10_000 });
      assert.equal(completed.results[0].value?.steps, first.inputs.length, "the clean real engine completes the same command when supplied its remaining valid answers");
      assert.deepEqual(evidence.current.inputs.flat(), [first.inputs[0][0]]);
    } else assert.equal(clean.results[0].value?.status, "ok");
  }
}

// Exercise the published CLI path too: timeout publication must survive summary deduplication and output cleanup.
const mainDirectory = path.join(root, "main");
fs.mkdirSync(mainDirectory);
const mainMarker = path.join(mainDirectory, "marker.json");
process.env.ORACLE_HANG_CONFIGURATION = JSON.stringify({ branch: "proposal", marker: mainMarker });
process.env.FUZZ_JOBS = "1";
process.env.FUZZ_SHRINK = "0";
const main = spawnSync(process.execPath, [workerURL, "1", "2"], { encoding: "utf8", timeout: 90_000, maxBuffer: 10_000_000 });
fs.writeFileSync(path.join(mainDirectory, "stdout.log"), main.stdout ?? "");
fs.writeFileSync(path.join(mainDirectory, "stderr.log"), main.stderr ?? "");
assert.equal(main.error, undefined);
assert.equal(main.signal, null);
assert.equal(main.status, 1, "an actual command-timeout finding fails the normal CLI run");
assert.equal(JSON.parse(fs.readFileSync(mainMarker)).branch, "proposal");
const work = fileURLToPath(new URL("./.work/", import.meta.url));
const last = JSON.parse(fs.readFileSync(path.join(work, "last.json")));
assert.equal(last.mode, "engine-only");
assert.equal(last.total.battles, 2);
assert.equal(last.total.timedOut, 1);
assert.equal(last.total.newBattles, 1);
assert.equal(last.total.reached, 1);
assert.equal(last.all.length, 2);
const timed = last.all.find((battle) => battle.seed === 1), recovered = last.all.find((battle) => battle.seed === 2);
assert.equal(timed.found.filter((finding) => finding.independentLaw && finding.sig === "termination: command-timeout").length, 1);
assert.equal(timed.steps, 0);
assert.equal(recovered.timedOut, undefined);
assert.deepEqual(recovered.found, []);
assert.ok(["won", "last step"].includes(recovered.end));
assert.ok(fs.existsSync(timed.replayPath), "the per-seed receipt survives deletion of the normal cases directory");
const cases = fs.readdirSync(path.join(work, "new")).filter((file) => file.endsWith(".json"));
assert.equal(cases.length, 1);
const saved = JSON.parse(fs.readFileSync(path.join(work, "new", cases[0]))), receipt = JSON.parse(fs.readFileSync(timed.replayPath));
assert.deepEqual(saved.inputs, receipt.inputs);
assert.deepEqual(saved.roster, receipt.roster);
assert.equal(saved.known, undefined);
atomic(path.join(mainDirectory, "last.json"), last);
atomic(path.join(mainDirectory, "case.json"), saved);

// Checkpoint corruption is an explicit infrastructure error, never an invented saved replay.
const corrupt = path.join(root, "corrupt");
const checkpoint = new Checkpoint(corrupt, "expected", 1);
checkpoint.begin({ setup: attack });
for (const mutation of [() => fs.rmSync(path.join(corrupt, "current.json")), () => fs.writeFileSync(path.join(corrupt, "current.json"), "{"), () => atomic(path.join(corrupt, "current.json"), { ...checkpoint.record, id: "stale-same-seed" })]) {
  mutation();
  const failed = failedBattle({ seed: 1 }, { cause: "command-timeout", id: "expected", checkpointDir: corrupt, attempt: 0 });
  assert.match(failed.failures[0].text, /checkpoint error/);
  assert.equal(failed.replayPath, undefined);
  assert.deepEqual(failed.found, []);
}
atomic(path.join(root, "timings.json"), timings);
console.log(`Actual supervisor hanging-engine qualification passed. Evidence ${root}`);
