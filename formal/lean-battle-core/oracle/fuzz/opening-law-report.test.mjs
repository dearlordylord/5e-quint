import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const source = path.dirname(fileURLToPath(import.meta.url));
const root = fs.mkdtempSync(path.join(os.tmpdir(), "oracle-opening-law-report-"));
const oracle = path.join(root, "oracle"), fuzz = path.join(oracle, "fuzz");
fs.mkdirSync(path.join(fuzz, ".work"), { recursive: true });
fs.mkdirSync(path.join(oracle, "adapters"));
for (const file of ["fuzz.mjs", "supervisor.mjs", "checkpoint.mjs", "laws.mjs", "reaction-ledger.mjs", "accepted-ledgers.mjs", "ready-ledger.mjs", "cast-accepted.mjs", "cast-ledger.mjs", "resource-ledger.mjs", "duration-ledger.mjs", "known.mjs", "known.json"]) fs.copyFileSync(path.join(source, file), path.join(fuzz, file));
fs.copyFileSync(path.join(source, "duel.mjs"), path.join(fuzz, "duel-core.mjs"));
fs.copyFileSync(path.join(source, "..", "vocabulary.json"), path.join(oracle, "vocabulary.json"));
fs.writeFileSync(path.join(oracle, "compare.mjs"), "export function compareCase() { throw Error('TEST protocol must not compare Lean'); }\n");
fs.copyFileSync(path.join(source, "test-support", "opening-law-adapter.mjs"), path.join(oracle, "adapters", "ts.mjs"));
fs.writeFileSync(path.join(fuzz, "duel.mjs"), `
import { Duel as ActualDuel } from "./duel-core.mjs";
export { Lean } from "./duel-core.mjs";
export class Duel extends ActualDuel {
  async step(by, lines) {
    this.steps.push({ by, lines, inputs: lines });
    return { status: "ok", diffs: [], finished: true };
  }
}
`);
fs.writeFileSync(path.join(fuzz, "generate.mjs"), `
export class Dice { constructor(seed) { this.seed = seed; } below() { return 0; } }
export const roster = (dice) => ["party", "foes"].map((team, index) => ({
  entry: { id: index ? "target" : "actor", sheet: dice.seed === 1 ? "fault" : "control", ...(dice.seed === 1 && process.env.ORACLE_OPENING_PROTOCOL_FAULT === "law-no-team" ? {} : { team }) }, kit: {}
}));
export class Player { command() { return ["dodge"]; } answers() { return () => []; } }
`);
fs.writeFileSync(path.join(fuzz, "shrink.mjs"), "export async function shrink() { throw Error('independent opening findings must not shrink'); }\n");
fs.writeFileSync(path.join(fuzz, ".work", "pool.json"), JSON.stringify({ levels: {}, unasked: [] }));

function run(fault) {
  const trace = path.join(root, `${fault}.jsonl`);
  const result = spawnSync(process.execPath, [path.join(fuzz, "fuzz.mjs"), "1", "20"], {
    env: { ...process.env, FUZZ_ENGINE_ONLY: "1", FUZZ_JOBS: "1", FUZZ_KEEP: "", FUZZ_SHRINK: "0", ORACLE_OPENING_PROTOCOL_FAULT: fault, ORACLE_OPENING_PROTOCOL_TRACE: trace },
    encoding: "utf8", timeout: 20_000,
  });
  fs.writeFileSync(path.join(root, `${fault}.stdout`), result.stdout ?? "");
  fs.writeFileSync(path.join(root, `${fault}.stderr`), result.stderr ?? "");
  assert.equal(result.error, undefined);
  assert.equal(result.signal, null);
  assert.equal(result.stderr, "");
  return { ...result, summary: JSON.parse(fs.readFileSync(path.join(fuzz, ".work", "last.json"))), trace: fs.readFileSync(trace, "utf8").trim().split("\n").map(JSON.parse) };
}

