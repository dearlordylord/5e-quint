import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(process.env.DND_REPO ?? path.join(here, "../../../.."));
const require = createRequire(path.join(root, "package.json"));
const { build } = require("esbuild");
const cleanEngine = path.resolve(process.env.ORACLE_ENGINE ?? path.join(here, "../.engine/engine.mjs"));
const directory = fs.mkdtempSync(path.join(here, "../.engine/cutting-words-timing-"));
const hash = (file) => createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const revision = spawnSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).stdout.trim();
const engineRevision = fs.readFileSync(path.join(path.dirname(cleanEngine), "commit"), "utf8").trim();
assert.equal(engineRevision, revision.slice(0, 9), "the clean bundle must be rebuilt for the named source revision");
const packageTree = spawnSync("git", ["ls-tree", "-r", "HEAD", "packages"], { cwd: root, encoding: "utf8" });
assert.equal(packageTree.status, 0);
const source = path.join(root, "packages/battle-runtime/src/battle-reducer/interrupt-lifecycle.ts");
const adapter = path.join(here, "../adapters/ts.mjs");
const receipt = { revision, engineRevision, node: process.version, directory, cleanEngine, engineSha256: hash(cleanEngine),
  packagesSha256: createHash("sha256").update(packageTree.stdout).digest("hex"),
  adapterSha256: hash(adapter), sourceBefore: hash(source), runs: [],
  command: { argv: process.argv, cwd: process.cwd(), DND_REPO: root, ORACLE_ENGINE: cleanEngine },
  inputs: Object.fromEntries(["cutting-words-timing.mjs", "cutting-words-timing.test.mjs", "test-support/cutting-words-timing-cases.mjs", "../sheets.json",
    "../sheets.generated.json", "../vocabulary.json", "../vocabulary.generated.json", "found/F77-uncanny-dodge.json"]
    .map((file) => [file, hash(path.join(here, file))])) };
const sourceText = fs.readFileSync(source, "utf8");
const from = "const nextState: BattleState = {\n      ...input.state,\n      interruptStack: [\n        ...stackWithoutCurrent,";
const to = "const nextState: BattleState = {\n      ...input.state,\n      ...(completedFrame.trigger === \"attackHit\" && completedFrame.attackRoll.total < 10 ? { combatants: new Map(input.state.combatants).set(completedFrame.targetId, { ...input.state.combatants.get(completedFrame.targetId), reactionAvailable: (cuttingWordsFaultHits++, cuttingWordsFaultObservations.push({ total: completedFrame.attackRoll.total, targetId: completedFrame.targetId }), false) }) } : {}),\n      interruptStack: [\n        ...stackWithoutCurrent,";

function run(name, engine, planted) {
  const result = spawnSync(process.execPath, [path.join(here, "test-support/cutting-words-timing-cases.mjs"), ...(planted ? ["--planted"] : [])], {
    env: { ...process.env, ORACLE_ENGINE: engine, CUTTING_WORDS_REVISION: revision },
    encoding: "utf8", timeout: 120_000, maxBuffer: 16 * 1024 * 1024,
  });
  fs.writeFileSync(path.join(directory, `${name}.stdout`), result.stdout ?? "");
  fs.writeFileSync(path.join(directory, `${name}.stderr`), result.stderr ?? "");
  receipt.runs.push({ name, exit: result.status, signal: result.signal, engineSha256: hash(engine) });
  assert.equal(result.signal, null, `${name}: ${result.error}`);
  assert.ok(result.stdout.trim(), `${name}: no battle report; infrastructure failure: ${result.stderr}`);
  if (planted) assert.equal(result.status, 0, `${name}: ${result.stderr}`);
  const observation = JSON.parse(result.stdout.trim().split("\n").at(-1));
  const casesDirectory = path.join(directory, `${name}-cases`);
  fs.mkdirSync(casesDirectory);
  for (const row of observation.scenarios)
    fs.writeFileSync(path.join(casesDirectory, `${row.scenario.name}.json`), `${JSON.stringify(row.fixture, null, 2)}\n`);
  receipt.runs.at(-1).startedHistories = observation.scenarios.length;
  receipt.runs.at(-1).reachedCuttingWords = observation.scenarios.filter((row) => row.afterCut).length;
  receipt.runs.at(-1).completedHistories = observation.scenarios.filter((row) => ["command", "finished"].includes(row.final?.ask.kind)).length;
  receipt.runs.at(-1).exportReplayEquivalenceChecks = observation.scenarios.filter((row) => row.exportReplay?.matchesAfterCut && row.exportReplay.matchesFinal).length;
  receipt.runs.at(-1).faultHits = observation.faultHits;
  receipt.runs.at(-1).perHistoryFaultHits = observation.scenarios.map((row) => ({ name: row.scenario.name,
    before: row.faultHitsBefore, after: row.faultHitsAfter, delta: row.faultHitDelta }));
  receipt.runs.at(-1).executionFailures = observation.executionFailures;
  receipt.runs.at(-1).failures = observation.scenarios.flatMap((row) => row.failures.map((failure) => `${row.scenario.name}: ${failure}`));
  assert.deepEqual(observation.executionFailures, [], `${name}: a history failed before qualification`);
  return result.status;
}

try {
  const cleanExit = run("clean", cleanEngine, false);
  assert.equal(sourceText.split(from).length - 1, 1, "plant must match exactly one post-reduction checkpoint advancement");
  const outfile = path.join(directory, "invalid-post-miss-reaction-spend.mjs");
  const entry = fs.readFileSync(path.join(root, "formal/lean-battle-core/oracle/adapters/engine-entry.ts"), "utf8")
    + `\nexport { cuttingWordsFaultHits, cuttingWordsFaultObservations } from ${JSON.stringify(source)};\n`;
  let matches = 0;
  await build({ stdin: { contents: entry, loader: "ts", resolveDir: path.join(root, "packages/character-battle-runtime/src") },
    bundle: true, platform: "node", format: "esm", target: "node22", logLevel: "warning", outfile,
    plugins: [{ name: "cutting-words-timing-fault", setup(api) {
      api.onLoad({ filter: /\.ts$/ }, (args) => {
        if (args.path !== source) return;
        matches++;
        return { contents: "export let cuttingWordsFaultHits = 0;\nexport const cuttingWordsFaultObservations = [];\n" + sourceText.replace(from, to), loader: "ts" };
      });
    } }] });
  assert.equal(matches, 1, "the real production checkpoint source must be loaded once");
  receipt.plant = { source, matches, engine: outfile, engineSha256: hash(outfile) };
  run("invalid-post-miss-reaction-spend", outfile, true);
  assert.equal(hash(source), receipt.sourceBefore, "bundle plant must leave production source unchanged");
  receipt.status = cleanExit === 0 ? "PASS: six production histories and two reached bundle-fault histories qualified"
    : "ISSUES: production timing violations; two reached bundle-fault histories detected";
  if (cleanExit !== 0) process.exitCode = 1;
} catch (error) {
  receipt.status = "failed";
  receipt.error = error.message;
  throw error;
} finally {
  receipt.sourceAfter = hash(source);
  fs.writeFileSync(path.join(directory, "receipt.json"), `${JSON.stringify(receipt, null, 2)}\n`);
  console.log(JSON.stringify({ status: receipt.status, receipt: path.join(directory, "receipt.json"), runs: receipt.runs }));
}
