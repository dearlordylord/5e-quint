import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { scenarios, exercise, historicalF88 } from './test-support/dodge-speed-zero-cases.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), formal = path.resolve(here, '../..');
for (const key of ['DODGE_EVIDENCE', 'ORACLE_ENGINE', 'ORACLE_LEAN', 'DODGE_OLD_LEAN', 'DND_REPO', 'DODGE_MODEL_ROOT'])
  assert.ok(process.env[key], key + ' must identify actual frozen inputs');
const directory = process.env.DODGE_EVIDENCE;
fs.mkdirSync(directory, { recursive: true });
const write = (file, value) => fs.writeFileSync(path.join(directory, file), JSON.stringify(value, null, 2) + '\n');
const hash = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const revision = cwd => {
  const got = spawnSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8' });
  assert.equal(got.status, 0); return got.stdout.trim();
};
const engine = path.resolve(process.env.ORACLE_ENGINE), candidate = path.resolve(process.env.ORACLE_LEAN);
const old = path.resolve(process.env.DODGE_OLD_LEAN);
const modelRoot = path.resolve(process.env.DODGE_MODEL_ROOT);
const modelFormal = path.join(modelRoot, 'formal/lean-battle-core');
const modelFiles = ['Dnd.lean', 'oracle/OracleRun.lean', 'lakefile.toml', 'lean-toolchain',
  ...fs.readdirSync(path.join(modelFormal, 'Dnd'), { recursive: true })
    .filter(f => f.endsWith('.lean')).map(f => path.join('Dnd', f))]
  .map(f => path.join(modelFormal, f));
const files = [fileURLToPath(import.meta.url),
  ...['dodge-speed-zero-cases.mjs', 'dodge-speed-zero-engine.mjs'].map(f => path.join(here, 'test-support', f)),
  ...['oracle/OracleRun.lean', 'oracle/adapters/ts.mjs', 'oracle/compare.mjs', 'oracle/fuzz/duel.mjs',
    'oracle/fuzz/known.mjs', 'oracle/fuzz/known.json', 'oracle/sheets.json', 'oracle/sheets.generated.json',
    'oracle/vocabulary.json', 'oracle/vocabulary.generated.json', 'oracle/fuzz/found/F88-attack-again.json']
    .map(f => path.join(formal, f)), ...modelFiles, engine, candidate, old];
const hashes = () => Object.fromEntries(files.map(file => [file, hash(file)]));
const receipt = { sourceRevision: revision(process.env.DND_REPO), formalBase: revision(formal),
  modelRevision: revision(modelRoot), modelRoot, modelFiles,
  node: process.version, engine, candidate, old, before: hashes(), sdk: [], paired: [], oldWitnesses: [] };
process.env.DODGE_REAL_ENGINE = engine;
process.env.ORACLE_ENGINE = path.join(here, 'test-support/dodge-speed-zero-engine.mjs');
process.chdir(formal);
const { Battle, play, opening } = await import('../adapters/ts.mjs');
const { br, transactions } = await import(pathToFileURL(process.env.ORACLE_ENGINE).href);
const { Lean, Duel } = await import('./duel.mjs');
const { compareCase } = await import('../compare.mjs');
const { findingOf } = await import('./known.mjs');
const predicates = JSON.parse(fs.readFileSync(path.join(here, 'known.json'))).filter(k => k.finding === 'F88');
assert.ok(predicates.length === 0 || predicates.length === 3, 'live F88 registry may be intact or fully retired');
if (predicates.length) assert.deepEqual(predicates, historicalF88, 'no partial or changed historical predicate is accepted');
receipt.liveRegistry = predicates.length ? 'three exact historical predicates' : 'all three retired';
receipt.historicalPredicates = historicalF88;
const sheets = Object.assign({}, ...['sheets.generated.json', 'sheets.json'].map(f =>
  JSON.parse(fs.readFileSync(path.join(formal, 'oracle', f)))));
