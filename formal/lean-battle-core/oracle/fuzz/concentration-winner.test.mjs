import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { rosterFor, scenarios } from "./test-support/concentration-replacement-cases.mjs";
import { compareCase } from "../compare.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
assert.equal(process.cwd(), path.resolve(here, "../.."), "run from formal/lean-battle-core");
assert.ok(process.env.ORACLE_ENGINE && process.env.FUZZ_LEAN, "set both real immutable engines");
const directory = fs.mkdtempSync(path.join(process.env.CONCENTRATION_WINNER_ROOT ?? os.tmpdir(), "concentration-winner-"));
const hash = (file) => createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const caseFile = path.join(here, "test-support/concentration-through-native-winner.json");
const testCase = read(caseFile);
const prefix = { roster: rosterFor(scenarios.find((row) => row.name === "bane-to-bane-declined-counterspell")),
  inputs: ["bane target", "decline counterspell", "d20 1", "end", "end", "end", "bane target", "decline counterspell", "d20 10"] };
assert.deepEqual(testCase.roster, prefix.roster);
assert.deepEqual(testCase.inputs.slice(0, prefix.inputs.length), prefix.inputs);
assert.equal(testCase.inputs.length, 20, "the history ends exactly at the original first native winner");
const files = [process.env.ORACLE_ENGINE, process.env.FUZZ_LEAN, caseFile, fileURLToPath(import.meta.url),
  path.join(here, "../adapters/ts.mjs"), path.join(here, "../compare.mjs"), path.join(here, "test-support/concentration-replacement-cases.mjs"),
  ...["sheets.json", "sheets.generated.json", "vocabulary.json", "vocabulary.generated.json"].map((name) => path.join(here, "..", name))];
const receipt = { directory, node: process.version, inputHashes: Object.fromEntries(files.map((file) => [file, hash(file)])),
  completedNativeWinnerControls: 0, twoFinishedEnginesClaimed: false, postWinnerInputs: 0, mutations: 0 };
try {
  if (process.env.CONCENTRATION_WINNER_PREFIX) {
    assert.deepEqual(prefix, read(process.env.CONCENTRATION_WINNER_PREFIX));
    receipt.exportedPrefix = { path: process.env.CONCENTRATION_WINNER_PREFIX, sha256: hash(process.env.CONCENTRATION_WINNER_PREFIX), identical: true };
  }
  const { Battle, opening, play } = await import("../adapters/ts.mjs");
  const battle = new Battle(testCase), log = [opening(battle)];
  let oldRefs, newRefs;
  for (const [index, input] of testCase.inputs.entries()) {
    if (index === 6) oldRefs = battle.effects().filter((e) => battle.effectName(e) === "bane").map((e) => e.effectRef);
    if (index === 8) assert.deepEqual(battle.ask(), { kind: "save", by: "target", ability: "cha", mode: "normal", extra: [0, 0] });
    const row = play(battle, input);
    log.push(row);
    assert.equal(row.result, "accepted", `${index + 1}: ${JSON.stringify(row)}`);
    if (index === 8) newRefs = battle.effects().filter((e) => battle.effectName(e) === "bane").map((e) => e.effectRef);
  }
  assert.ok(oldRefs.length && newRefs.length && oldRefs.every((ref) => !newRefs.includes(ref)));
  receipt.replacementOccurrences = { oldRefs, newRefs };
  const ts = { case: caseFile, log };
  const sheets = path.join(directory, "sheets.json");
  fs.writeFileSync(sheets, JSON.stringify({ ...read(path.join(here, "../sheets.generated.json")), ...read(path.join(here, "../sheets.json")) }));
  const child = spawnSync(process.env.FUZZ_LEAN, ["--content", sheets, caseFile], { encoding: "utf8", timeout: 30_000, maxBuffer: 8_000_000 });
  fs.writeFileSync(path.join(directory, "native.stdout"), child.stdout ?? "");
  fs.writeFileSync(path.join(directory, "native.stderr"), child.stderr ?? "");
  assert.equal(child.error, undefined);
  assert.equal(child.signal, null);
  assert.equal(child.status, 0);
  const records = child.stdout.trim().split("\n").filter(Boolean).map((line) => JSON.parse(line));
  assert.equal(records.length, 1);
  const lean = records[0];
  assert.equal(lean.error, undefined);
  assert.equal(lean.log.length, 21);
  assert.ok(lean.log.slice(1).every((row) => row.result === "accepted"));
  fs.writeFileSync(path.join(directory, "ts.json"), JSON.stringify(ts, null, 2));
  fs.writeFileSync(path.join(directory, "lean.json"), JSON.stringify(lean, null, 2));
  const compared = compareCase(testCase, ts, lean);
  fs.writeFileSync(path.join(directory, "comparison.json"), JSON.stringify(compared, null, 2));
  assert.equal(compared.status, "ok", JSON.stringify(compared.verdict));
  assert.deepEqual(lean.log[8].state.ask, { kind: "save", by: "target", ability: "cha", mode: "normal", extra: [0, 0] });
  for (const [name, raw] of [["ts", ts], ["lean", lean]]) {
    assert.deepEqual(raw.log[9].state.creatures.caster.slots, [2, 2]);
    assert.equal(compared.blocks[name][9].now["caster has concentrating"], true);
    assert.equal(compared.blocks[name][9].now["target has bane"], true);
    assert.equal(raw.log[13].state.creatures.reactor.hp, 13, "the Baned Fighter's critical hit must land");
    assert.equal(raw.log[16].state.creatures.caster.hp, 24, "the Wizard's ordinary attack must miss");
    assert.equal(raw.log[20].state.creatures.reactor.hp, 0);
    assert.equal(raw.log[20].state.creatures.reactor.life, "dying");
  }
  assert.deepEqual(testCase.roster.filter((entry) => entry.team === "foes").map((entry) => entry.id), ["reactor"]);
  assert.equal(lean.log.findIndex((row) => row.state.ask.kind === "finished"), 20);
  assert.deepEqual(lean.log[20].state.ask, { kind: "finished", winner: "party" });
  assert.deepEqual(ts.log[20].state.ask, { kind: "command" }, "N5: TS exposes no battle-finished observation");
  receipt.criticalPrefix = { ts: ts.log[9].state, lean: lean.log[9].state };
  receipt.final = { ts: ts.log[20].state, lean: lean.log[20].state };
  for (const [file, before] of Object.entries(receipt.inputHashes)) assert.equal(hash(file), before);
  receipt.completedNativeWinnerControls = 1;
  receipt.status = "PASS under existing N5; one native winner, matching TS last-foe damage";
} catch (error) { receipt.status = "FAIL"; receipt.error = error.stack; process.exitCode = 1; }
finally {
  fs.writeFileSync(path.join(directory, "receipt.json"), JSON.stringify(receipt, null, 2));
  console.log(JSON.stringify({ directory, status: receipt.status, completedNativeWinnerControls: receipt.completedNativeWinnerControls, error: receipt.error }));
}
