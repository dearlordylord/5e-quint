import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { crew } from "./supervisor.mjs";
import { failedBattle } from "./fuzz.mjs";

// Protocol shape control, not an executed battle or a timing measurement.
const root = fs.mkdtempSync(path.join(os.tmpdir(), "oracle-unarmed-test-"));
for (const phase of ["setup", "begin"]) for (const exit of [false, true]) {
const results = [];
await crew([{ seed: 1, phase, exit }, { seed: 2 }], { workerURL: fileURLToPath(new URL("./test-support/unarmed-worker.mjs", import.meta.url)), parallel: 1, startupMilliseconds: 2_000, seedMilliseconds: 400, commandMilliseconds: 1_000, checkpointRoot: path.join(root, `${phase}-${exit}`), done(job, value, metadata) { results.push({ job, value, metadata, result: value ?? failedBattle(job, metadata) }); } });
assert.equal(results.length, 2);
const [expired, next] = results;
assert.equal(expired.metadata.cause, exit ? "worker-exit" : "seed-timeout");
assert.equal(expired.metadata.attempt, 1);
assert.equal(expired.metadata.active, null);
assert.deepEqual(JSON.parse(fs.readFileSync(path.join(expired.metadata.checkpointDir, "unarmed-marker.json"))), { publishedAttempt: 2, lastAcknowledgedAttempt: 1, phase });
assert.equal(expired.result.steps, 1, "expiry before begin acknowledgement retains the last committed command");
assert.equal(expired.result.found.length, 1);
assert.equal(expired.result.found[0].sig, "previous-finding");
assert.ok(expired.result.replayPath, "one-ahead unarmed publication is current evidence, not a stale checkpoint");
assert.deepEqual(JSON.parse(fs.readFileSync(expired.result.replayPath)).inputs, ["end"]);
assert.equal(expired.result.failures.some((failure) => failure.kind === "checkpoint-error"), false);
assert.equal(next.value.recovered, true);
}
console.log(`Unarmed setup/begin publication retained one committed command and prior finding across seed expiry and unexpected exit; each next job recovered. Evidence ${root}`);
