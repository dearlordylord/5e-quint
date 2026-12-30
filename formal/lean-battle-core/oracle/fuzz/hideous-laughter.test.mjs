import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { scenarios, checkScenario } from './test-support/hideous-laughter-cases.mjs';
import { buildIndependentProneFault, hash } from './test-support/hideous-laughter-build.mjs';

// Run under the repository broad guard with F82_QUALIFY=1 and the actual
// ORACLE_ENGINE. Both native binaries import the normal complete Dnd model.
assert.equal(process.env.F82_QUALIFY, '1', 'explicitly request the native F82 qualification');
assert.ok(process.env.ORACLE_ENGINE, 'use an actual built production engine');
const core = fileURLToPath(new URL('../../', import.meta.url));
process.chdir(core);
const repository = path.resolve(core, '../..');
const guarded = spawnSync('bash', [path.join(repository, 'scripts/assert-resource-lock.sh'), 'broad']);
assert.equal(guarded.status, 0, `run through the normal broad resource guard: ${guarded.stderr}`);
const directory = process.env.F82_EVIDENCE_DIR ?? fs.mkdtempSync(path.join(os.tmpdir(), 'hideous-laughter-'));
fs.mkdirSync(directory, { recursive: true });
const write = (name, value) => fs.writeFileSync(path.join(directory, name), JSON.stringify(value, null, 2) + '\n');
const baseline = path.resolve(process.env.ORACLE_LEAN ?? '.lake/build/bin/oracle-lean');
const inputs = [fileURLToPath(import.meta.url), fileURLToPath(new URL('./test-support/hideous-laughter-cases.mjs', import.meta.url)),
  fileURLToPath(new URL('./test-support/hideous-laughter-build.mjs', import.meta.url)),
  path.join(core, 'oracle/adapters/ts.mjs'), path.join(core, 'oracle/fuzz/duel.mjs'),
  path.join(core, 'oracle/fuzz/known.mjs'), path.join(core, 'oracle/fuzz/known.json'),
  path.join(core, 'oracle/fuzz/found/F82-end.json'), path.join(core, 'oracle/cases/port-sleep.json'),
  path.join(core, 'oracle/sheets.json'), path.join(core, 'oracle/sheets.generated.json'),
  path.join(core, 'oracle/vocabulary.json'), path.join(core, 'oracle/vocabulary.generated.json'),
  path.join(core, 'Dnd/Content/HideousLaughter.lean'), process.env.ORACLE_ENGINE, baseline];
