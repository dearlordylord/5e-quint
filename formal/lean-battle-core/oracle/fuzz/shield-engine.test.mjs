import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { buildReactionFault } from "./test-support/reaction-engine-build.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const directory = fs.mkdtempSync(path.join(here, "../.engine/shield-"));
const source = path.resolve(here, "../../../../packages/battle-runtime/src/battle-reducer/interrupt-lifecycle.ts");
const hash = (file) => createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const receipt = { node: process.version, sourceBefore: hash(source), cleanEngine: process.env.ORACLE_ENGINE,
  cleanEngineSha256: hash(process.env.ORACLE_ENGINE), directory, runs: [] };

function run(name, engine, mode, off = false) {
  const evidencePath = path.join(directory, `${name}.raw.json`);
  const child = spawnSync(process.execPath, [path.join(here, "test-support/shield-engine-cases.mjs"), mode, ...(off ? ["--old-shield-classifier"] : [])], {
    env: { ...process.env, ORACLE_ENGINE: engine, SHIELD_EVIDENCE_PATH: evidencePath }, encoding: "utf8", timeout: 60_000, maxBuffer: 32 * 1024 * 1024,
  });
  fs.writeFileSync(path.join(directory, `${name}.stdout`), child.stdout ?? "");
  fs.writeFileSync(path.join(directory, `${name}.stderr`), child.stderr ?? "");
  assert.equal(child.signal, null, `${name}: signal/timeout ${child.error}`);
  const observation = JSON.parse(fs.readFileSync(evidencePath, "utf8"));
  const result = { name, exit: child.status, engineSha256: hash(engine), observation };
  receipt.runs.push({ ...result, observation: { ...observation, operations: observation.operations.length } });
  return result;
}

try {
  const clean = run("clean", receipt.cleanEngine, "clean");
  assert.equal(clean.exit, 0, clean.observation.error?.message);
  const plant = await buildReactionFault("missing-shield-debit", directory);
  receipt.plant = plant;
  const negative = run("missing-shield-debit", plant.outfile, "fault");
  assert.equal(negative.exit, 1);
  assert.equal(negative.observation.error.law, "reaction");
  assert.equal(negative.observation.error.reaction.expected, false);
  assert.equal(negative.observation.error.reaction.observed, true);
  assert.ok(negative.observation.faultHits > 0);
  const off = run("same-plant-old-shield-classifier", plant.outfile, "fault", true);
  assert.equal(off.exit, 0, off.observation.error?.message);
  assert.ok(off.observation.faultHits > 0);
  assert.equal(off.observation.oldOaDebit, 1);
  const restored = run("restored", receipt.cleanEngine, "clean");
  assert.equal(restored.exit, 0, restored.observation.error?.message);
  receipt.sourceAfter = hash(source);
  assert.equal(receipt.sourceAfter, receipt.sourceBefore);
  receipt.status = "clean, reached Shield-only missing debit, old-laws/old-OA contrast and clean restoration passed";
} catch (error) {
  receipt.status = "failed";
  receipt.error = error.message;
  throw error;
} finally {
  fs.writeFileSync(path.join(directory, "receipt.json"), `${JSON.stringify(receipt, null, 2)}\n`);
  console.log(JSON.stringify({ directory, status: receipt.status, error: receipt.error,
    runs: receipt.runs.map(({ name, exit }) => ({ name, exit })) }));
}
