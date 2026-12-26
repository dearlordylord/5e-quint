import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { spawnSync, execFileSync } from "node:child_process";
import { build } from "esbuild";
import { plantSurge } from "./test-support/attack-surge-source-plants.mjs";
const root = fileURLToPath(new URL("../../../../", import.meta.url));
const oracle = path.join(root, "formal/lean-battle-core/oracle");
const engineDirectory = path.join(oracle, ".engine");
fs.mkdirSync(engineDirectory, { recursive: true });
const directory = process.env.SURGE_EVIDENCE ?? fs.mkdtempSync(path.join(engineDirectory, "surge-"));
fs.mkdirSync(directory, { recursive: true });
const source = path.join(root, "packages/battle-runtime/src/battle-reducer/unit-features.ts");
const sha256 = (file) => createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const receipt = { base: execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim(), node: process.version, sourceBefore: sha256(source), runs: [] };
async function bundle(label, identity) {
  const outfile = path.join(directory, `${label}.mjs`);
  const entry = fs.readFileSync(path.join(oracle, "adapters/engine-entry.ts"), "utf8") + (identity ? `\nexport { attackSurgeProbe } from ${JSON.stringify(source)};` : "");
  let matches = 0;
  await build({ stdin: { contents: entry, loader: "ts", resolveDir: path.join(root, "packages/character-battle-runtime/src") }, bundle: true, platform: "node", format: "esm", target: "node22", outfile, logLevel: "warning", plugins: identity ? [{ name: "surge-only", setup(api) { api.onLoad({ filter: /unit-features\.ts$/ }, (args) => { if (args.path !== source) return; const planted = plantSurge(fs.readFileSync(source, "utf8"), identity); matches = planted.matches; return { contents: planted.source, loader: "ts" }; }); } }] : [] });
  if (identity) assert.equal(matches, 1);
  return { outfile, sha256: sha256(outfile), matches };
}
function run(label, engine, off = false, planted = false) {
  const file = path.join(directory, `${label}.json`);
  const result = spawnSync(process.execPath, [path.join(oracle, "fuzz/test-support/attack-surge-cases.mjs"), ...(off ? ["--expectation-off"] : [])], { env: { ...process.env, ORACLE_ENGINE: engine.outfile, SURGE_CASE_RECEIPT: file, EXPECT_PLANT: planted ? "1" : "0" }, encoding: "utf8", timeout: 60000, maxBuffer: 32 * 1024 * 1024 });
  fs.writeFileSync(path.join(directory, `${label}.stdout`), result.stdout ?? ""); fs.writeFileSync(path.join(directory, `${label}.stderr`), result.stderr ?? "");
  receipt.runs.push({ label, exit: result.status, signal: result.signal, error: result.error?.message, engine });
  assert.equal(result.signal, null, `${label} infrastructure timeout/signal`);
  return { ...result, evidence: fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : null };
}
try {
  const clean = await bundle("clean"), first = run("clean", clean);
  assert.equal(first.status, 0, first.stderr);
  const mutant = await bundle("mutant", first.evidence.identity), red = run("mutant-on", mutant, false, true);
  assert.equal(red.status, 1); assert.match(red.stderr, /Action Surge grants exactly one owner-bound non-Magic action/);
  const off = run("mutant-expectation-off", mutant, true, true); assert.equal(off.status, 0, off.stderr);
  const restored = run("restored", clean); assert.equal(restored.status, 0, restored.stderr);
  receipt.status = "bounded fixture expectation contrast passed; not integrated ledger qualification";
} catch (error) { receipt.status = "failed"; receipt.error = error.stack; throw error; }
finally { receipt.sourceAfter = sha256(source); fs.writeFileSync(path.join(directory, "receipt.json"), JSON.stringify(receipt, null, 2) + "\n"); assert.equal(receipt.sourceAfter, receipt.sourceBefore); }
console.log(JSON.stringify({ directory, status: receipt.status, runs: receipt.runs.map(({ label, exit }) => ({ label, exit })) }));
