// Diagnostic qualification, not a random-battle coverage or Lean-agreement claim.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { crew } from "./supervisor.mjs";
import { atomic } from "./checkpoint.mjs";
import { timingOutcomeAccounting } from "./deadline-timing-outcomes.mjs";

const root = process.env.FUZZ_TIMING_DIRECTORY;
if (!root || process.env.FUZZ_ENGINE_ONLY !== "1") throw Error("set FUZZ_TIMING_DIRECTORY and FUZZ_ENGINE_ONLY=1 for this engineering measurement");
fs.mkdirSync(root, { recursive: true });
const measurements = [], results = [];
let batchNumber = 0;
const workerURL = fileURLToPath(new URL("./fuzz.mjs", import.meta.url));
async function batch(jobs, label) {
  const checkpointRoot = path.join(root, `batch-${++batchNumber}`);
  await crew(jobs, { workerURL, parallel: 3, startupMilliseconds: 30_000, commandMilliseconds: 60_000, seedMilliseconds: 90_000, checkpointRoot, measurements, done(job, value, metadata) { results.push({ label, job, value, metadata }); } });
  atomic(path.join(root, "progress.json"), { measurements, results });
}
for (let start = 1; start <= 24; start += 6) await batch(Array.from({ length: 6 }, (_, index) => ({ seed: start + index })), "random-seeds");
const fixtures = [{ name: "port-cloudkill" }, { name: "port-spirit-guardians" }, { name: "port-command-grovel" }, { name: "port-cloudkill", command: "cloudkill ogre fighter" }, { name: "port-fireball-slot-9" }];
await batch(fixtures.map(({ name, command }, index) => {
  const fixture = JSON.parse(fs.readFileSync(new URL(`../cases/${name}.json`, import.meta.url), "utf8"));
  fixture.generatedAnswers = true;
  if (command) fixture.inputs[0][0] = command;
  if (name === "port-fireball-slot-9") fixture.inputs = fixture.inputs.slice(0, -1); // Deliberate refused second level-nine cast is not a clean timing sample.
  return { seed: 300_001 + index, fixture };
}), "supported-multitarget-and-continuation-fixtures");
if (new Set(results.map(({ metadata }) => metadata.checkpointDir)).size !== results.length) throw Error("timing jobs must retain distinct checkpoint directories");
for (const measurement of measurements.filter((sample) => sample.kind === "command")) {
  const result = results.find((entry) => entry.job.seed === measurement.seed);
  const bases = fs.readdirSync(result.metadata.checkpointDir).filter((file) => new RegExp(`^attempt-${measurement.attempt}-[1-9][0-9]*\\.json$`).test(file));
  if (bases.length !== 1) throw Error("timing sample must identify one immutable attempt base");
  const base = JSON.parse(fs.readFileSync(path.join(result.metadata.checkpointDir, bases[0]), "utf8"));
  if (base.seed !== measurement.seed || base.attempt !== measurement.attempt) throw Error("timing sample checkpoint identity mismatch");
  measurement.command = base.commandLines;
  const next = fs.readdirSync(result.metadata.checkpointDir).find((file) => new RegExp(`^attempt-${measurement.attempt + 1}-[1-9][0-9]*\\.json$`).test(file));
  const after = next ? JSON.parse(fs.readFileSync(path.join(result.metadata.checkpointDir, next), "utf8")).priorSteps.length : result.value.steps;
  measurement.committed = after > base.priorSteps.length;
}
const distribution = (kind, committed = false) => {
  const samples = measurements.filter((sample) => sample.kind === kind && (!committed || sample.committed)).sort((a, b) => a.milliseconds - b.milliseconds);
  return { count: samples.length, minimum: samples[0], maximum: samples.at(-1), p95: samples[Math.ceil(samples.length * .95) - 1], median: samples[Math.floor(samples.length / 2)] };
};
const { failures, ...openingAccounting } = timingOutcomeAccounting(results);
const report = { sha: execFileSync("git", ["-c", "gc.auto=0", "rev-parse", "HEAD"], { encoding: "utf8" }).trim(), node: process.version, platform: process.platform, architecture: process.arch, cpus: os.cpus().length, availableParallelism: os.availableParallelism(), concurrency: 3, memory: os.totalmem(), load: os.loadavg(), mode: "engine-only", scope: "process-cold worker imports and parent-measured command attempts, including checkpoints and acknowledgement scheduling; committed subset separately counted; 24 random seeds plus five supported fixture prefixes, not OS-cold caches or MCP games", startup: distribution("startup"), command: distribution("command"), committedCommand: distribution("command", true), refusedAttempts: results.reduce((sum, { value }) => sum + (value?.refused ?? 0), 0), adapterFailures: results.reduce((sum, { value }) => sum + (value?.failures?.length ?? 0), 0), ...openingAccounting, qualificationPolicy: "clean jobs require first-probe admission; setup refusals disqualify clean timing without becoming rule findings; all measured durations remain in their original distributions", failures, measurements, results };
atomic(path.join(root, "report.json"), report);
console.log(JSON.stringify({ sha: report.sha, startup: report.startup, command: report.command, committedCommand: report.committedCommand, refusedAttempts: report.refusedAttempts, adapterFailures: report.adapterFailures, ...openingAccounting, failures: failures.map(({ job, value, metadata, timingIssues }) => ({ seed: job.seed, timingIssues, admission: value?.admission, openingAttempts: value?.openingAttempts, steps: value?.steps, wanted: value?.wanted, failures: value?.failures, found: value?.found?.map((finding) => finding.sig), cause: metadata.cause })) }, null, 2));
process.exitCode = failures.length ? 1 : 0;
