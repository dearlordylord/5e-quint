import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Checkpoint, atomic, readCheckpoint, seedResult } from "./checkpoint.mjs";
import { failedBattle } from "./fuzz.mjs";

const root = fs.mkdtempSync(path.join(os.tmpdir(), "oracle-checkpoint-test-"));
const setup = { roster: [{ id: "fighter", sheet: "fighter1" }] };
const output = () => seedResult(1);
let serial = 0;
function fresh(commandLines = ["command"]) {
  const directory = path.join(root, String(++serial));
  const checkpoint = new Checkpoint(directory, "job", 1);
  checkpoint.begin({ setup });
  checkpoint.attempt = 1;
  checkpoint.begin({ setup, by: "fighter", commandLines, priorResult: output() });
  checkpoint.armed();
  checkpoint.candidate("proposal", [commandLines], [commandLines.length]);
  return checkpoint;
}
const read = (checkpoint) => readCheckpoint(checkpoint.directory, checkpoint.id, checkpoint.attempt);
const failed = (checkpoint, cause = "command-timeout") => failedBattle({ seed: 1 }, { cause, id: checkpoint.id, checkpointDir: checkpoint.directory, attempt: checkpoint.attempt });

// A returned command is committed before end acknowledgement; idle publication removes its candidate.
const completed = fresh(["end"]);
completed.candidate("lines", ["end"]);
completed.line("begin", 0, "end");
completed.operation("begin", { kind: "ordinarySubject", automatic: false });
completed.operation("end", { tag: "settled" });
completed.line("end", 0, "end");
const step = { by: "fighter", lines: ["end"], inputs: ["end"] };
completed.committed([step]);
assert.equal(read(completed).current.candidateCommitted, true);
const beforeEnd = failed(completed);
assert.equal(beforeEnd.steps, 1);
assert.deepEqual(JSON.parse(fs.readFileSync(beforeEnd.replayPath)).inputs, ["end"], "commit-before-end timeout never replays an accepted command twice");
const priorFinding = { independentLaw: true, sig: "existing-law", text: "already found", setup, steps: [{ by: "fighter", lines: ["end"], inputs: ["end"] }] };
const collected = fresh();
collected.output({ ...output(), found: [priorFinding] });
assert.deepEqual(failed(collected, "seed-timeout").found, [priorFinding], "a newly collected finding is durable before replay publication or idle observers");
completed.idle([step], { ...output(), found: [priorFinding] });
completed.phase("command-selection");
const selection = failed(completed, "seed-timeout");
assert.equal(selection.steps, 1);
assert.deepEqual(selection.found, [priorFinding], "a finding collected after command return survives selection failure");
assert.deepEqual(JSON.parse(fs.readFileSync(selection.replayPath)).inputs, ["end"]);
assert.equal(read(completed).current.state, "idle");

const refused = fresh(["refused"]);
refused.line("begin", 0, "refused");
refused.operation("begin", { kind: "ordinarySubject", automatic: false });
refused.operation("end", { tag: "invalid" });
assert.deepEqual(read(refused).current.acceptedOperations, []);
refused.idle([], { ...output(), refused: 1 });
const afterRefusal = failed(refused, "seed-timeout");
assert.equal(afterRefusal.steps, 0);
assert.equal(afterRefusal.refused, 1);
assert.deepEqual(JSON.parse(fs.readFileSync(afterRefusal.replayPath)).inputs, [], "a refused candidate is not promoted into committed history");

// Source indices survive reordered blocks, and line completion does not imply engine acceptance.
const reordered = fresh();
reordered.candidate("block", [["command", "?decline shield", "d20 10", "dice 1"]]);
for (const [index, text] of [[0, "command"], [2, "d20 10"], [1, "decline shield"], [3, "dice 1"]]) {
  reordered.line("begin", index, text);
  if (index !== 3) {
    reordered.operation("begin", { kind: "ordinarySubject", automatic: false });
    reordered.operation("end", { tag: index === 1 ? "invalid" : "needsHoles" });
  }
  if (index !== 1) reordered.line("end", index, text);
}
const ordered = read(reordered).current;
assert.deepEqual(ordered.completedLines.map((line) => line.index), [0, 2, 3]);
assert.deepEqual(ordered.acceptedOperations.map((operation) => operation.lineIndex), [0, 2]);
assert.equal(ordered.acceptedOperations.some((operation) => [1, 3].includes(operation.lineIndex)), false, "rejected fills and buffered dice are not accepted engine operations");

