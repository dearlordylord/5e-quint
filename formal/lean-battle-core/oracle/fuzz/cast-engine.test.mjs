import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, "../../../..");
fs.mkdirSync(path.join(here, "../.engine"), { recursive: true });
const directory = fs.mkdtempSync(path.join(here, "../.engine/cast-"));
const hash = (file) => createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const source = path.join(root, "packages/battle-runtime/src/battle-reducer/spells-resolve-resources.ts");
const original = fs.readFileSync(source, "utf8"), receipt = { node: process.version, directory, runs: [], sourceBefore: hash(source) };
const full = process.argv[2] === "full";
const entry = fs.readFileSync(path.join(here, "../adapters/engine-entry.ts"), "utf8");
async function bundle(outfile, mutant) {
  let loaded = 0;
  await build({ stdin: { contents: entry + (mutant ? `\nexport { castCleanupProbe } from ${JSON.stringify(source)};\n` : ""),
    loader: "ts", resolveDir: path.join(root, "packages/character-battle-runtime/src") },
    bundle: true, platform: "node", format: "esm", target: "node22", logLevel: "warning", outfile,
    ...(mutant && { plugins: [{ name: "cast-cleanup-omission", setup(api) {
      api.onLoad({ filter: /\.ts$/ }, (args) => {
        if (args.path !== source) return;
        loaded++;
        return { contents: mutant, loader: "ts" };
      });
    } }] }) });
  if (mutant) assert.equal(loaded, 1, "one exact isolated source substitution");
}
function run(name, engine, mode, off = false) {
  const evidencePath = path.join(directory, `${name}.raw.json`);
  const child = spawnSync(process.execPath, [path.join(here, "test-support/cast-engine-cases.mjs"), mode,
    ...(off ? ["--cast-off"] : [])], { env: { ...process.env, ORACLE_ENGINE: engine, CAST_EVIDENCE_PATH: evidencePath },
    encoding: "utf8", timeout: 120_000, maxBuffer: 32 * 1024 * 1024 });
  fs.writeFileSync(path.join(directory, `${name}.stdout`), child.stdout ?? "");
  fs.writeFileSync(path.join(directory, `${name}.stderr`), child.stderr ?? "");
  receipt.runs.push({ name, exit: child.status, signal: child.signal, error: child.error?.message,
    engineSha256: hash(engine), evidencePath });
  assert.equal(child.signal, null, `${name}: signal/timeout`);
  assert.equal(child.error, undefined);
  assert.ok(fs.existsSync(evidencePath), `${name}: actual body receipt missing`);
  const observation = JSON.parse(fs.readFileSync(evidencePath));
  assert.equal(observation.exit, child.status);
  return { exit: child.status, observation };
}
try {
  const cleanEngine = path.join(directory, "clean.mjs");
  await bundle(cleanEngine);
  const clean = run("clean", cleanEngine, "clean");
  assert.equal(clean.exit, 0, clean.observation.error?.message);
  if (full) {
    const needle = `  return spellRequiresConcentration(input.invocation)
    ? breakBattleConcentration(state, input.actorId)
    : state;`;
    assert.equal(original.split(needle).length - 1, 1);
    const replacement = `  if (input.actorId === "cleric" && state.combatants.get(input.actorId)?.concentration?.sourceProcedureRef
    === input.invocation.sourceProcedureRef) {
    castCleanupProbe.reached++;
    return state;
  }
${needle}`;
    const mutant = original.replace(needle, replacement) + "\nexport const castCleanupProbe = { reached: 0 };\n";
    const plantedEngine = path.join(directory, "retained-A.mjs");
    await bundle(plantedEngine, mutant);
    const negative = run("retained-A", plantedEngine, "fault");
    assert.equal(negative.exit, 1);
    assert.equal(negative.observation.error?.law, "cast-bless-occurrence");
    assert.match(negative.observation.error?.message, /prior-occurrence-retained/);
    assert.equal(negative.observation.oldChecksPass, true);
    assert.equal(negative.observation.failedCandidatePreservedParent, true);
    assert.ok(negative.observation.reached > 0);
    const off = run("retained-A-cast-only-off", plantedEngine, "fault", true);
    assert.equal(off.exit, 0, off.observation.error?.message);
    assert.equal(off.observation.oldChecksPass, true);
    assert.ok(off.observation.reached > 0);
    const restored = run("restored", cleanEngine, "clean");
    assert.equal(restored.exit, 0, restored.observation.error?.message);
  }
  assert.equal(hash(source), receipt.sourceBefore);
  receipt.status = "passed";
} catch (error) {
  receipt.status = "failed";
  receipt.error = error.message;
  throw error;
} finally {
  receipt.sourceAfter = hash(source);
  fs.writeFileSync(path.join(directory, "receipt.json"), `${JSON.stringify(receipt, null, 2)}\n`);
  console.log(JSON.stringify(receipt));
}
