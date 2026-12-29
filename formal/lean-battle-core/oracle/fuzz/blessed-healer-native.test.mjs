import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildNoRestorationFault, hash } from "./test-support/blessed-healer-native-fault.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const directory = fs.mkdtempSync(path.join(process.env.F86_EVIDENCE_ROOT ?? os.tmpdir(), "blessed-healer-native-"));
const binary = process.env.FUZZ_LEAN;
assert.ok(binary && process.env.ORACLE_ENGINE, "set FUZZ_LEAN and ORACLE_ENGINE to real immutable engines");
assert.equal(process.cwd(), path.resolve(here, "../.."), "run from formal/lean-battle-core: native vocabulary is relative to this directory");
const { Duel, Lean } = await import("./duel.mjs");
const { known, findingOf, TESTS } = await import("./known.mjs");
const read = (name) => JSON.parse(fs.readFileSync(path.join(here, "..", name), "utf8"));
const sheetFile = path.join(directory, "sheets.json");
fs.writeFileSync(sheetFile, JSON.stringify({ ...read("sheets.generated.json"), ...read("sheets.json") }));
const original = JSON.parse(fs.readFileSync(path.join(here, "found/F86-cure-wounds.json"), "utf8"));
delete original.known;
// Exact historical F86 predicate; preserve it when the live entry is retired.
const archived = { finding: "F86", match: /^\S+: TS \[\] Lean \[X.hp: N -> N\]$/, on: /said blessed-healer/, test: TESTS["healer-alone"] };
const matches = (entry, f) => entry.match.test(f.sig) && (!entry.on || entry.on.test(f.context ?? "")) && (!entry.test || f.facts && entry.test(f.facts));
const classify = (f, entries) => entries.find((entry) => matches(entry, f))?.finding;
const receipt = { directory, node: process.version, cleanNative: binary, cleanNativeSha256: hash(binary), engine: process.env.ORACLE_ENGINE, engineSha256: hash(process.env.ORACLE_ENGINE), archivedPredicate: { match: archived.match.source, on: archived.on.source, test: "healer-alone" }, runs: [], completedBattles: 0 };

async function run(name, native, scenario) {
  const setup = structuredClone(original);
  delete setup.inputs;
  if (scenario === "wounded-other") setup.roster[1].hp = 60;
  const target = scenario === "self" ? "cleric" : "ranger";
  const command = [`cure-wounds ${target}`, "dice 1 1", ...(scenario === "self" ? [] : ["blessed-healer/1"])];
  const lean = new Lean(native, sheetFile);
  const duel = new Duel(lean, setup, { "cure-wounds": 1 });
  try {
    const opened = await duel.open();
    fs.writeFileSync(path.join(directory, `${name}.opening.json`), JSON.stringify({ opened, ts: duel.log, lean: duel.leanState }, null, 2));
    assert.equal(opened.status, "ok", JSON.stringify(opened));
    const result = await duel.step("cleric", command, () => { throw new Error("unexpected missing supplied answer"); });
    const row = { name, scenario, result, ts: duel.log.at(-1).state, lean: duel.leanState, nativeSha256: hash(native) };
    // A failed comparison does not commit its TS proposal. Obtain the actual raw comparison log too.
    if (result.status === "DIFF") {
      const { Battle, play, opening } = await import("../adapters/ts.mjs");
      const battle = new Battle(setup);
      row.tsLog = [opening(battle), play(battle, command, 0)];
      row.ts = row.tsLog.at(-1).state;
    } else row.tsLog = duel.log;
    row.leanRaw = await lean.ask({ ...setup, inputs: [command] });
    assert.equal(row.leanRaw.error, undefined);
    assert.equal(row.tsLog.at(-1).result, "accepted");
    assert.equal(row.leanRaw.log.at(-1).result, "accepted");
    row.lean = row.leanRaw.log.at(-1).state;
    row.findings = (result.diffs ?? []).map((f) => ({ ...f, archived: matches(archived, f) ? "F86" : null, current: findingOf(f) ?? null, withoutF86: classify(f, known.filter((entry) => entry.finding !== "F86")) ?? null }));
    fs.writeFileSync(path.join(directory, `${name}.json`), JSON.stringify(row, null, 2));
    receipt.runs.push(row);
    return row;
  } finally { lean.stop(); }
}

function checkClean(row) {
  assert.equal(row.result.status, "ok", JSON.stringify(row.result));
  assert.equal(row.result.diffs.length, 0);
  const caster = row.scenario === "wounded-other" ? 55 : row.scenario === "self" ? 60 : 52;
  for (const state of [row.ts, row.lean]) {
    assert.equal(state.creatures.cleric.hp, caster);
    assert.equal(state.creatures.cleric.slots[0], 3);
    assert.equal(state.creatures.ranger.hp, 68);
    assert.equal(state.ask.kind, "command");
  }
}

try {
  for (const scenario of ["wounded-other", "full-other", "self"]) checkClean(await run(`clean-${scenario}`, binary, scenario));
  const fault = buildNoRestorationFault(binary, directory);
  receipt.fault = fault.receipt;
  // Capture actual native branch hits without changing the process's stdout records.
  const stderr = path.join(directory, "fault-runtime.stderr");
  const wrapper = path.join(directory, "fault-native.sh");
  const quote = (value) => `'${value.replaceAll("'", "'\\''")}'`;
  fs.writeFileSync(wrapper, `#!/bin/sh\nexec ${quote(fault.binary)} "$@" 2>>${quote(stderr)}\n`, { mode: 0o700 });
  const before = fs.existsSync(stderr) ? fs.readFileSync(stderr, "utf8").split(fault.marker).length - 1 : 0;
  const wrong = await run("fault-full-other", wrapper, "full-other");
  assert.equal(wrong.result.status, "DIFF");
  assert.equal(wrong.ts.creatures.cleric.hp, 52);
  assert.equal(wrong.lean.creatures.cleric.hp, 55);
  assert.equal(wrong.findings.length, 1);
  assert.equal(wrong.findings[0].archived, "F86");
  assert.equal(wrong.findings[0].withoutF86, null, "retiring F86 must expose the reached fault");
  assert.ok([null, "F86"].includes(wrong.findings[0].current));
  if (known.some((entry) => entry.finding === "F86")) assert.equal(wrong.findings[0].current, "F86");
  const after = fs.readFileSync(stderr, "utf8").split(fault.marker).length - 1;
  assert.ok(after > before, "full-HP target must reach the actual native restored-nothing branch");
  receipt.reachedNoRestorationBranch = after - before;
  for (const scenario of ["wounded-other", "self"]) checkClean(await run(`fault-${scenario}`, wrapper, scenario));
  assert.equal(fs.readFileSync(stderr, "utf8").split(fault.marker).length - 1, after, "other controls must not reach the false HP-increase guard");
  for (const scenario of ["wounded-other", "full-other", "self"]) checkClean(await run(`restored-${scenario}`, binary, scenario));
  fault.verifyInputs();
  assert.equal(hash(binary), receipt.cleanNativeSha256);
  assert.equal(hash(process.env.ORACLE_ENGINE), receipt.engineSha256);
  receipt.status = "PASS";
} catch (error) {
  receipt.status = "FAIL";
  receipt.error = error.stack;
  throw error;
} finally {
  fs.writeFileSync(path.join(directory, "receipt.json"), JSON.stringify(receipt, null, 2));
  console.log(JSON.stringify({ directory, status: receipt.status, completedSpellActions: receipt.runs.length, completedBattles: 0, reachedNoRestorationBranch: receipt.reachedNoRestorationBranch }));
}