function malformed(label, change) {
  const checkpoint = fresh();
  checkpoint.line("begin", 0, "command");
  checkpoint.operation("begin", { kind: "ordinarySubject", automatic: false });
  checkpoint.operation("end", { tag: "settled" });
  checkpoint.line("end", 0, "command");
  const { base, current } = read(checkpoint);
  change(base, current);
  atomic(path.join(checkpoint.directory, current.baseFile), base);
  atomic(path.join(checkpoint.directory, "current.json"), current);
  const result = failed(checkpoint);
  assert.equal(result.replayPath, undefined, label);
  assert.deepEqual(result.found, [], label);
  assert.match(result.failures[0].text, /checkpoint error/, label);
}
malformed("prior input", (base) => { base.priorSteps = [{ ...step, inputs: 42 }]; });
malformed("command line", (base) => { base.commandLines = [42]; });
malformed("non-monotone batches", (_base, current) => { current.batchEnds = [1, 1]; });
malformed("out-of-range batch", (_base, current) => { current.batchEnds = [2]; });
malformed("pending input index", (_base, current) => { current.pendingLine = { index: 42, text: "command" }; });
malformed("pending text mismatch", (_base, current) => { current.completedLines = []; current.pendingLine = { index: 0, text: "wrong" }; });
malformed("duplicate accepted ordinal", (_base, current) => { current.acceptedOperations.push(current.acceptedOperations[0]); });
malformed("out-of-range accepted ordinal", (_base, current) => { current.acceptedOperations[0].ordinal = 42; });
malformed("invalid pending ordinal", (_base, current) => { current.pendingOperation = { ...current.acceptedOperations[0], ordinal: -1 }; });
malformed("stale identity", (_base, current) => { current.id = "other"; });
malformed("invalid snapshot", (_base, current) => { current.snapshot.steps = [{ ...step, inputs: 42 }]; });

function unarmed() {
  const checkpoint = fresh(["end"]);
  checkpoint.candidate("lines", ["end"]);
  checkpoint.line("begin", 0, "end");
  checkpoint.line("end", 0, "end");
  checkpoint.committed([step]);
  checkpoint.idle([step], { ...output(), found: [priorFinding] });
  checkpoint.attempt = 2;
  checkpoint.begin({ setup, by: "fighter", commandLines: ["command"], priorSteps: [step], priorResult: { ...output(), found: [priorFinding] } });
  return checkpoint;
}
const unpublished = unarmed();
assert.equal(readCheckpoint(unpublished.directory, "job", 2).current.state, "unarmed", "an already armed parent can recover before the worker activates");
assert.equal(readCheckpoint(unpublished.directory, "job", 1, { unarmedAfter: 1 }).current.state, "unarmed");
assert.throws(() => unpublished.candidate("lines", ["command"]), /before armed acknowledgement/);
const unactivated = failedBattle({ seed: 1 }, { cause: "command-timeout", id: "job", checkpointDir: unpublished.directory, attempt: 2, active: { attempt: 2 } });
assert.equal(unactivated.steps, 1);
assert.deepEqual(unactivated.found.at(-1).steps, [step], "an acknowledged but unactivated attempt has no candidate finding context");
assert.deepEqual(JSON.parse(fs.readFileSync(unactivated.replayPath)).inputs, step.inputs);
assert.deepEqual(read(unpublished).current.acceptedOperations, []);
assert.equal(read(unpublished).current.pendingOperation, null);
function invalidUnarmed(label, change, active = null, cause = "seed-timeout") {
  const checkpoint = unarmed(), { base, current } = read(checkpoint);
  change(base, current, checkpoint);
  atomic(path.join(checkpoint.directory, current.baseFile), base);
  atomic(path.join(checkpoint.directory, "current.json"), current);
  const result = failedBattle({ seed: 1 }, { cause, id: "job", checkpointDir: checkpoint.directory, attempt: 1, active });
  assert.equal(result.replayPath, undefined, label);
  assert.deepEqual(result.found, [], label);
  assert.match(result.failures[0].text, /checkpoint error/, label);
}
invalidUnarmed("parent active blocks adjacent recovery", () => {}, { attempt: 1 });
invalidUnarmed("command clock blocks adjacent recovery", () => {}, null, "command-timeout");
invalidUnarmed("armed adjacent record rejected", (_base, current) => { current.state = "active"; current.phase = "armed"; });
invalidUnarmed("future N+2 rejected", (_base, current) => { current.attempt = 3; });
invalidUnarmed("unarmed work rejected", (_base, current) => { current.candidate = 1; });
invalidUnarmed("unarmed nonempty input rejected", (_base, current) => { current.inputs = ["command"]; });
invalidUnarmed("unarmed phase rejected", (_base, current) => { current.phase = "armed"; });
invalidUnarmed("wrong previous identity rejected", (base, _current, checkpoint) => {
  const file = path.join(checkpoint.directory, base.previousBaseFile), previous = JSON.parse(fs.readFileSync(file));
  atomic(file, { ...previous, id: "foreign" });
});
invalidUnarmed("rewritten committed history rejected", (base, current) => {
  base.priorSteps[0] = { by: "fighter", lines: ["dodge"], inputs: ["dodge"] };
  current.snapshot.steps = structuredClone(base.priorSteps);
});
// A worker that catches its own exception keeps its replay, and the report says what was thrown.
const thrown = fresh(["end"]);
const stack = "Error: boom/of the worker\n    at file:///some/engine.mjs:1:1";
const broken = failedBattle({ seed: 1 }, { id: thrown.id, checkpointDir: thrown.directory, attempt: thrown.attempt, active: null }, stack);
assert.equal(broken.end, "worker-error");
assert.deepEqual(broken.failures.map((failure) => failure.kind), ["worker-error"]);
assert.ok(broken.failures[0].text.startsWith(stack));
assert.deepEqual(JSON.parse(fs.readFileSync(broken.replayPath)).inputs, [["end"]]);