const law = run("law");
assert.equal(law.status, 1, `a genuine opening LawViolation must fail the actual fuzz child, even when 19/20 other protocol battles reach the last step:\n${law.stdout}`);
const failed = law.summary.all[0];
assert.equal(failed.seed, 1);
assert.equal(failed.end, "opening-law");
assert.equal(failed.roster, undefined, "an opening violation is not an admitted battle");
assert.equal(failed.admission, null);
const openingFinding = failed.openingAttempts[0].finding;
assert.equal(failed.steps, 0);
assert.equal(failed.wanted, 0);
assert.deepEqual(failed.failures, []);
assert.deepEqual(failed.found, []);
assert.equal(failed.openingAttempts.length, 1);
assert.equal(openingFinding.independentLaw, true);
assert.match(openingFinding.sig, /^reaction:/);
assert.match(openingFinding.text, /"responder":"actor","reason":"opening allowance"/);
assert.equal(law.trace.filter((entry) => entry.sheet === "fault").length, 1, "an opening law finding must not retry another roster");
assert.equal(law.summary.total.agreed, 19);
assert.equal(law.summary.total.reached, 19);
assert.equal(law.summary.total.newBattles, 0);
assert.equal(law.summary.total.newOpenings, 1);
assert.equal(law.summary.total.battles, 19);
assert.equal(law.summary.total.requestedSeeds, 20);
assert.deepEqual(law.summary.total.unsupported, {});
assert.match(law.stdout, /1\s+0\/0\s+opening-law\s+-\s+opening NEW 1/);
assert.match(law.stdout, /new 1 \(in 0 battles and 1 opening probes\)/);
assert.ok(failed.replayPath);
const replay = JSON.parse(fs.readFileSync(failed.replayPath));
assert.deepEqual(replay.roster, openingFinding.setup.roster);
assert.deepEqual(replay.inputs, []);
const diagnostics = JSON.parse(fs.readFileSync(failed.replayPath.replace("-replay.json", "-diagnostics.json")));
assert.equal(diagnostics.outcome, "opening-law");
assert.equal(diagnostics.seed, 1);
assert.deepEqual(diagnostics.setup, openingFinding.setup);
assert.deepEqual(diagnostics.finding, openingFinding);
assert.match(diagnostics.error, /opening allowance/);
const saved = JSON.parse(fs.readFileSync(path.join(fuzz, ".work", "new", "seed-1-reaction.json")));
assert.deepEqual(saved.roster, replay.roster);
assert.deepEqual(saved.inputs, []);
const replayed = spawnSync(process.execPath, ["--input-type=module", "-e", `
import assert from "node:assert/strict";
import fs from "node:fs";
import { Duel } from ${JSON.stringify(pathToFileURL(path.join(fuzz, "duel.mjs")).href)};
import { LawViolation } from ${JSON.stringify(pathToFileURL(path.join(fuzz, "laws.mjs")).href)};
const setup = JSON.parse(fs.readFileSync(${JSON.stringify(failed.replayPath)}, "utf8"));
assert.deepEqual(setup.inputs, []);
const duel = new Duel(null, setup, {});
await assert.rejects(() => duel.open(), (error) => error instanceof LawViolation && error.law === "reaction" && /opening allowance/.test(error.message));
assert.deepEqual(duel.steps, []);
console.log("TEST protocol replay reproduced opening Reaction violation with zero accepted answers");
`], { env: { ...process.env, ORACLE_OPENING_PROTOCOL_FAULT: "law", ORACLE_OPENING_PROTOCOL_TRACE: path.join(root, "replay.jsonl") }, encoding: "utf8", timeout: 5_000 });
assert.equal(replayed.error, undefined);
assert.equal(replayed.signal, null);
assert.equal(replayed.status, 0, replayed.stderr);
assert.match(replayed.stdout, /reproduced opening Reaction violation with zero accepted answers/);
fs.writeFileSync(path.join(root, "replay.stdout"), replayed.stdout);
const unteamed = run("law-no-team");
assert.equal(unteamed.status, 1, unteamed.stdout);
assert.deepEqual(unteamed.summary.all[0].openingAttempts[0].setup.roster.map((row) => row.team), [undefined, undefined]);
assert.equal(unteamed.summary.all[0].openingAttempts.length, 1);
assert.deepEqual(unteamed.summary.all[0].found, []);
assert.equal(unteamed.summary.all[0].end, "opening-law");
assert.deepEqual(JSON.parse(fs.readFileSync(unteamed.summary.all[0].replayPath)).inputs, []);
for (const fault of ["unsupported", "admission"]) {
  const control = run(fault);
  assert.equal(control.status, 0, control.stdout);
  assert.equal(control.trace.filter((entry) => entry.sheet === "fault").length, 8);
  assert.equal(control.summary.total.agreed, 19);
  assert.equal(control.summary.total.newBattles, 0);
  assert.equal(control.summary.all[0].end, "no roster");
  assert.deepEqual(control.summary.all[0].failures, []);
  assert.equal(control.summary.all[0].openingAttempts.length, 8);
  assert.ok(control.summary.all[0].openingAttempts.every(({ failure }) => failure.kind === "roster" && failure.text === `TEST protocol ${fault} refusal`));
  assert.deepEqual(control.summary.all[0].found, []);
}
const unexpected = run("roster");
assert.equal(unexpected.status, 1, "a generic opening exception is infrastructure, even at 95% completion");
assert.equal(unexpected.summary.total.infrastructureSeeds, 1);
assert.equal(unexpected.summary.total.newBattles, 0);
assert.equal(unexpected.summary.total.newOpenings, 0);
assert.equal(unexpected.summary.total.timedOut, 0, "an exception is not an elapsed timeout");
assert.equal(unexpected.summary.all[0].openingAttempts[0].outcome, "infrastructure-failure");
assert.equal(unexpected.summary.all[0].admission, null);
console.log(`TEST protocol fault only: actual Duel.open and fuzz crew/CLI report an opening LawViolation, seed and roster, empty accepted prefix/replay, exit 1 at 95% completion; Typed Unsupported/admission controls keep eight retries and exit 0; a generic opening exception remains fatal infrastructure. Evidence ${root}`);
