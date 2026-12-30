import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { exercise, scenarios, historicalHeroism } from './test-support/heroism-dying-cases.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), formal = path.resolve(here, '../..');
for (const key of ['HEROISM_EVIDENCE', 'ORACLE_ENGINE', 'HEROISM_OLD_LEAN', 'ORACLE_LEAN', 'HEROISM_MODEL_ROOT', 'DND_REPO']) assert.ok(process.env[key], key);
const directory = process.env.HEROISM_EVIDENCE; fs.mkdirSync(directory, { recursive: true });
const write = (file, value) => fs.writeFileSync(path.join(directory, file), JSON.stringify(value, null, 2) + '\n');
const hash = p => createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const engine = path.resolve(process.env.ORACLE_ENGINE), old = path.resolve(process.env.HEROISM_OLD_LEAN);
const revision = cwd => { const r = spawnSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8' }); assert.equal(r.status, 0); return r.stdout.trim(); };
const candidate = path.resolve(process.env.ORACLE_LEAN), modelFormal = path.join(process.env.HEROISM_MODEL_ROOT, 'formal/lean-battle-core');
const modelFiles = ['Dnd.lean', 'oracle/OracleRun.lean', 'lakefile.toml', 'lean-toolchain',
  ...fs.readdirSync(path.join(modelFormal, 'Dnd'), { recursive: true }).filter(f => f.endsWith('.lean')).map(f => path.join('Dnd', f))]
  .map(f => path.join(modelFormal, f));
const files = [fileURLToPath(import.meta.url), ...['heroism-dying-cases.mjs', 'heroism-dying-engine.mjs'].map(f => path.join(here, 'test-support', f)),
  ...['adapters/ts.mjs', 'compare.mjs', 'fuzz/duel.mjs', 'fuzz/known.mjs', 'fuzz/known.json', 'sheets.json', 'sheets.generated.json', 'vocabulary.json', 'vocabulary.generated.json', 'cases/heroism-dying-start.json'].map(f => path.join(formal, 'oracle', f)), ...modelFiles, engine, old, candidate];
const hashes = () => Object.fromEntries(files.map(f => [f, hash(f)]));
const receipt = { purpose: 'Heroism start consequences on a dying bearer; no end-turn scheduler claim',
  sourceRevision: revision(process.env.DND_REPO), formalRevision: revision(formal), modelRevision: revision(process.env.HEROISM_MODEL_ROOT),
  node: process.version, engine, old, candidate, before: hashes(), sdk: [], paired: [], frontierNegatives: [], finishedBattles: 0, mcpCalls: 0, mbtCampaigns: 0 };
process.env.HEROISM_REAL_ENGINE = engine; process.env.ORACLE_ENGINE = path.join(here, 'test-support/heroism-dying-engine.mjs');
process.chdir(formal);
const { Battle, play, opening } = await import('../adapters/ts.mjs');
const { br, transactions } = await import(pathToFileURL(process.env.ORACLE_ENGINE).href);
const { Lean, Duel } = await import('./duel.mjs');
const { compareCase } = await import('../compare.mjs');
const { findingOf } = await import('./known.mjs');
const active = JSON.parse(fs.readFileSync(path.join(here, 'known.json'))).filter(k => k.finding === 'F85' &&
  (k.match === historicalHeroism.match || k.on === historicalHeroism.on || k.why === historicalHeroism.why));
assert.ok(active.length === 0 || active.length === 1);
if (active.length) assert.deepEqual(active[0], historicalHeroism);
receipt.historicalHeroism = historicalHeroism; receipt.liveHeroismPredicate = active.length ? 'exact historical entry' : 'retired';
write('sheets.json', Object.assign({}, ...['sheets.generated.json', 'sheets.json'].map(f => JSON.parse(fs.readFileSync(path.join(formal, 'oracle', f))))));
const previous = new Lean(old, path.join(directory, 'sheets.json'));
const fresh = new Lean(candidate, path.join(directory, 'sheets.json'));
try {
  for (const scenario of scenarios) {
    const report = exercise(Battle, play, opening, br, transactions, scenario);
    receipt.sdk.push(report); write('sdk.json', receipt.sdk);
    assert.equal(report.status, 'pass', report.name + ': ' + report.error?.message);
    const sdkRaw = { log: [report.opening, ...report.rows] }, raw = await fresh.ask(report.testCase);
    const comparison = compareCase(report.testCase, sdkRaw, raw);
    const openingComparison = compareCase({ roster: report.testCase.roster, inputs: [] }, { log: [report.opening] }, { log: [raw.log[0]] });
    const paired = { name: report.name, testCase: report.testCase, sdkRaw, raw, comparison, openingComparison };
    receipt.paired.push(paired); write('paired.json', receipt.paired);
    assert.equal(openingComparison.status, 'ok', 'full opening profiles must agree');
    assert.equal(comparison.status, 'ok', report.name + ': full actual command history must agree');
    for (const refusal of report.refusals) {
      const index = refusal.inputIndex; assert.equal(raw.log[index + 1].result, 'rejected');
      assert.deepEqual(raw.log[index + 1].state, raw.log[index].state, 'native refusal preserves full public state');
    }
    paired.nativeRefusalsWithPublicStatePreserved = report.refusals.length;
    if (['living-heroism', 'dying-no-heroism', 'dying-concentration-ended', 'revived-natural20'].includes(scenario)) {
      paired.oldRaw = await previous.ask(report.testCase);
      paired.oldComparison = compareCase(report.testCase, sdkRaw, paired.oldRaw);
      assert.equal(paired.oldComparison.status, 'ok', 'living/absent/ended/revival controls must already agree in old model');
    }
    write('paired.json', receipt.paired);
  }
  for (const command of ['attack hostile', 'opportunity-attack']) {
    // Fresh real histories retain deliberate invalid commands separately from
    // complete-agreement credit. They test a pending frontier, not life alone.
    const report = exercise(Battle, play, opening, br, transactions, 'dying-heroism', true, command);
    assert.equal(report.status, 'pass', report.error?.message);
    const raw = await fresh.ask(report.testCase), sdkRaw = { log: [report.opening, ...report.rows] };
    const comparison = compareCase(report.testCase, sdkRaw, raw), refusal = report.refusals[0], index = refusal.inputIndex;
    const trial = { command, report, raw, comparison, wholeAgreementCredit: 0,
      meaning: 'Unsolicited command refused while Death Save is pending; not a life-policy exclusion proof' };
    receipt.frontierNegatives.push(trial); write('frontier-negatives.json', receipt.frontierNegatives);
    assert.equal(raw.log[index + 1].result, 'rejected'); assert.equal(raw.log[index + 1].raw, 'unexpectedInput');
    assert.deepEqual(raw.log[index + 1].state, raw.log[index].state);
    const primary = receipt.paired.find(p => p.name === 'dying-heroism');
    assert.deepEqual(raw.log.at(-1).state, primary.raw.log.at(-1).state, 'native valid recovery equals actual primary final state');
    assert.deepEqual(sdkRaw.log.at(-1).state, primary.sdkRaw.log.at(-1).state, 'SDK valid recovery equals actual primary final state');
    if (command === 'attack hostile') {
      assert.equal(comparison.status, 'DIFF');
      assert.deepEqual(comparison.verdict.ts, ['the case is stuck']);
      assert.deepEqual(comparison.verdict.lean, ['both wait for an answer']);
    } else assert.equal(comparison.status, 'ok');
  }
  const report = exercise(Battle, play, opening, br, transactions, 'dying-heroism', false);
  receipt.oldWitnessSdk = report;
  assert.equal(report.status, 'pass', report.error?.message);
  assert.deepEqual(report.testCase, JSON.parse(fs.readFileSync(path.join(formal, 'oracle/cases/heroism-dying-start.json'))),
    'canonical saved case is the exact actually admitted minimal history');
  const duel = new Duel(previous, { roster: report.testCase.roster }, {});
  receipt.opening = await duel.open(); assert.equal(receipt.opening.status, 'ok', 'complete actual opening profiles must match');
  const log = [report.opening, ...report.rows], last = report.testCase.inputs.at(-1);
  receipt.actual = await duel.judge(report.testCase.inputs, 'end', log);
  receipt.comparison = duel.lastComparison;
  receipt.context = duel.context('hostile', log, last);
  receipt.facts = duel.facts('hostile', log, last);
  receipt.finding = findingOf({ ...receipt.actual, context: receipt.context, facts: receipt.facts });
  const beforeEnd = { ...report.testCase, inputs: report.testCase.inputs.slice(0, -1) };
  receipt.prefix = compareCase(beforeEnd, { log: log.slice(0, -1) }, await previous.ask(beforeEnd));
  assert.equal(receipt.prefix.status, 'ok', 'actual cast and downing agree before Heroism starts');
  assert.equal(receipt.actual.status, 'DIFF');
  assert.ok(new RegExp(historicalHeroism.match).test(receipt.actual.sig)); assert.ok(new RegExp(historicalHeroism.on).test(receipt.context));
  assert.equal(receipt.finding, active.length ? 'F85' : undefined, 'retired fault must not fall into another suppression');
  assert.equal(receipt.comparison.lean.log.at(-1).state.creatures.fighter.tempHp, 0);
  assert.equal(receipt.comparison.ts.log.at(-1).state.creatures.fighter.tempHp, 3);
  const caseFile = path.join(formal, 'oracle/cases/heroism-dying-start.json');
  const command = [path.join(formal, 'oracle/adapters/ts.mjs'), engine, caseFile];
  const ordinary = spawnSync(process.execPath, command, { cwd: formal, env: { ...process.env, ORACLE_ENGINE: engine }, encoding: 'utf8' });
  assert.equal(ordinary.status, 0);
  const sdkRaw = JSON.parse(ordinary.stdout), raw = await fresh.ask(report.testCase);
  receipt.canonicalPlainAdapter = { command: [process.execPath, ...command], exit: ordinary.status,
    sdkRaw, raw, comparison: compareCase(report.testCase, sdkRaw, raw) };
  assert.equal(receipt.canonicalPlainAdapter.comparison.status, 'ok', 'ordinary adapter and native execute the exact minimal saved case');
  receipt.counts = { primarySdkHistories: scenarios.length, canonicalOldWitnessSdkReplays: 1,
    completeCandidateAgreements: receipt.paired.length, fullOpeningAgreements: receipt.paired.length,
    actualRefusalsWithFullStatePreservedAndValidRetry: receipt.sdk.reduce((n, s) => n + s.refusals.length, 0),
    separateActionReactionFrontierControls: receipt.frontierNegatives.length,
    separateFrontierControlAgreementCredit: 0,
    separateComparatorStuckDiagnostics: receipt.frontierNegatives.filter(t => t.comparison.status === 'DIFF').length,
    canonicalPlainAdapterAgreements: 1,
    totalSdkHistoriesExecuted: scenarios.length + receipt.frontierNegatives.length + 2,
    oldPositiveAgreements: receipt.paired.filter(p => p.oldComparison?.status === 'ok').length,
    actualOldHeroismFaultWitnesses: 1, qualifiedHistoricalHeroismPredicates: 1,
    phantasmalKillerSchedulerHistories: 0, stableCreatureTurnClaims: 0 };
  receipt.status = 'PASS';
} catch (error) {
  receipt.status = 'BLOCKED'; receipt.error = { message: error.message, stack: error.stack }; process.exitCode = 1;
} finally {
  previous.stop(); fresh.stop(); receipt.after = hashes();
  if (JSON.stringify(receipt.before) !== JSON.stringify(receipt.after)) { receipt.status = 'BLOCKED'; receipt.inputDrift = true; process.exitCode = 1; }
  write('receipt.json', receipt); console.log(JSON.stringify({ status: receipt.status, error: receipt.error?.message,
    counts: receipt.counts, opening: receipt.opening?.status, prefix: receipt.prefix?.status, actual: receipt.actual?.sig, finding: receipt.finding }));
}
