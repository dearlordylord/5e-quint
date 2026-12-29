import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { buildSpiritualWeaponCriticalFault, damageSource } from "./test-support/spiritual-weapon-critical-build.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const formal = path.dirname(here);
const sourceRoot = path.resolve(process.env.DND_REPO);
const directory = fs.mkdtempSync(path.join(process.env.F43_OUTPUT_DIR ?? os.tmpdir(), "spiritual-weapon-critical-"));
const source = path.join(sourceRoot, damageSource);
const hash = (file) => createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const receipt = { directory, node: process.version, engine: path.resolve(process.env.ORACLE_ENGINE),
  native: path.resolve(process.env.FUZZ_LEAN), sheets: path.resolve(process.env.FUZZ_SHEETS),
  sourceRoot, source, sourceBefore: hash(source), nativeSha256: hash(process.env.FUZZ_LEAN),
  sheetsSha256: hash(process.env.FUZZ_SHEETS), engineBefore: hash(process.env.ORACLE_ENGINE) };

function run(label, mode, engine) {
  const output = path.join(directory, label);
  fs.mkdirSync(output);
  const result = spawnSync(process.execPath, [path.join(here, "test-support/spiritual-weapon-critical-cases.mjs"), mode, output], {
    cwd: formal, env: { ...process.env, ORACLE_ENGINE: engine }, encoding: "utf8", timeout: 60_000,
    maxBuffer: 16 * 1024 * 1024,
  });
  fs.writeFileSync(path.join(directory, `${label}.stdout`), result.stdout ?? "");
  fs.writeFileSync(path.join(directory, `${label}.stderr`), result.stderr ?? "");
  assert.equal(result.signal, null, `${label}: no timeout or signal: ${result.error}`);
  return { exit: result.status, stderr: result.stderr };
}

try {
  const clean = run("clean", "clean", receipt.engine);
  receipt.cleanExit = clean.exit;
  assert.equal(clean.exit, 0, clean.stderr);
  receipt.plant = await buildSpiritualWeaponCriticalFault(sourceRoot, path.join(here, "adapters/engine-entry.ts"), directory);
  receipt.plant.sha256 = hash(receipt.plant.outfile);
  const fault = run("fault", "fault", receipt.plant.outfile);
  receipt.faultExit = fault.exit;
  assert.equal(fault.exit, 0, fault.stderr);
  const red = run("positive-on-fault", "clean", receipt.plant.outfile);
  receipt.positiveOnFaultExit = red.exit;
  assert.equal(red.exit, 1, "the clean positive must fail on the real faulty validator");
  assert.match(red.stderr, /critical damage accepts two d8/, "red control fails at reached critical damage, not setup");
  receipt.sourceAfter = hash(source);
  receipt.engineAfter = hash(receipt.engine);
  assert.equal(receipt.sourceAfter, receipt.sourceBefore, "production source stays byte-identical");
  assert.equal(receipt.engineAfter, receipt.engineBefore, "original engine bundle stays byte-identical");
  receipt.status = "PASS";
} catch (error) {
  receipt.status = "FAIL";
  receipt.error = error.message;
  throw error;
} finally {
  fs.writeFileSync(path.join(directory, "receipt.json"), `${JSON.stringify(receipt, null, 2)}\n`);
  console.log(JSON.stringify({ receipt: path.join(directory, "receipt.json"), status: receipt.status,
    cleanExit: receipt.cleanExit, faultExit: receipt.faultExit, positiveOnFaultExit: receipt.positiveOnFaultExit }));
}
