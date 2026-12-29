import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { scenarios, exercise } from './test-support/concentration-restrained-cases.mjs';
import { createHash } from 'node:crypto';

// A reached diagnostic: BLOCKED/ISSUES exits nonzero and never means agreement.
// Run under the repository resource guard with ORACLE_ENGINE, ORACLE_LEAN,
// DND_REPO and CONCENTRATION_RESTRAINED_EVIDENCE pointing to frozen inputs.
const hash = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

const here = path.dirname(fileURLToPath(import.meta.url));
const recorder = path.join(here, 'test-support/concentration-restrained-engine.mjs');
const directory = process.env.CONCENTRATION_RESTRAINED_EVIDENCE;
assert.ok(directory, 'set CONCENTRATION_RESTRAINED_EVIDENCE to an evidence directory');
fs.mkdirSync(directory, { recursive: true });
const write = (name, value) => fs.writeFileSync(path.join(directory, name), JSON.stringify(value, null, 2) + '\n');

if (process.argv.includes('--child')) {
  const { Battle, play, opening } = await import('../adapters/ts.mjs');
  const { br, transactions } = await import(pathToFileURL(recorder).href);
  const reports = scenarios.map(s => exercise(Battle, play, opening, br, s, transactions));
  write(process.env.CONCENTRATION_RESTRAINED_LABEL + '.json', reports);
  console.log(JSON.stringify(reports.map(({ name, status, error, violations, firstSave }) =>
    ({ name, status, error: error?.message, violations, firstSave: firstSave?.question }))));
} else {
  assert.ok(process.env.ORACLE_ENGINE && process.env.ORACLE_LEAN && process.env.DND_REPO,
    'actual engine, native executable and immutable production source are required');
  const files = [fileURLToPath(import.meta.url), recorder,
    path.join(here, 'test-support/concentration-restrained-cases.mjs'),
    path.join(here, '../adapters/ts.mjs'), path.join(here, 'duel.mjs'), path.join(here, '../compare.mjs'),
    ...['sheets.json', 'sheets.generated.json', 'vocabulary.json', 'vocabulary.generated.json'].map(f => path.join(here, '..', f)),
    process.env.ORACLE_ENGINE, process.env.ORACLE_LEAN,
    path.join(process.env.DND_REPO, 'packages/battle-runtime/src/battle-reducer/interrupt-execution.ts')];
  const hashes = () => Object.fromEntries(files.map(f => [f, hash(f)]));
  const receipt = { sourceRevision: spawnSync('git', ['-C', process.env.DND_REPO, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim(),
    formalRevision: spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim(), node: process.version,
    engine: process.env.ORACLE_ENGINE, native: process.env.ORACLE_LEAN, before: hashes() };
  const run = (label, engine) => {
    const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--child'], {
      env: { ...process.env, ORACLE_ENGINE: recorder, CONCENTRATION_RESTRAINED_REAL_ENGINE: engine,
        CONCENTRATION_RESTRAINED_LABEL: label }, encoding: 'utf8', timeout: 120_000, maxBuffer: 32 * 1024 * 1024 });
    fs.writeFileSync(path.join(directory, label + '.stdout'), child.stdout ?? '');
    fs.writeFileSync(path.join(directory, label + '.stderr'), child.stderr ?? '');
    assert.equal(child.status, 0, `${label} child failed: ${child.stderr}`);
    return JSON.parse(fs.readFileSync(path.join(directory, label + '.json')));
  };
  try {
    receipt.baseline = run('baseline', receipt.engine);
    assert.ok(receipt.baseline.every(r => r.setupReached), 'all actual prepared Entangle setup gates must pass');
    for (const report of receipt.baseline.filter(r => r.scenario.otherCaster || r.scenario.preserve))
      assert.equal(report.status, 'pass', report.name + ': SDK preservation control must pass');
    for (const report of receipt.baseline.filter(r => r.completionReached))
      assert.ok(report.checks.some(c => c.name === 'final effects and source concentration'),
        report.name + ': final effects must pass independently of the first-save result');
    receipt.blockedWindows = receipt.baseline.filter(r => r.scenario.reaction && !r.windowReached).map(r => ({ name: r.name, issue: 'https://github.com/dearlordylord/5e-quint/issues/1240', error: r.error }));
    // The native driver resolves its vocabulary relative to the formal project.
    process.chdir(path.join(here, '../..'));
    const { Lean } = await import('./duel.mjs');
    const { compareCase } = await import('../compare.mjs');
    const effectNames = { ...JSON.parse(fs.readFileSync(path.join(here, '../vocabulary.generated.json'))),
      ...JSON.parse(fs.readFileSync(path.join(here, '../vocabulary.json'))).leanEffects };
    const names = creature => creature.effects.flatMap(effect => typeof effect === 'number' ? effectNames[effect] ?? [effect] : [effect]);
    const sheets = Object.assign({}, ...['sheets.generated.json', 'sheets.json'].map(f => JSON.parse(fs.readFileSync(path.join(here, '..', f)))));
    const sheetFile = path.join(directory, 'sheets.json'); write('sheets.json', sheets);
    const lean = new Lean(receipt.native, sheetFile);
    receipt.nativeReports = [];
    try {
      receipt.openingGates = [];
      for (const report of receipt.baseline) {
        const testCase = { roster: report.replay.roster, inputs: [] };
        const raw = await lean.ask(testCase);
        const comparison = compareCase(testCase, { log: [report.opening] }, raw);
        receipt.openingGates.push({ name: report.name, raw, comparison });
        assert.equal(comparison.status, 'ok', report.name + ': actual full opening profiles must agree before pairing');
      }
      for (const report of receipt.baseline.filter(r => r.completionReached)) {
        const testCase = structuredClone(report.replay);
        const saveIndex = report.steps.findIndex(s => s.stage === 'replacement-save');
        const nativeReport = { name: report.name, identicalInputs: true };
        receipt.nativeReports.push(nativeReport);
        if (saveIndex >= 0) {
          nativeReport.prefix = await lean.ask({ ...testCase, inputs: testCase.inputs.slice(0, saveIndex) });
          const frontier = nativeReport.prefix.log.at(-1)?.state.ask;
          assert.equal(frontier?.kind, 'save', report.name + ': native must actually reach replacement save');
          assert.equal(frontier.by, 'target'); assert.equal(frontier.ability, 'dex');
          assert.equal(frontier.mode, report.scenario.otherCaster ? 'disadvantage' : 'normal');
          const targetEffects = names(nativeReport.prefix.log.at(-1).state.creatures.target);
          assert.equal(targetEffects.includes('entangle'), Boolean(report.scenario.otherCaster));
          assert.equal(targetEffects.includes('restrained'), Boolean(report.scenario.otherCaster));
          const input = 'd20 1' + (frontier.mode === 'normal' ? '' : ' 1');
          nativeReport.identicalInputs = input === testCase.inputs[saveIndex];
          testCase.inputs[saveIndex] = input;
        }
        nativeReport.case = testCase;
        nativeReport.raw = await lean.ask(testCase);
        assert.equal(nativeReport.raw.error, undefined, report.name + ': native setup must execute');
        assert.equal(nativeReport.raw.log.length, testCase.inputs.length + 1);
        assert.ok(nativeReport.raw.log.slice(1).every(r => r.result === 'accepted'), report.name + ': native commands must be accepted');
        const final = nativeReport.raw.log.at(-1).state;
        assert.equal(final.ask.kind, 'command');
        assert.equal(names(final.creatures.target).includes('restrained'), Boolean(report.scenario.otherCaster || report.scenario.preserve));
        assert.equal(names(final.creatures.target).includes('entangle'), Boolean(report.scenario.otherCaster || report.scenario.preserve));
        assert.equal(names(final.creatures.target).includes('faerie-fire'), !report.scenario.preserve && report.scenario.reaction !== 'countered');
        assert.equal(final.creatures.caster.concentrating, report.scenario.reaction !== 'countered');
        assert.equal(final.creatures.caster.slots[0],
          report.scenario.otherCaster || report.scenario.preserve || report.scenario.reaction === 'countered' ? 1 : 0);
        if (report.scenario.otherCaster) {
          assert.equal(final.creatures.other.concentrating, true);
          assert.equal(final.creatures.other.slots[0], 1);
        }
        if (report.scenario.reaction) {
          const used = report.scenario.reaction !== 'decline';
          assert.equal(final.creatures.reactor.slots[2], used ? 1 : 2);
          assert.equal(final.creatures.reactor.reaction, !used);
        }
        nativeReport.comparison = nativeReport.identicalInputs
          ? compareCase(testCase, { log: [report.opening, ...report.steps.map(({ live, stage, roll, ...row }) => row)] }, nativeReport.raw)
          : { status: 'different-actual-save-arity', issue: 'https://github.com/dearlordylord/5e-quint/issues/1454' };
        if (nativeReport.identicalInputs)
          assert.equal(nativeReport.comparison.status, 'ok', report.name + ': identical-input history must agree');
      }
      receipt.nativeBlockedWindowProbes = [];
      for (const report of receipt.baseline.filter(r => r.scenario.reaction && !r.windowReached)) {
        const raw = await lean.ask({ roster: report.replay.roster, inputs: ['entangle target'] });
        receipt.nativeBlockedWindowProbes.push({ name: report.name, raw });
        assert.equal(raw.log.at(-1)?.state.ask.kind, 'reaction');
        assert.ok(raw.log.at(-1).state.ask.options.includes('counterspell'));
      }
    } finally { lean.stop(); }
    receipt.counts = { actualPreparedSetups: receipt.baseline.filter(r => r.setupReached).length,
      matchedOpeningProfiles: receipt.openingGates.filter(r => r.comparison.status === 'ok').length,
      sdkFirstReplacementSaves: receipt.baseline.filter(r => r.firstSaveReached).length,
      sdkCompletedCastConsequences: receipt.baseline.filter(r => r.completionReached).length,
      sdkExpectedFirstSaveViolations: receipt.baseline.flatMap(r => r.violations).filter(v => v.name === 'first replacement save uses surviving conditions').length,
      sdkFinalEffectChecksPassed: receipt.baseline.flatMap(r => r.checks).filter(c => c.name === 'final effects and source concentration').length,
      blockedIntendedCounterspellHistories: receipt.blockedWindows.length,
      nativeCompletedHistories: receipt.nativeReports.length,
      nativeActualCounterspellOffers: receipt.nativeBlockedWindowProbes.length,
      wholeHistoryAgreements: receipt.nativeReports.filter(r => r.comparison?.status === 'ok').length,
      newReachedFaultControls: 0, finishedBattles: 0, mcpCalls: 0 };
    receipt.negativeControlQualified = false;
    receipt.negativeControlBlocker = 'The existing retained-Concentration fault requires the missing actual Counterspell window (#1240). No fault reach or new fault qualification is claimed.';
    receipt.status = receipt.blockedWindows.length ? 'BLOCKED'
      : receipt.baseline.every(r => r.status === 'pass') ? 'PASS' : 'ISSUES';
    if (receipt.status !== 'PASS') process.exitCode = 1;
  } catch (error) { receipt.status = 'BLOCKED'; receipt.error = { message: error.message, stack: error.stack }; process.exitCode = 1; }
  finally {
    receipt.after = hashes();
    if (JSON.stringify(receipt.before) !== JSON.stringify(receipt.after)) { receipt.status = 'BLOCKED'; receipt.inputDrift = true; process.exitCode = 1; }
    write('receipt.json', receipt);
    console.log(JSON.stringify({ status: receipt.status, error: receipt.error?.message,
      baseline: receipt.baseline?.map(r => ({ name: r.name, status: r.status, error: r.error?.message })) }));
  }
}