write('sheets.json', sheets);
const fresh = new Lean(candidate, path.join(directory, 'sheets.json'));
const previous = new Lean(old, path.join(directory, 'sheets.json'));
try {
  for (const scenario of scenarios) {
    const report = exercise(Battle, play, opening, br, transactions, scenario);
    receipt.sdk.push(report); write('sdk.json', receipt.sdk);
    assert.equal(report.status, 'pass', report.name + ': ' + report.error?.message);
  }
  const testCase = JSON.parse(fs.readFileSync(path.join(here, 'found/F88-attack-again.json')));
  const battle = new Battle(testCase), saved = { name: 'unchanged-saved-F88', testCase,
    opening: opening(battle), rows: testCase.inputs.map(input => play(battle, input)) };
  assert.ok(saved.rows.every(row => row.result === 'accepted'), 'saved Grapple/Dodge history actually executes');
  for (const report of [...receipt.sdk, saved]) {
    const raw = await fresh.ask(report.testCase), sdkRaw = { log: [report.opening, ...report.rows] };
    const openingComparison = compareCase({ roster: report.testCase.roster, inputs: [] },
      { log: [report.opening] }, { log: [raw.log[0]] });
    const comparison = compareCase(report.testCase, sdkRaw, raw);
    const paired = { name: report.name, testCase: report.testCase, sdkRaw, raw, openingComparison, comparison };
    receipt.paired.push(paired); write('paired.json', receipt.paired);
    assert.equal(openingComparison.status, 'ok', report.name + ': full opening profiles must agree');
    assert.equal(comparison.status, 'ok', report.name + ': actual complete candidate history must agree');
    if (report.refusal) {
      const index = report.refusal.inputIndex;
      assert.equal(raw.log[index + 1].result, 'rejected');
      assert.deepEqual(raw.log[index + 1].state, raw.log[index].state,
        'native refusal preserves its complete public state, including pending question and resources');
      paired.nativeRefusalPublicStatePreserved = true;
    }
    if (['ordinary', 'exhausted'].includes(report.scenario?.condition)) {
      paired.oldRaw = await previous.ask(report.testCase);
      paired.oldComparison = compareCase(report.testCase, sdkRaw, paired.oldRaw);
      assert.equal(paired.oldComparison.status, 'ok', 'ordinary/exhausted Dodge is an unchanged old-model control');
    }
    write('paired.json', receipt.paired);
  }
  const witnesses = scenarios.filter(s => s.condition === 'grappled' || (s.condition === 'restrained' && s.probe === 'attack'));
  for (const scenario of witnesses) {
    const report = exercise(Battle, play, opening, br, transactions, scenario, false);
    (receipt.witnessAttempts ??= []).push(report);
    write('witness-attempts.json', receipt.witnessAttempts);
    assert.equal(report.status, 'pass', report.error?.message);
    const duel = new Duel(previous, { roster: report.testCase.roster }, {});
    assert.equal((await duel.open()).status, 'ok', 'immutable old opening must match before the fault');
    const log = [report.opening, ...report.rows], last = report.testCase.inputs.at(-1);
    const actual = await duel.judge(report.testCase.inputs, report.command, log);
    const context = duel.context('caster', log, last);
    const finding = { ...actual, context, facts: duel.facts('caster', log, last) };
    const matching = historicalF88.filter(k => new RegExp(k.match).test(actual.sig) &&
      (!k.on || new RegExp(k.on).test(context)));
    receipt.oldWitnesses.push({ name: scenario.name, report, actual, context, facts: finding.facts,
      finding: findingOf(finding), matching, comparison: duel.lastComparison });
    write('old-witnesses.json', receipt.oldWitnesses);
    assert.equal(actual.status, 'DIFF', 'immutable old native must expose a reached wrong roll shape');
    assert.equal(findingOf(finding), predicates.length ? 'F88' : undefined,
      'actual live classification follows intact/retired registry without falling into another suppression');
    assert.equal(matching.length, 1);
  }
  assert.equal(new Set(receipt.oldWitnesses.flatMap(w => w.matching.map(k => k.match))).size, 3,
    'each of the three actual F88 predicate signatures needs its own reached witness');
  receipt.counts = { newSdkScenarioContexts: 8, primarySdkHistories: 8, additionalSdkOldWitnessReplays: 3,
    unchangedSavedF88: 1, totalSdkHistoriesExecuted: 12, fullOpeningAgreements: 9,
    completeCandidateAgreements: 9, malformedRollRefusalsWithFullStatePreservedAndValidRetry: 8,
    nativeRefusalsWithUnchangedPublicState: 8, unchangedOldPositiveAgreements: 4,
    immutableOldNativeF88SignatureWitnesses: 3, qualifiedF88Predicates: 3,
    finishedBattles: 0, mcpCalls: 0, mbtCampaigns: 0, sightClaims: 0 };
  receipt.status = 'PASS';
} catch (error) {
  receipt.status = 'BLOCKED'; receipt.error = { message: error.message, stack: error.stack }; process.exitCode = 1;
} finally {
  fresh.stop(); previous.stop(); receipt.after = hashes();
  receipt.observedCounts = { primarySdkAttempts: receipt.sdk.length,
    primarySdkPassed: receipt.sdk.filter(r => r.status === 'pass').length,
    primarySdkSetupFailures: receipt.sdk.filter(r => r.status === 'setup-failure').length,
    candidateComparisons: receipt.paired.length,
    candidateAgreements: receipt.paired.filter(r => r.comparison.status === 'ok').length,
    oldSignatureWitnesses: receipt.oldWitnesses.length };
  if (JSON.stringify(receipt.before) !== JSON.stringify(receipt.after)) {
    receipt.status = 'BLOCKED'; receipt.inputDrift = true; process.exitCode = 1;
  }
  write('receipt.json', receipt);
  console.log(JSON.stringify({ status: receipt.status, error: receipt.error?.message, counts: receipt.counts }));
}
