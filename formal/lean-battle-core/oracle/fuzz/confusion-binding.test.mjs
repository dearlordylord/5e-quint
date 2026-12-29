import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const here = path.dirname(fileURLToPath(import.meta.url)), formal = path.resolve(here, "../..");
const root = path.resolve(process.env.DND_REPO), cleanEngine = path.resolve(process.env.ORACLE_ENGINE), native = path.resolve(process.env.ORACLE_LEAN);
const { build } = createRequire(path.join(root, "package.json"))("esbuild");
fs.mkdirSync(path.join(here, "../.engine"), { recursive: true });
const directory = fs.mkdtempSync(path.join(here, "../.engine/confusion-binding-"));
const hash = (file) => createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const git = (...args) => { const result = spawnSync("git", args, { cwd: root, encoding: "utf8" }); assert.equal(result.status, 0, result.stderr); return result.stdout; };
const revision = git("rev-parse", "HEAD").trim(), marker = fs.readFileSync(path.join(path.dirname(cleanEngine), "commit"), "utf8").trim();
assert.equal(marker, revision.slice(0, 9));
const sheets = path.join(directory, "sheets.json"), json = (file) => JSON.parse(fs.readFileSync(path.join(here, file), "utf8"));
fs.writeFileSync(sheets, JSON.stringify({ ...json("../sheets.generated.json"), ...json("../sheets.json") }));
const source = path.join(root, "packages/battle-runtime/src/battle-reducer/spell-modifier-binding.ts");
const sourceText = fs.readFileSync(source, "utf8");
const from = 'export function boundRolledTurnBehaviorEffect(\n  state: BattleState,\n  effect: EffectOf<"rolledTurnBehavior">,\n): BoundRolledTurnBehaviorEffect | undefined {\n  const facts = spellProcedureBoundToActiveEffect(state, effect);';
const to = from + '\n  if (facts.procedure === "saveGatedRolledTurnBehavior" && state.combatants.get(effect.sourceCombatantId)?.origin.kind === "statBlock") {\n    confusionBindingFaultEvents.push({ sourceCombatantId: effect.sourceCombatantId, sourceProcedureRef: effect.sourceProcedureRef, effectRef: effect.effectRef, procedure: facts.procedure, origin: "statBlock" });\n    return undefined;\n  }';
const receipt = { node: process.version, directory, revision, cleanEngine, engineSha256: hash(cleanEngine), native, nativeSha256: hash(native),
  packagesSha256: createHash("sha256").update(git("ls-tree", "-r", "HEAD", "packages")).digest("hex"), source, sourceBefore: hash(source),
  command: { argv: process.argv, cwd: process.cwd(), DND_REPO: root, ORACLE_ENGINE: cleanEngine, ORACLE_LEAN: native },
  inputs: Object.fromEntries(["confusion-binding.test.mjs", "test-support/confusion-binding-cases.mjs", "duel.mjs", "known.json", "../compare.mjs",
    "../adapters/ts.mjs", "../sheets.json", "../sheets.generated.json", "../vocabulary.json", "../vocabulary.generated.json", "../cases/port-confusion-monster.json"]
    .map((file) => [file, hash(path.join(here, file))])), runs: [] };

function run(name, engine, planted = false) {
  const evidencePath = path.join(directory, `${name}.json`);
  const child = spawnSync(process.execPath, [path.join(here, "test-support/confusion-binding-cases.mjs"), ...(planted ? ["--planted"] : [])], {
    cwd: formal, env: { ...process.env, ORACLE_ENGINE: engine, ORACLE_LEAN: native, ORACLE_SHEETS: sheets, F35_EVIDENCE: evidencePath },
    encoding: "utf8", timeout: 180_000, maxBuffer: 16 * 1024 * 1024,
  });
  fs.writeFileSync(path.join(directory, `${name}.stdout`), child.stdout ?? "");
  fs.writeFileSync(path.join(directory, `${name}.stderr`), child.stderr ?? "");
  const observation = fs.existsSync(evidencePath) ? JSON.parse(fs.readFileSync(evidencePath, "utf8")) : null;
  receipt.runs.push({ name, exit: child.status, signal: child.signal, evidencePath, engineSha256: hash(engine), histories: observation?.scenarios.length,
    compared: observation?.scenarios.map((row) => ({ name: row.name, status: row.comparison?.status, finalTS: row.after?.ask.kind,
      finalLean: row.native?.log.at(-1)?.state.ask.kind, faultDelta: row.faultDelta, endFaultDelta: row.endFaultDelta })), failures: observation?.failures });
  assert.equal(child.signal, null, `${name}: ${child.error}`);
  assert.equal(child.status, 0, `${name}: ${child.stderr}`);
  for (const row of observation.scenarios)
    fs.writeFileSync(path.join(directory, `${name}-${row.name}.case.json`), JSON.stringify(row.fixture, null, 2) + "\n");
}

try {
  run("clean", cleanEngine);
  assert.equal(sourceText.split(from).length - 1, 1, "the one owned Confusion binding function must match");
  let matches = 0;
  const outfile = path.join(directory, "missing-stat-block-confusion-binding.mjs");
  const entry = fs.readFileSync(path.join(root, "formal/lean-battle-core/oracle/adapters/engine-entry.ts"), "utf8")
    + `\nexport { confusionBindingFaultEvents } from ${JSON.stringify(source)};\n`;
  await build({ stdin: { contents: entry, loader: "ts", resolveDir: path.join(root, "packages/character-battle-runtime/src") },
    bundle: true, platform: "node", format: "esm", target: "node22", logLevel: "warning", outfile,
    plugins: [{ name: "missing-stat-block-confusion-binding", setup(api) { api.onLoad({ filter: /\.ts$/ }, (args) => {
      if (args.path !== source) return;
      matches++;
      return { contents: "export const confusionBindingFaultEvents = [];\n" + sourceText.replace(from, to), loader: "ts" };
    }); } }] });
  assert.equal(matches, 1);
  receipt.plant = { source, matches, mutationCount: 1, bundleCount: 1, outfile, sha256: hash(outfile) };
  run("missing-stat-block-binding", outfile, true);
  receipt.status = "PASS: Confusion stat-block binding, character scope and reached historical runtime refusal qualified";
} catch (error) {
  receipt.status = "BLOCKED";
  receipt.error = error.message;
  throw error;
} finally {
  receipt.sourceAfter = hash(source);
  assert.equal(receipt.sourceAfter, receipt.sourceBefore);
  assert.equal(hash(native), receipt.nativeSha256, "the read-only native must remain unchanged");
  fs.writeFileSync(path.join(directory, "receipt.json"), JSON.stringify(receipt, null, 2) + "\n");
  console.log(JSON.stringify({ status: receipt.status, directory, runs: receipt.runs }));
}
