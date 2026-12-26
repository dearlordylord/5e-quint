import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { buildReactionFault } from "./test-support/reaction-engine-build.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), directory = fs.mkdtempSync(path.join(here, "../.engine/reactions-"));
const child = path.join(here, "test-support/reaction-engine-cases.mjs");
const hash = (file) => createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const sources = ["interrupt-lifecycle.ts", "creature-state-leaves.ts"].map((name) => path.resolve(here, "../../../../packages/battle-runtime/src/battle-reducer", name));
const sourceBefore = Object.fromEntries(sources.map((file) => [file, hash(file)]));
const receipt = { node: process.version, engine: path.resolve(process.env.ORACLE_ENGINE), engineSha256: hash(process.env.ORACLE_ENGINE),
  directory, plants: [], sourceBefore };

function run(label, engine, scenario, options = {}) {
  const result = spawnSync(process.execPath, [child, scenario, ...(options.oldOnly ? ["--old-predicates-only"] : [])], {
    env: { ...process.env, ORACLE_ENGINE: engine, ...(options.off ? { REACTION_FOLD_OFF: "1" } : {}) },
    encoding: "utf8", timeout: 60_000, maxBuffer: 16 * 1024 * 1024,
  });
  fs.writeFileSync(path.join(directory, `${label}.stdout`), result.stdout ?? "");
  fs.writeFileSync(path.join(directory, `${label}.stderr`), result.stderr ?? "");
  assert.equal(result.signal, null, `${label} signal/timeout: ${result.error}`);
  return { exit: result.status, stdout: result.stdout, stderr: result.stderr };
}

try {
  const clean = run("clean", receipt.engine, "clean");
  receipt.cleanExit = clean.exit;
  assert.equal(clean.exit, 0, clean.stderr);
  for (const name of ["missing-debit", "second-use", "missing-refund", "spurious-refund"]) {
    const plant = await buildReactionFault(name, directory);
    receipt.plants.push(plant);
    plant.engineSha256 = hash(plant.outfile);
    const owning = run(name, plant.outfile, name);
    plant.owningExit = owning.exit;
    assert.equal(owning.exit, 0, owning.stderr);
    plant.observation = JSON.parse(owning.stdout.trim().split("\n").at(-1));
    const off = run(`${name}-fold-off`, plant.outfile, name, { off: true });
    plant.foldOffExit = off.exit;
    assert.equal(off.exit, 1, "disconnecting the new fold must make the new fault assertion red");
    assert.match(off.stderr, /new fold must reject reached/, "source-off must reach an accepted fault, not fail setup");
    const old = run(`${name}-old-predicates`, plant.outfile, name, { oldOnly: true });
    plant.oldPredicatesExit = old.exit;
    assert.equal(old.exit, 0, old.stderr);
  }
  receipt.sourceAfter = Object.fromEntries(sources.map((file) => [file, hash(file)]));
  assert.deepEqual(receipt.sourceAfter, sourceBefore, "plants never edit production source bytes");
  receipt.status = "bounded clean fixtures and four reached real-engine plants qualified";
} catch (error) {
  receipt.status = "failed";
  receipt.error = error.message;
  throw error;
} finally {
  fs.writeFileSync(path.join(directory, "receipt.json"), `${JSON.stringify(receipt, null, 2)}\n`);
  console.log(JSON.stringify({ receipt: path.join(directory, "receipt.json"), status: receipt.status,
    cleanExit: receipt.cleanExit, plants: receipt.plants.map(({ name, matches, owningExit, foldOffExit, oldPredicatesExit }) => ({ name, matches, owningExit, foldOffExit, oldPredicatesExit })) }));
}
