import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { oldPilot, scenarios, exercise } from './test-support/phantasmal-dying-cases.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), formal = path.resolve(here, '../..');
for (const key of ['PHANTASMAL_EVIDENCE', 'ORACLE_ENGINE', 'PHANTASMAL_OLD_LEAN']) assert.ok(process.env[key], key);
const directory = process.env.PHANTASMAL_EVIDENCE; fs.mkdirSync(directory, { recursive: true });
const write = (name, value) => fs.writeFileSync(path.join(directory, name), JSON.stringify(value, null, 2) + '\n');
const hash = f => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const engine = path.resolve(process.env.ORACLE_ENGINE), old = path.resolve(process.env.PHANTASMAL_OLD_LEAN);
const candidate = process.env.ORACLE_LEAN && path.resolve(process.env.ORACLE_LEAN);
const revision = cwd => { const r = spawnSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8' }); assert.equal(r.status, 0); return r.stdout.trim(); };
let modelFiles = [];
if (candidate) {
  assert.ok(process.env.PHANTASMAL_MODEL_ROOT); assert.ok(process.env.DND_REPO);
  const modelFormal = path.join(process.env.PHANTASMAL_MODEL_ROOT, 'formal/lean-battle-core');
  modelFiles = ['Dnd.lean', 'oracle/OracleRun.lean', 'lakefile.toml', 'lean-toolchain',
    ...fs.readdirSync(path.join(modelFormal, 'Dnd'), { recursive: true }).filter(f => f.endsWith('.lean')).map(f => path.join('Dnd', f))]
    .map(f => path.join(modelFormal, f));
}
const recorderFile = path.join(here, 'test-support/phantasmal-dying-engine.mjs');
const files = [fileURLToPath(import.meta.url), path.join(here, 'test-support/phantasmal-dying-cases.mjs'), recorderFile,
  ...['sheets.json', 'sheets.generated.json', 'vocabulary.json', 'vocabulary.generated.json', 'adapters/ts.mjs', 'compare.mjs', 'fuzz/duel.mjs', 'fuzz/laws.mjs', 'fuzz/known.mjs', 'fuzz/known.json', 'fuzz/found/F85-phantasmal-killer.json'].map(f => path.join(formal, 'oracle', f)),
  ...modelFiles, engine, old, ...(candidate ? [candidate] : [])];
const hashes = () => Object.fromEntries(files.map(f => [f, hash(f)]));
const receipt = { purpose: 'Actual old Phantasmal Killer admission/fault only; no candidate qualification', node: process.version,
  engine, old, candidate, formalRevision: revision(formal),
  sourceRevision: process.env.DND_REPO && revision(process.env.DND_REPO),
  modelRevision: process.env.PHANTASMAL_MODEL_ROOT && revision(process.env.PHANTASMAL_MODEL_ROOT),
  before: hashes(), sdk: [], paired: [], mcpCalls: 0, mbtCampaigns: 0, finishedBattles: 0 };
process.env.PHANTASMAL_REAL_ENGINE = engine; process.env.ORACLE_ENGINE = recorderFile;
process.chdir(formal);
const { Lean, Duel } = await import('./duel.mjs');
const { Battle, play, opening } = await import('../adapters/ts.mjs');
const { compareCase } = await import('../compare.mjs');
const recorder = await import(pathToFileURL(recorderFile).href), { br } = recorder;
write('sheets.json', Object.assign({}, ...['sheets.generated.json', 'sheets.json'].map(f => JSON.parse(fs.readFileSync(path.join(formal, 'oracle', f))))));
const lean = new Lean(old, path.join(directory, 'sheets.json'));
const fresh = candidate && new Lean(candidate, path.join(directory, 'sheets.json'));
try {
  if (candidate) {
    receipt.purpose = 'Unstable dying Phantasmal Killer end consequences; complete combat profile with caster Reaction already spent';
    for (const scenario of scenarios) {
      const report = exercise(Battle, play, opening, br, scenario, true, () => recorder.transactionCalls);
      receipt.sdk.push(report); write('sdk.json', receipt.sdk);
      assert.equal(report.status, 'pass', report.name + ': ' + report.error?.message);
      const sdkRaw = { log: [report.opening, ...report.rows] }, raw = await fresh.ask(report.testCase);
      const comparison = compareCase(report.testCase, sdkRaw, raw);
      const openingComparison = compareCase({ roster: report.testCase.roster, inputs: [] }, { log: [report.opening] }, { log: [raw.log[0]] });
      const paired = { name: report.name, testCase: report.testCase, sdkRaw, raw, comparison, openingComparison };
      receipt.paired.push(paired); write('paired.json', receipt.paired);
      assert.equal(openingComparison.status, 'ok', 'full opening combat profiles must agree');
      assert.equal(comparison.status, 'ok', report.name + ': whole actual history must agree');
      for (const refusal of report.refusals) {
        const index = refusal.inputIndex; assert.equal(raw.log[index + 1].result, 'rejected');
        assert.deepEqual(raw.log[index + 1].state, raw.log[index].state, 'native refusal preserves complete public state');
      }
      paired.nativeRefusalsWithPublicStatePreserved = report.refusals.length;
      paired.oldRaw = await lean.ask(report.testCase);
      paired.oldComparison = compareCase(report.testCase, sdkRaw, paired.oldRaw);
      if (['natural20-command', 'living-failed-end', 'ended-concentration'].includes(scenario)) {
        assert.equal(paired.oldComparison.status, 'ok', 'ordinary living/revived/ended controls must retain old behavior');
      } else {
        assert.equal(paired.oldComparison.status, 'DIFF', 'immutable old model must expose a reached end-scheduler fault');
        const at = report.deathAnswerInputIndex + 1;
        assert.equal(sdkRaw.log[at].state.ask.kind, 'save');
        assert.equal(sdkRaw.log[at].state.ask.ability, 'wis');
        assert.equal(paired.oldRaw.log[at].state.ask.kind, 'command');
        paired.oldFirstWrongFrontier = { inputIndex: report.deathAnswerInputIndex, sdk: sdkRaw.log[at], old: paired.oldRaw.log[at] };
      }
      write('paired.json', receipt.paired);
    }
    const testCase = JSON.parse(fs.readFileSync(path.join(formal, 'oracle/fuzz/found/F85-phantasmal-killer.json')));
    const battle = new Battle(testCase), start = opening(battle), rows = testCase.inputs.map(input => play(battle, input));
    assert.ok(rows.every(row => row.result === 'accepted'), 'unchanged saved F85 must actually execute');
    const raw = await fresh.ask(testCase);
    receipt.legacyRegression = { testCase, sdkRaw: { log: [start, ...rows] }, raw,
      completeCombatSpellProfileClaim: false, comparison: compareCase(testCase, { log: [start, ...rows] }, raw) };
    assert.equal(receipt.legacyRegression.comparison.status, 'ok');
  }
  receipt.pilot = await oldPilot(Duel, lean, br); write('pilot.json', receipt.pilot);
  assert.equal(receipt.pilot.status, 'OLD_WITNESS_PASS', receipt.pilot.error?.message);
  receipt.status = candidate ? 'PASS' : 'OLD_WITNESS_PASS';
  if (candidate) receipt.counts = { primaryCaseHistories: scenarios.length, completeCombatProfileOpeningAgreements: scenarios.length,
    primaryWholeHistoryAgreements: receipt.paired.length, unchangedLegacySavedF85Regressions: 1,
    actualRefusalsWithFullSdkAndPublicNativeStatePreservedAndRetry: receipt.sdk.reduce((n, s) => n + s.refusals.length, 0),
    oldPositiveAgreements: receipt.paired.filter(p => p.oldComparison.status === 'ok').length,
    oldCaseSchedulerCounterexamples: receipt.paired.filter(p => p.oldComparison.status === 'DIFF').length,
    additionalActualOldDuelWitnesses: 1, classifierPredicatesQualifiedForRetirement: 0,
    stableTurnClaims: 0, cuttingWordsDamageSupportClaims: 0, reactionAvailablePkHistories: 0 };
} catch (error) { receipt.status = 'BLOCKED'; receipt.error = { message: error.message, stack: error.stack }; process.exitCode = 1;
} finally {
  lean.stop(); fresh?.stop(); receipt.after = hashes(); receipt.actualSdkTransactionCalls = recorder.transactionCalls;
  if (JSON.stringify(receipt.before) !== JSON.stringify(receipt.after)) { receipt.status = 'BLOCKED'; receipt.inputDrift = true; process.exitCode = 1; }
  write('receipt.json', receipt); console.log(JSON.stringify({ status: receipt.status, error: receipt.error?.message,
    counts: receipt.counts, opening: receipt.pilot?.opening, setup: receipt.pilot?.setupReached, fault: receipt.pilot?.oldFault?.sig }));
}
