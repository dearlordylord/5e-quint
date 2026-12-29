import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(process.env.DND_REPO ?? path.join(here, "../../../.."));
const { build } = createRequire(path.join(root, "package.json"))("esbuild");
const cleanEngine = path.resolve(process.env.ORACLE_ENGINE ?? path.join(here, "../.engine/engine.mjs"));
const lean = path.resolve(process.env.ORACLE_LEAN);
fs.mkdirSync(path.join(here, "../.engine"), { recursive: true });
const directory = fs.mkdtempSync(path.join(here, "../.engine/magic-missile-targeting-"));
const sheets = path.join(directory, "sheets.json");
const json = (file) => JSON.parse(fs.readFileSync(path.join(here, file), "utf8"));
fs.writeFileSync(sheets, JSON.stringify({ ...json("../sheets.generated.json"), ...json("../sheets.json") }));
const hash = (file) => createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const git = (...args) => { const result = spawnSync("git", args, { cwd: root, encoding: "utf8" }); assert.equal(result.status, 0, result.stderr); return result.stdout.trim(); };
const revision = git("rev-parse", "HEAD");
const engineRevision = fs.readFileSync(path.join(path.dirname(cleanEngine), "commit"), "utf8").trim();
assert.equal(engineRevision, revision.slice(0, 9));
const source = path.join(root, "packages/battle-runtime/src/battle-reducer/triggered-armor-defense-reaction.ts");
const sourceText = fs.readFileSync(source, "utf8");
const guard = "frame.targetIds.includes(reactorId) &&";
const receipt = { revision, engineRevision, node: process.version, directory, cleanEngine, engineSha256: hash(cleanEngine),
  lean, leanSha256: hash(lean), source, sourceBefore: hash(source),
  packagesSha256: createHash("sha256").update(git("ls-tree", "-r", "HEAD", "packages") + "\n").digest("hex"),
  command: { argv: process.argv, cwd: process.cwd(), DND_REPO: root, ORACLE_ENGINE: cleanEngine, ORACLE_LEAN: lean },
  inputs: Object.fromEntries(["magic-missile-targeting.test.mjs", "test-support/magic-missile-targeting-cases.mjs", "duel.mjs", "known.mjs", "known.json",
    "../adapters/ts.mjs", "../sheets.json", "../sheets.generated.json", "../vocabulary.json", "../vocabulary.generated.json", "found/F109-magic-missile.json"]
    .map((file) => [file, hash(path.join(here, file))])), runs: [] };

function run(name, engine, planted = false) {
  const evidencePath = path.join(directory, `${name}.json`);
  const child = spawnSync(process.execPath, [path.join(here, "test-support/magic-missile-targeting-cases.mjs"), ...(planted ? ["--planted"] : [])], {
    cwd: path.resolve(here, "../.."),
    env: { ...process.env, ORACLE_ENGINE: engine, ORACLE_LEAN: lean, ORACLE_SHEETS: sheets, F109_EVIDENCE: evidencePath }, encoding: "utf8", timeout: 180_000, maxBuffer: 16 * 1024 * 1024,
  });
  fs.writeFileSync(path.join(directory, `${name}.stdout`), child.stdout ?? "");
  fs.writeFileSync(path.join(directory, `${name}.stderr`), child.stderr ?? "");
  const observation = fs.existsSync(evidencePath) ? JSON.parse(fs.readFileSync(evidencePath, "utf8")) : null;
  receipt.runs.push({ name, exit: child.status, signal: child.signal, engineSha256: hash(engine), evidencePath,
    histories: observation?.scenarios.length, completed: observation?.scenarios.filter((row) => row.after?.ask.kind === "command").length,
    completedBoth: observation?.scenarios.filter((row) => row.after?.ask.kind === "command" && row.finalLean?.ask.kind === "command").length,
    executionFailures: observation?.executionFailures });
  assert.equal(child.signal, null, `${name}: ${child.error}`);
  assert.equal(child.status, 0, `${name}: ${child.stderr}`);
  if (!planted) for (const row of observation.scenarios)
    fs.writeFileSync(path.join(directory, `${row.name}.json`), JSON.stringify(row.fixture, null, 2) + "\n");
}

try {
  run("clean", cleanEngine);
  assert.equal(sourceText.split(guard).length - 1, 1, "one shared production eligibility guard must match");
  const outfile = path.join(directory, "old-bystander-shield.mjs");
  const entry = fs.readFileSync(path.join(root, "formal/lean-battle-core/oracle/adapters/engine-entry.ts"), "utf8")
    + `\nexport { magicMissileFaultObservations } from ${JSON.stringify(source)};\n`;
  let matches = 0;
  const changed = sourceText.replace(guard, `(frame.targetIds.includes(reactorId) || (magicMissileFaultObservations.push({ trigger: frame.trigger, targetIds: [...frame.targetIds], reactorId }), true)) &&`);
  await build({ stdin: { contents: entry, loader: "ts", resolveDir: path.join(root, "packages/character-battle-runtime/src") },
    bundle: true, platform: "node", format: "esm", target: "node22", outfile, logLevel: "warning",
    plugins: [{ name: "old-bystander-shield", setup(api) { api.onLoad({ filter: /\.ts$/ }, (args) => {
      if (args.path !== source) return;
      matches++;
      return { contents: "export const magicMissileFaultObservations = [];\n" + changed, loader: "ts" };
    }); } }] });
  assert.equal(matches, 1);
  receipt.plant = { source, sourceMatches: matches, mutationCount: 1, bundleCount: 1, outfile, sha256: hash(outfile) };
  run("old-bystander-shield", outfile, true);
  receipt.status = "PASS: two valid casts, wrong-target refusal and both reached F109 predicate witnesses";
} catch (error) {
  receipt.status = "BLOCKED";
  receipt.error = error.message;
  throw error;
} finally {
  receipt.sourceAfter = hash(source);
  assert.equal(receipt.sourceAfter, receipt.sourceBefore, "fault bundling must leave production bytes unchanged");
  fs.writeFileSync(path.join(directory, "receipt.json"), JSON.stringify(receipt, null, 2) + "\n");
  console.log(JSON.stringify({ status: receipt.status, directory, runs: receipt.runs }));
}