// Earlier roster probes have their own evidence and survive the admitted command prefix.
const probes = new Checkpoint(path.join(root, "opening-probes"), "probes", 1);
const rejectedSetup = { roster: [{ id: "other", sheet: "fighter2" }] };
const rejected = { index: 1, outcome: "roster-rejected", setup: rejectedSetup, replayPath: "probe-1-replay.json", diagnosticsPath: "probe-1-diagnostics.json", failure: { kind: "roster", text: "typed admission refusal" } };
const admitted = { index: 2, outcome: "admitted", setup, replayPath: "probe-2-replay.json", diagnosticsPath: "probe-2-diagnostics.json" };
const probeOutput = { ...output(), openingAttempts: [rejected] };
probes.begin({ setup, priorResult: probeOutput });
probeOutput.openingAttempts.push(admitted);
probeOutput.admission = 2;
probes.output(probeOutput);
assert.deepEqual(read(probes).current.snapshot.result, probeOutput);
probes.attempt = 1;
probes.begin({ setup, by: "fighter", commandLines: ["end"], priorResult: probeOutput });
probes.armed();
probes.candidate("lines", ["end"]);
const recoveredProbes = failedBattle({ seed: 1 }, { cause: "command-timeout", id: "probes", checkpointDir: probes.directory, attempt: 1 });
assert.deepEqual(recoveredProbes.openingAttempts, [rejected, admitted]);
assert.equal(recoveredProbes.admission, 2);
assert.equal(recoveredProbes.found.length, 1, "only the admitted command timeout is a history finding");
const rewritten = read(probes).current;
rewritten.snapshot.result.openingAttempts[0].setup = setup;
atomic(path.join(probes.directory, "current.json"), rewritten);
assert.throws(() => read(probes), /snapshot opening prefix/, "an earlier failed roster cannot be reassigned to the admitted history");

const interrupted = new Checkpoint(path.join(root, "interrupted-opening"), "interrupted", 1);
interrupted.begin({ setup: rejectedSetup });
const unfinishedReceipt = path.join(interrupted.directory, "opening-1-diagnostics.json");
atomic(unfinishedReceipt, { retainedRawOpening: true });
const interruptedResult = failedBattle({ seed: 1 }, { cause: "seed-timeout", id: "interrupted", checkpointDir: interrupted.directory, attempt: 0 });
assert.equal(interruptedResult.admission, null);
assert.equal(interruptedResult.openingAttempts.length, 1);
assert.equal(interruptedResult.openingAttempts[0].outcome, "infrastructure-failure");
assert.deepEqual(interruptedResult.openingAttempts[0].setup, rejectedSetup);
assert.deepEqual(JSON.parse(fs.readFileSync(unfinishedReceipt)), { retainedRawOpening: true }, "interrupted publication must not overwrite an already written raw receipt");
interrupted.output({ ...output(), openingAttempts: [rejected] });
const afterProbe = failedBattle({ seed: 1 }, { cause: "seed-timeout", id: "interrupted", checkpointDir: interrupted.directory, attempt: 0 });
assert.deepEqual(afterProbe.openingAttempts, [rejected], "failure after a completed probe does not invent a second opening");

console.log(`Checkpoint controls passed. Committed/refused/selection boundaries, durable finding, reordered/buffered/rejected lines, malformed shapes, exact/adjacent unarmed recovery and invalid parent/phase/history rejection. Evidence ${root}`);
