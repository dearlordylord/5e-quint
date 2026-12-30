import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { scenarios, rosterFor, assertFirstSave, assertFinalEffects, exercise } from "./test-support/concentration-replacement-cases.mjs";
import { buildRetainedConcentrationFault, hash } from "./test-support/concentration-replacement-build.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const reportFile = process.env.CONCENTRATION_EVIDENCE_PATH;

if (process.argv.includes("--run")) {
  const { Battle, play } = await import("../adapters/ts.mjs");
  const engine = await import(pathToFileURL(path.resolve(process.env.ORACLE_ENGINE)).href);
  const reports = scenarios.map((scenario) => exercise(Battle, play, scenario, () => engine.concentrationReplacementFaultHits ?? 0));
  fs.writeFileSync(reportFile, `${JSON.stringify(reports, null, 2)}\n`);
  const counts = Object.fromEntries([...new Set(reports.map((report) => report.status))]
    .map((status) => [status, reports.filter((report) => report.status === status).length]));
  console.log(JSON.stringify({ counts, reportFile }));
  process.exitCode = reports.every((report) => report.status === "pass") ? 0 : 1;
} else {
  for (const scenario of scenarios) {
    const roster = rosterFor(scenario);
    assert.ok(roster.some((entry) => entry.team === "party") && roster.some((entry) => entry.team === "foes"),
      "every fixture must have both teams so Lean can start a battle");
    if (!scenario.reaction) assert.deepEqual(roster.find((entry) => entry.team === "foes"),
      { id: "passive", sheet: "skeleton", init: 0, team: "foes" }, "the passive foe adds no Counterspell reactor");
  }
  const plain = { kind: "save", by: "target", ability: "cha", mode: "normal", extra: [0, 0] };
  assertFirstSave(plain, scenarios[0]);
  assert.throws(() => assertFirstSave({ ...plain, extra: [-4, -1] }, scenarios[0]), /old same-caster Concentration/);
  assert.throws(() => assertFirstSave({ ...plain, extra: [1, 4] }, scenarios[1]), /old same-caster Concentration/);
  assertFirstSave({ ...plain, extra: [-4, -1] }, scenarios.at(-1));
  const final = { oldRefs: ["old"], currentRefs: ["new"], newCasterRefs: ["new"], oldSpellPresent: false, newSpellPresent: true,
    concentrating: true, oldConcentrating: true };
  assertFinalEffects(final, scenarios[0]);
  assert.throws(() => assertFinalEffects({ ...final, currentRefs: ["old", "new"] }, scenarios[0]), /prior Concentration effect occurrence/);
  assert.throws(() => assertFinalEffects({ ...final, oldSpellPresent: true }, scenarios[1]), /replaced spell must end/);
  assert.throws(() => assertFinalEffects({ ...final, newSpellPresent: false }, scenarios[0]), /uncountered replacement/);
  assert.throws(() => assertFinalEffects({ ...final, concentrating: false }, scenarios[0]), /countered replacement/);
  assertFinalEffects({ ...final, currentRefs: ["old", "new"] }, scenarios.at(-1));
  assert.throws(() => assertFinalEffects({ ...final, currentRefs: ["old"], newCasterRefs: [] }, scenarios.at(-1)), /new caster's effect/);
  assert.throws(() => assertFinalEffects({ ...final, currentRefs: ["old", "new"], oldConcentrating: false }, scenarios.at(-1)), /caster must keep Concentration/);
  console.log("Concentration assertions reject retained old dice/effects, missing new effect and wrong Concentration; these are assertion controls, not battles.");

  if (process.argv.includes("--engine")) {
    assert.ok(process.env.ORACLE_ENGINE, "ORACLE_ENGINE must name the freshly built production bundle");
    fs.mkdirSync(path.join(here, "../.engine"), { recursive: true });
    const directory = fs.mkdtempSync(path.join(here, "../.engine/concentration-"));
    const sourceRoot = process.env.DND_REPO ?? fileURLToPath(new URL("../../../../", import.meta.url));
    const revision = spawnSync("git", ["-C", sourceRoot, "rev-parse", "HEAD"], { encoding: "utf8" });
    assert.equal(revision.status, 0, "the evidence must identify its production revision");
    const receipt = { node: process.version, sourceRoot, sourceRevision: revision.stdout.trim(), engine: path.resolve(process.env.ORACLE_ENGINE),
      engineSha256: hash(process.env.ORACLE_ENGINE), adapterSha256: hash(path.join(here, "../adapters/ts.mjs")),
      inputsSha256: Object.fromEntries([fileURLToPath(import.meta.url), path.join(here, "test-support/concentration-replacement-cases.mjs"),
        path.join(here, "test-support/concentration-replacement-build.mjs"), path.join(here, "../sheets.json"),
        path.join(here, "../sheets.generated.json"), path.join(here, "../vocabulary.json"), path.join(here, "../vocabulary.generated.json")]
        .map((file) => [path.relative(here, file), hash(file)])), directory };
    const run = (label, engine) => {
      const output = path.join(directory, `${label}.json`);
      const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), "--run"], {
        env: { ...process.env, ORACLE_ENGINE: engine, CONCENTRATION_EVIDENCE_PATH: output },
        encoding: "utf8", timeout: 120_000, maxBuffer: 16 * 1024 * 1024,
      });
      fs.writeFileSync(path.join(directory, `${label}.stdout`), child.stdout ?? "");
      fs.writeFileSync(path.join(directory, `${label}.stderr`), child.stderr ?? "");
      assert.equal(child.signal, null, `${label} must execute rather than time out: ${child.error}`);
      assert.ok(fs.existsSync(output), `${label} must write per-scenario evidence; ${child.stderr}`);
      return { exit: child.status, reports: JSON.parse(fs.readFileSync(output, "utf8")), evidence: output };
    };
    try {
      receipt.baseline = run("baseline", receipt.engine);
      receipt.plant = await buildRetainedConcentrationFault(directory);
      receipt.fault = run("retained-concentration", receipt.plant.outfile);
      const reached = receipt.fault.reports.filter((report) => receipt.baseline.reports.find((clean) => clean.name === report.name)?.status === "pass"
        && report.reachedFirstSave && report.faultHits > 0
        && report.violations.some((violation) => violation.check === "first save uses only surviving effects"));
      assert.ok(reached.some((report) => report.name === "bane-to-bane-declined-counterspell"),
        "retained-effect fault must reach the replacement saving throw and be detected after an actual Counterspell decline");
      const cleanWindow = receipt.baseline.reports.find((report) => report.name === "bane-to-bane-declined-counterspell");
      assert.equal(cleanWindow.status, "pass", "the clean Reaction path must pass before the fault comparison is qualified");
      assert.equal(receipt.fault.exit, 1, "the reached retained-effect fault must make the real-engine check red");
      receipt.faultDetected = reached.map((report) => report.name);
      receipt.finalEffectFaultDetected = receipt.fault.reports.filter((report) => report.faultHits > 0
        && receipt.baseline.reports.find((clean) => clean.name === report.name)?.status === "pass"
        && report.violations.some((violation) => violation.check === "final effects reflect Concentration replacement"))
        .map((report) => report.name);
      receipt.inputsAfterSha256 = Object.fromEntries(Object.keys(receipt.inputsSha256).map((file) => [file, hash(path.resolve(here, file))]));
      assert.deepEqual(receipt.inputsAfterSha256, receipt.inputsSha256, "baseline and fault checks must use identical test and fixture bytes");
      receipt.status = receipt.baseline.exit === 0 ? "pass" : "production-rule-violation";
      process.exitCode = receipt.baseline.exit;
    } catch (error) {
      receipt.status = "qualification-failure";
      receipt.error = error.message;
      process.exitCode = 1;
    } finally {
      const output = path.join(directory, "receipt.json");
      fs.writeFileSync(output, `${JSON.stringify(receipt, null, 2)}\n`);
      if (reportFile) fs.writeFileSync(reportFile, `${JSON.stringify(receipt, null, 2)}\n`);
      console.log(JSON.stringify({ status: receipt.status, receipt: output, faultDetected: receipt.faultDetected, error: receipt.error }));
    }
  }
}
