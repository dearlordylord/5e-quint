import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const source = path.dirname(fileURLToPath(import.meta.url));
const root = fs.mkdtempSync(path.join(os.tmpdir(), "oracle-opening-accounting-"));
const oracle = path.join(root, "oracle"), fuzz = path.join(oracle, "fuzz");
fs.mkdirSync(path.join(fuzz, ".work"), { recursive: true });
fs.mkdirSync(path.join(oracle, "adapters"));
for (const name of ["fuzz.mjs", "duel.mjs", "supervisor.mjs", "checkpoint.mjs", "laws.mjs", "reaction-ledger.mjs", "accepted-ledgers.mjs", "ready-ledger.mjs", "cast-accepted.mjs", "cast-ledger.mjs", "resource-ledger.mjs", "duration-ledger.mjs", "known.mjs", "known.json"]) fs.copyFileSync(path.join(source, name), path.join(fuzz, name === "duel.mjs" ? "duel-core.mjs" : name));
for (const name of ["compare.mjs", "vocabulary.json"]) fs.copyFileSync(path.join(source, "..", name), path.join(oracle, name));
for (const name of ["vocabulary.generated.json", "sheets.generated.json", "sheets.json"]) fs.writeFileSync(path.join(oracle, name), "{}\n");
fs.mkdirSync(path.join(fuzz, "test-support"));
fs.copyFileSync(path.join(source, "test-support", "opening-accounting-adapter.mjs"), path.join(fuzz, "test-support", "opening-accounting-adapter.mjs"));
fs.writeFileSync(path.join(oracle, "adapters", "ts.mjs"), "export * from '../fuzz/test-support/opening-accounting-adapter.mjs';\n");
fs.writeFileSync(path.join(fuzz, "duel.mjs"), `
import { Duel as ActualDuel } from './duel-core.mjs';
export { Lean } from './duel-core.mjs';
export class Duel extends ActualDuel {
  async step(by, lines, answers) {
    if (process.env.ORACLE_ACCOUNTING_MODE === 'command-law') return super.step(by, lines, answers);
    this.steps.push({ by, lines, inputs: lines });
    return { status: 'ok', diffs: [], finished: true };
  }
}
`);
fs.writeFileSync(path.join(fuzz, "generate.mjs"), `
export class Dice { constructor(seed) { this.seed = seed; this.probes = 0; } below() { return 0; } }
export function roster(dice) {
  const index = ++dice.probes, mode = process.env.ORACLE_ACCOUNTING_MODE;
  const failed = mode.startsWith('all-') || index <= 4 && mode.endsWith('-then-winner');
  const sheet = failed ? (mode.startsWith('infra') || mode === 'all-infra' ? 'malformed' : mode.startsWith('difference') ? 'difference' : mode.startsWith('all-native') ? 'control' : 'unsupported') + '-' + index : 'control';
  return ['party', 'foes'].map((team, n) => ({ entry: { id: n ? 'target' : 'actor', team, sheet }, kit: {} }));
}
export class Player { command() { return ['dodge']; } answers() { return () => []; } }
`);
fs.writeFileSync(path.join(fuzz, "shrink.mjs"), "export async function shrink() { throw Error('opening probes must not enter command shrink'); }\n");
fs.writeFileSync(path.join(fuzz, ".work", "pool.json"), JSON.stringify({ levels: {}, unasked: [] }));
const native = path.join(root, "native-protocol.mjs");
fs.writeFileSync(native, `#!${process.execPath}
import readline from 'node:readline';
import { snapshot } from './oracle/adapters/ts.mjs';
for await (const line of readline.createInterface({ input: process.stdin })) {
  const setup = JSON.parse(line);
  const mode = process.env.ORACLE_ACCOUNTING_MODE;
  const errors = { 'all-native-timeout': 'timed out', 'all-native-crashed': 'crashed', 'all-native-internal-error': 'internal-error', 'all-native-lost-word': 'Lean has no word protocol' };
  console.log(JSON.stringify(mode === 'all-native-missing' ? {} : errors[mode] ? { log: [], error: errors[mode] } : { log: [{ input: null, result: 'start', state: snapshot(setup, true) }] }));
}
`, { mode: 0o755 });

