import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { plantSecondWindResourceFault } from "./test-support/resource-ledger-source-plants.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../../..");
const directory = fs.mkdtempSync(path.join(here, "../.engine/resource-"));
const hash = (file) => createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const spend = path.join(root, "packages/battle-runtime/src/battle-reducer/unit-features.ts");
const reset = path.join(root, "packages/battle-runtime/src/battle-reducer/turn-boundary-lifecycle.ts");
const receipt = { node: process.version, directory, cleanEngine: process.env.ORACLE_ENGINE, runs: [], sources: {} };

function run(name, engine, mode, off = false) {
  const evidencePath = path.join(directory, `${name}.raw.json`);
  const child = spawnSync(process.execPath, [path.join(here, "test-support/resource-engine-cases.mjs"), mode,
    ...(off ? ["--resource-off"] : [])], { env: { ...process.env, ORACLE_ENGINE: engine,
    RESOURCE_EVIDENCE_PATH: evidencePath }, encoding: "utf8", timeout: 60_000, maxBuffer: 32 * 1024 * 1024 });
  fs.writeFileSync(path.join(directory, `${name}.stdout`), child.stdout ?? "");
  fs.writeFileSync(path.join(directory, `${name}.stderr`), child.stderr ?? "");
  assert.equal(child.signal, null, `${name}: timeout/signal ${child.error}`);
  assert.equal(child.error, undefined, `${name}: spawn error`);
  assert.ok(fs.existsSync(evidencePath), `${name}: missing evidence`);
  const observation = JSON.parse(fs.readFileSync(evidencePath, "utf8"));
  receipt.runs.push({ name, exit: child.status, engineSha256: hash(engine), evidencePath, observation });
  return { exit: child.status, observation };
}

async function plant(fault, binding) {
  const target = fault === "own-turn-refill" ? reset : spend;
  const original = fs.readFileSync(target, "utf8");
  const transformed = plantSecondWindResourceFault(original, { fault, actor: binding.actor, pool: binding.pool });
  const outfile = path.join(directory, `${fault}.mjs`);
  const entry = fs.readFileSync(path.join(here, "../adapters/engine-entry.ts"), "utf8")
    + `\nexport { ${transformed.probe} } from ${JSON.stringify(target)};\n`;
  let loaded = 0;
  await build({ stdin: { contents: entry, loader: "ts", resolveDir: path.join(root, "packages/character-battle-runtime/src") },
    bundle: true, platform: "node", format: "esm", target: "node22", logLevel: "warning", outfile,
    plugins: [{ name: "resource-fault", setup(api) {
      api.onLoad({ filter: /\.ts$/ }, (args) => {
        if (args.path !== target) return;
        loaded++;
        return { contents: transformed.source, loader: "ts" };
      });
    } }] });
  assert.equal(loaded, 1);
  return { outfile, probe: transformed.probe, source: target, matches: transformed.matches };
}

try {
  receipt.cleanEngineSha256 = hash(receipt.cleanEngine);
  for (const file of [spend, reset]) receipt.sources[file] = hash(file);
  const clean = run("clean", receipt.cleanEngine, "clean");
  assert.equal(clean.exit, 0, clean.observation.error?.message);
  for (const fault of ["no-payment", "extra-credit", "own-turn-refill"]) {
    const planted = await plant(fault, clean.observation.binding);
    const negative = run(fault, planted.outfile, fault);
    assert.equal(negative.exit, 1);
    assert.equal(negative.observation.error?.law, "resource-ledger", "must reach new law, not an older check");
    assert.equal(negative.observation.error.evidence.expectedRemaining, 1);
    assert.equal(negative.observation.error.evidence.actualRemaining, fault === "extra-credit" ? 3 : 2);
    assert.ok(negative.observation.probes[planted.probe] > 0);
    if (fault === "own-turn-refill") {
      assert.ok(negative.observation.probes[planted.probe] > negative.observation.beforeReturnProbes[planted.probe],
        "refill plant must be reached at owner return after real debit");
    }
    const off = run(`${fault}-resource-off`, planted.outfile, fault, true);
    assert.equal(off.exit, 0, off.observation.error?.message);
    assert.ok(off.observation.probes[planted.probe] > 0);
    const restored = run(`${fault}-restored`, receipt.cleanEngine, "clean");
    assert.equal(restored.exit, 0, restored.observation.error?.message);
  }
  for (const [file, before] of Object.entries(receipt.sources)) assert.equal(hash(file), before);
  receipt.status = "passed";
} catch (error) {
  receipt.status = "failed";
  receipt.error = error.message;
  throw error;
} finally {
  fs.writeFileSync(path.join(directory, "receipt.json"), `${JSON.stringify(receipt, null, 2)}\n`);
  console.log(JSON.stringify({ directory, status: receipt.status, error: receipt.error,
    runs: receipt.runs.map(({ name, exit }) => ({ name, exit })) }));
}
