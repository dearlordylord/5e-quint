import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../../..");
const directory = fs.mkdtempSync(path.join(here, "../.engine/duration-"));
const hash = (file) => createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const source = path.join(root, "packages/battle-runtime/src/battle-reducer/turn-boundary-lifecycle.ts");
const receipt = { node: process.version, directory, cleanEngine: process.env.ORACLE_ENGINE, runs: [] };

function run(name, engine, mode, off = false) {
  const evidencePath = path.join(directory, `${name}.raw.json`);
  const child = spawnSync(process.execPath, [path.join(here, "test-support/duration-engine-cases.mjs"), mode,
    ...(off ? ["--duration-off"] : [])], { env: { ...process.env, ORACLE_ENGINE: engine,
    DURATION_EVIDENCE_PATH: evidencePath }, encoding: "utf8", timeout: 60_000, maxBuffer: 32 * 1024 * 1024 });
  fs.writeFileSync(path.join(directory, `${name}.stdout`), child.stdout ?? "");
  fs.writeFileSync(path.join(directory, `${name}.stderr`), child.stderr ?? "");
  assert.equal(child.signal, null, `${name}: timeout/signal ${child.error}`);
  assert.equal(child.error, undefined);
  assert.ok(fs.existsSync(evidencePath), `${name}: missing evidence`);
  const observation = JSON.parse(fs.readFileSync(evidencePath));
  receipt.runs.push({ name, exit: child.status, engineSha256: hash(engine), evidencePath, observation });
  return { exit: child.status, observation };
}

try {
  receipt.sourceBefore = hash(source);
  receipt.cleanEngineSha256 = hash(receipt.cleanEngine);
  const clean = run("clean", receipt.cleanEngine, "clean");
  assert.equal(clean.exit, 0, clean.observation.error?.message);
  const original = fs.readFileSync(source, "utf8");
  const start = original.indexOf("function resetStartOfTurnCombatant(");
  assert.ok(start >= 0);
  const end = original.indexOf("\n}", start) + 2;
  const target = original.slice(start, end), needle = "    dodging: false,";
  assert.equal(target.split(needle).length - 1, 1);
  const mutant = original.slice(0, start) + target.replace(needle,
    '    dodging: combatant.combatantId === "fighter" && combatant.dodging\n'
      + '      ? (durationResetProbe.reached++, combatant.dodging) : false,') + original.slice(end)
    + "\nexport const durationResetProbe = { reached: 0 };\n";
  const outfile = path.join(directory, "retain-dodge.mjs");
  let loaded = 0;
  const entry = fs.readFileSync(path.join(here, "../adapters/engine-entry.ts"), "utf8")
    + `\nexport { durationResetProbe } from ${JSON.stringify(source)};\n`;
  await build({ stdin: { contents: entry, loader: "ts", resolveDir: path.join(root, "packages/character-battle-runtime/src") },
    bundle: true, platform: "node", format: "esm", target: "node22", logLevel: "warning", outfile,
    plugins: [{ name: "duration-reset-fault", setup(api) {
      api.onLoad({ filter: /\.ts$/ }, (args) => {
        if (args.path !== source) return;
        loaded++;
        return { contents: mutant, loader: "ts" };
      });
    } }] });
  assert.equal(loaded, 1);
  const negative = run("retained-next-start", outfile, "fault");
  assert.equal(negative.exit, 1);
  assert.equal(negative.observation.error?.law, "duration-dodge", "old-law overlap is not new detector qualification");
  assert.match(negative.observation.error.message, /dodge-retained-at-own-start/);
  assert.ok(negative.observation.reached > negative.observation.beforeDueStartReached);
  assert.equal(negative.observation.failedCandidatePreservedParent, true);
  const off = run("retained-duration-only-off", outfile, "fault", true);
  assert.equal(off.exit, 0, off.observation.error?.message);
  assert.ok(off.observation.afterDueStartReached > off.observation.beforeDueStartReached);
  const restored = run("restored", receipt.cleanEngine, "clean");
  assert.equal(restored.exit, 0, restored.observation.error?.message);
  assert.equal(hash(source), receipt.sourceBefore);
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