function run(mode, first = 1, last = first) {
  const result = spawnSync(process.execPath, [path.join(fuzz, "fuzz.mjs"), String(first), String(last)], {
    env: { ...process.env, FUZZ_ENGINE_ONLY: "0", FUZZ_LEAN: native, FUZZ_JOBS: "1", FUZZ_KEEP: "", FUZZ_SHRINK: "60", ORACLE_ACCOUNTING_MODE: mode },
    encoding: "utf8", timeout: 20_000,
  });
  assert.equal(result.error, undefined);
  assert.equal(result.signal, null);
  assert.equal(result.stderr, "");
  fs.writeFileSync(path.join(root, `${mode}.stdout`), result.stdout);
  const summary = JSON.parse(fs.readFileSync(path.join(fuzz, ".work", "last.json")));
  fs.writeFileSync(path.join(root, `${mode}.json`), JSON.stringify(summary));
  const cases = fs.readdirSync(path.join(fuzz, ".work", "new")).map((name) => JSON.parse(fs.readFileSync(path.join(fuzz, ".work", "new", name))));
  return { ...result, summary, cases };
}

for (const mode of ["infra-then-winner", "refused-then-winner", "difference-then-winner"]) {
  const result = run(mode), { total, all: [history] } = result.summary;
  assert.equal(result.status, mode === "refused-then-winner" ? 0 : 1, result.stdout);
  assert.equal(total.requestedSeeds, 1);
  assert.equal(total.openingProbes, 5);
  assert.equal(total.battles, 1);
  assert.equal(total.nativeWinners, 1, "this is a synthetic protocol winner, not live engine coverage");
  assert.equal(total.newBattles, 0);
  assert.equal(total.agreed, 1, "failed probes do not contaminate the admitted history's agreement");
  assert.equal(history.admission, 5);
  assert.deepEqual(history.found, []);
  assert.deepEqual(history.failures, []);
  assert.equal(history.case.roster[0].sheet, "control");
  for (const [index, probe] of history.openingAttempts.entries()) {
    assert.equal(probe.index, index + 1);
    const replay = JSON.parse(fs.readFileSync(probe.replayPath));
    const diagnostic = JSON.parse(fs.readFileSync(probe.diagnosticsPath));
    assert.deepEqual(replay.inputs, []);
    assert.deepEqual(replay.roster, probe.setup.roster);
    assert.deepEqual(diagnostic.setup, probe.setup);
    assert.equal(diagnostic.index, index + 1);
    assert.equal(diagnostic.seed, 1);
    if (index < 4) assert.notDeepEqual(replay.roster, history.case.roster);
    if (index < 4 && mode === "infra-then-winner") {
      assert.equal(probe.finding, undefined);
      assert.equal(probe.outcome, "infrastructure-failure");
      assert.equal(diagnostic.comparison.result.infrastructure, true);
      assert.equal(diagnostic.comparison.result.status, "SKIP");
      assert.equal(diagnostic.comparison.ts.log[0].state.creatures.actor.hp, null);
      assert.equal(diagnostic.comparison.lean.log[0].state.creatures.actor.hp, 10);
    }
  }
  assert.equal(total.infrastructureSeeds, mode === "infra-then-winner" ? 1 : 0);
  assert.equal(total.newOpenings, mode === "difference-then-winner" ? 4 : 0);
  assert.equal(result.cases.length, mode === "difference-then-winner" ? 1 : 0);
  if (result.cases.length) {
    assert.deepEqual(result.cases[0].inputs, []);
    assert.equal(result.cases[0].roster[0].sheet, "difference-1");
    assert.match(result.cases[0].about, /opening probes seed 1 attempt 1/);
    assert.match(result.stdout, /4 opening probes, 0 steps/);
  }
}
for (const mode of ["all-refused", "all-infra", "all-native-missing", "all-native-timeout", "all-native-crashed", "all-native-internal-error"]) {
  const result = run(mode), { total, all: [seed] } = result.summary;
  assert.equal(result.status, 1, result.stdout);
  assert.equal(total.openingProbes, 8);
  assert.equal(total.battles, 0);
  assert.equal(total.reached, 0);
  assert.equal(total.agreed, 0);
  assert.equal(total.nativeWinners, 0);
  assert.equal(total.newBattles, 0);
  assert.equal(total.newOpenings, 0);
  assert.equal(total.infrastructureSeeds, mode === "all-refused" ? 0 : 1);
  assert.equal(seed.admission, null);
  assert.equal(seed.end, "no roster");
  assert.deepEqual(result.cases, []);
  if (mode === "all-native-missing") {
    const diagnostic = JSON.parse(fs.readFileSync(seed.openingAttempts[0].diagnosticsPath));
    assert.equal(diagnostic.comparison.result.infrastructure, true);
    assert.deepEqual(diagnostic.comparison.lean, {});
  }
  if (["all-native-timeout", "all-native-crashed", "all-native-internal-error"].includes(mode)) {
    const expected = { "all-native-timeout": "timed out", "all-native-crashed": "crashed", "all-native-internal-error": "internal-error" }[mode];
    for (const probe of seed.openingAttempts) {
      const diagnostic = JSON.parse(fs.readFileSync(probe.diagnosticsPath));
      assert.equal(probe.outcome, "infrastructure-failure");
      assert.equal(probe.finding, undefined);
      assert.equal(probe.failure.text, `Lean ${expected}`);
      assert.equal(diagnostic.comparison.result.status, "SKIP");
      assert.deepEqual(diagnostic.comparison.lean, { log: [], error: expected });
    }
  }
}
const lostWord = run("all-native-lost-word");
assert.equal(lostWord.status, 1);
assert.equal(lostWord.summary.total.infrastructureSeeds, 0, "a genuinely missing translated rule stays a difference");
assert.equal(lostWord.summary.total.newOpenings, 8);
assert.equal(lostWord.summary.total.newBattles, 0);
assert.equal(lostWord.cases.length, 1);
assert.ok(lostWord.summary.all[0].openingAttempts.every((probe) => probe.outcome === "opening-difference"));
const clean = run("clean");
assert.equal(clean.status, 0, clean.stdout);
assert.equal(clean.summary.total.openingProbes, 1);
assert.equal(clean.summary.total.battles, 1);
assert.equal(clean.summary.total.reached, 1);
assert.equal(clean.summary.total.nativeWinners, 1);
assert.deepEqual(clean.cases, []);
const empty = run("empty", 2, 1);
assert.equal(empty.status, 1, "zero requested/admitted histories cannot pass 0/0");
assert.equal(empty.summary.total.requestedSeeds, 0);
assert.equal(empty.summary.total.battles, 0);
const commandLaw = run("command-law");
assert.equal(commandLaw.status, 1);
const [lawHistory] = commandLaw.summary.all;
assert.equal(lawHistory.admission, 1);
assert.equal(lawHistory.steps, 0);
assert.equal(commandLaw.summary.total.newBattles, 1);
assert.equal(commandLaw.summary.total.newOpenings, 0);
assert.equal(lawHistory.openingAttempts[0].outcome, "admitted");
assert.ok(lawHistory.found.some((finding) => finding.independentLaw && /protocol-command/.test(finding.text)));
console.log(`Protocol accounting PASS: actual Duel.open/compareCase and CLI; four failed probes then winner, preserved real START differences, all-failed, clean, empty and zero-accepted-command law. Command/native winner progression is synthetic here. Evidence ${root}`);
