import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { crew } from "./supervisor.mjs";

const checkpointRoot = fs.mkdtempSync(path.join(os.tmpdir(), "oracle-protocol-test-"));
const workerURL = fileURLToPath(new URL("./test-support/protocol-worker.mjs", import.meta.url));
async function run(jobs, limits = {}) {
  const results = [], measurements = [];
  await crew(jobs, { workerURL, parallel: 1, seedMilliseconds: 2_000, startupMilliseconds: 2_000, commandMilliseconds: 200, checkpointRoot, measurements, ...limits, done(job, value, metadata) { results.push({ seed: job.seed, value, metadata }); } });
  return { results, measurements };
}
const stale = await run([{ seed: 1, behavior: "stale" }, { seed: 2 }]);
assert.deepEqual(stale.results.map(({ seed, value }) => [seed, value.ok]), [[1, true], [2, true]], "stale jobs, stale attempts and duplicate results never consume the next job");
const pause = await run([{ seed: 3, behavior: "pause", pauseMilliseconds: 400, workMilliseconds: 50 }]);
assert.equal(pause.results[0].value.ok, true, "Lean comparison does not spend the TypeScript command allowance");
assert.ok(pause.measurements.find((measurement) => measurement.kind === "command").milliseconds < 200);
const seed = await run([{ seed: 4, behavior: "seed-pause", pauseMilliseconds: 500 }, { seed: 5 }], { seedMilliseconds: 300 });
assert.equal(seed.results[0].metadata.cause, "seed-timeout", "Lean pause never resets or pauses the seed deadline");
assert.equal(seed.results[1].value.ok, true);
const timeout = await run([{ seed: 6, workMilliseconds: 400 }, { seed: 7 }]);
assert.equal(timeout.results[0].metadata.cause, "command-timeout");
assert.equal(timeout.results[1].value.ok, true);
assert.equal(timeout.results.length, 2, "timeout kill/exit race consumes each job once");
const exit = await run([{ seed: 8, behavior: "exit-race" }, { seed: 9 }, { seed: 10 }]);
assert.equal(exit.results.length, 3);
assert.deepEqual(exit.results.map((result) => result.seed), [8, 9, 10]);
assert.equal(exit.results[0].value.ok, true);
assert.equal(exit.results[2].value.ok, true, "unexpected exit reaps the worker before a fresh one takes the next unreserved job");
console.log("Parent protocol qualified stale IDs, duplicate replies, acknowledged pause/resume, uninterrupted seed clock, and timeout/result/exit completion counts.");