const fingerprints = () => Object.fromEntries(inputs.map(file => [file, hash(file)]));
const git = (...args) => {
  const r = spawnSync('git', ['-C', repository, ...args], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr); return r.stdout.trim();
};
const receipt = { status: 'BLOCKED', phase: 'setup', node: process.version, directory,
  formalRevision: git('rev-parse', 'HEAD'), productionRoot: process.env.DND_REPO,
  productionRevision: process.env.DND_REPO ? spawnSync('git', ['-C', process.env.DND_REPO, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim() : null,
  before: fingerprints(), comparisons: [], actualDuel: null };
try {
  const { Battle, play, opening } = await import('../adapters/ts.mjs');
  const { Lean, Duel } = await import('./duel.mjs');
  const { compareCase } = await import('../compare.mjs');
  const { findingOf: currentFindingOf } = await import('./known.mjs');
  const sheets = { ...JSON.parse(fs.readFileSync('oracle/sheets.generated.json')),
    ...JSON.parse(fs.readFileSync('oracle/sheets.json')) };
  const sheetsFile = path.join(directory, 'sheets.json');
  fs.writeFileSync(sheetsFile, JSON.stringify(sheets));
  const cases = scenarios();
  for (const { name, testCase } of cases) write(`${name}.case.json`, testCase);
  async function compareActual(binary, label, fault = false) {
    const lean = new Lean(binary, sheetsFile);
    const reports = [];
    try {
      for (const { name, testCase } of cases) {
        const battle = new Battle(testCase), ts = { log: [opening(battle)] };
        for (const input of testCase.inputs) ts.log.push(play(battle, input));
        const model = await lean.ask(testCase);
        assert.equal(model.error, undefined, 'native setup must execute');
        checkScenario(name, ts.log);
        const result = compareCase(testCase, ts, model);
        if (fault && name === 'repeat-success') {
          assert.equal(result.status, 'DIFF');
          assert.equal(model.log[4].state.ask.kind, 'save');
          const ended = model.log[5].state;
          assert.ok(ended.creatures.fighter.effects.includes('prone'), 'actual model fault leaves independent Prone');
          assert.ok(!ended.creatures.fighter.effects.includes('incapacitated'));
          assert.equal(ended.creatures.warlock.concentrating, false);
        } else {
          checkScenario(name, model.log);
          assert.equal(result.status, 'ok', `${label}/${name}: ${result.text ?? result.error}`);
        }
        const report = { name, status: result.status, text: result.text, error: result.error, ts, lean: model };
        write(`${label}-${name}.json`, report); reports.push(report);
      }
    } finally { lean.stop(); }
    return reports.map(({ name, status, text, error }) => ({ name, status, text, error }));
  }
  receipt.phase = 'clean-battles';
  receipt.comparisons.push({ label: 'baseline', reports: await compareActual(baseline, 'baseline') });
  receipt.phase = 'fault-native-build';
  receipt.fault = buildIndependentProneFault(core, directory);
  receipt.phase = 'fault-battles';
  receipt.comparisons.push({ label: 'independent-prone', reports: await compareActual(receipt.fault.binary, 'independent-prone', true) });
  receipt.phase = 'actual-duel-classification';
  const setup = structuredClone(cases[0].testCase); delete setup.inputs;
  const lean = new Lean(receipt.fault.binary, sheetsFile);
  let duel, outcome;
  const nativeReturns = [], rawJudgements = [];
  const askNative = lean.ask.bind(lean);
  lean.ask = async testCase => {
    const actual = await askNative(testCase);
    nativeReturns.push({ testCase: structuredClone(testCase), actual: structuredClone(actual) });
    return actual;
  };
  try {
    duel = new Duel(lean, setup, {});
    const judge = duel.judge.bind(duel);
    duel.judge = async (inputs, command, log) => {
      const actual = await judge(inputs, command, log);
      const native = nativeReturns.at(-1);
      assert.deepEqual(native.testCase.inputs, inputs);
      rawJudgements.push({ command, testCase: native.testCase,
        ts: { log: structuredClone(log) }, lean: native.actual, verdict: actual });
      return actual;
    };
    assert.equal((await duel.open()).status, 'ok');
    for (const command of [['hideous-laughter fighter', 'd20 10 for=fighter.wis'], 'end'])
      assert.equal((await duel.step('warlock', command, () => { throw Error('unplanned question'); })).status, 'ok');
    outcome = await duel.step('fighter', 'end', battle => {
      assert.equal(battle.ask().kind, 'save'); assert.equal(battle.ask().by, 'fighter');
      return ['d20 15 for=fighter.wis'];
    });
    assert.equal(outcome.status, 'DIFF');
  } finally { lean.stop(); }
  const found = outcome.diffs.find(f => /^end: TS \[- X has prone\] Lean \[\]$/.test(f.sig));
  assert.ok(found, 'Duel must produce the original F82 signature from actual native rows');
  assert.match(found.context, /hideous-laughter/);
  // Execute the real classifier with its complete original109 predicates.
  const classifierSource = fs.readFileSync('oracle/fuzz/known.mjs');
  const initialRevision = '675d1389d386428a03621198afda38979198e1c4';
  const initialText = git('show', `${initialRevision}:formal/lean-battle-core/oracle/fuzz/known.json`);
  const initial = JSON.parse(initialText);
  assert.equal(initial.length, 109);
  assert.equal(initial[26].finding, 'F82');
  assert.equal(initial[26].on, 'hideous-laughter');
  assert.equal(initial[26].test, undefined);
  async function classifier(name, predicates) {
    const location = path.join(directory, name); fs.mkdirSync(location);
    fs.writeFileSync(path.join(location, 'known.mjs'), classifierSource);
    fs.writeFileSync(path.join(location, 'known.json'), JSON.stringify(predicates));
    return (await import(pathToFileURL(path.join(location, 'known.mjs')).href)).findingOf;
  }
  const beforeFindingOf = await classifier('classifier-before', initial);
  const afterFindingOf = await classifier('classifier-after', initial.filter((_, index) => index !== 26));
  assert.equal(beforeFindingOf(found), 'F82');
  assert.equal(afterFindingOf(found), undefined, 'the same actual fault becomes unclassified after exact predicate removal');
  const current = JSON.parse(fs.readFileSync('oracle/fuzz/known.json'));
  assert.equal(currentFindingOf(found), current.some(k => k.finding === 'F82') ? 'F82' : undefined);
  receipt.initialClassifier = { revision: initialRevision, entries: initial.length,
    gitBlob: git('rev-parse', `${initialRevision}:formal/lean-battle-core/oracle/fuzz/known.json`),
    predicateOrdinal: 27, predicate: initial[26],
    instantiatedJsonSha256: hash(path.join(directory, 'classifier-before/known.json')) };
  receipt.actualDuel = { outcome, capturedFault: found, rawJudgements, historicalRevision: initialRevision, initialPredicateOrdinal: 27,
    beforeFinding: beforeFindingOf(found), afterFinding: afterFindingOf(found) ?? null,
    currentFinding: currentFindingOf(found) ?? null, adoptedPrefixSteps: duel.steps };
  receipt.phase = 'final-input-identity';
  receipt.after = fingerprints(); assert.deepEqual(receipt.after, receipt.before);
  receipt.status = 'PASS';
} catch (error) {
  receipt.error = error.stack; throw error;
} finally {
  write('receipt.json', receipt); console.log(JSON.stringify({ status: receipt.status, phase: receipt.phase, directory }));
}
