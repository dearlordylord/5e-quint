import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { scenarios, setup, negatives, additionalControls } from './test-support/horde-routing-cases.mjs';

assert.equal(process.env.HORDE_QUALIFY, '1', 'explicitly request real two-engine checks');
assert.ok(process.env.ORACLE_ENGINE && process.env.ORACLE_LEAN && process.env.HORDE_OLD_LEAN);
const core = fileURLToPath(new URL('../../', import.meta.url));
process.chdir(core);
const repo = path.resolve(core, '../..');
assert.equal(spawnSync('bash', [path.join(repo, 'scripts/assert-resource-lock.sh'), 'broad']).status, 0);
const directory = process.env.HORDE_EVIDENCE_DIR ?? fs.mkdtempSync(path.join(os.tmpdir(), 'horde-routing-'));
fs.mkdirSync(directory, { recursive: true });
const write = (name, value) => fs.writeFileSync(path.join(directory, name), JSON.stringify(value, null, 2) + '\n');
const hash = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const realEngine = path.resolve(process.env.ORACLE_ENGINE);
process.env.HORDE_REAL_ENGINE = realEngine;
process.env.ORACLE_ENGINE = fileURLToPath(new URL('./test-support/horde-routing-engine.mjs', import.meta.url));
const files = [fileURLToPath(import.meta.url), process.env.ORACLE_ENGINE,
  fileURLToPath(new URL('./test-support/horde-routing-cases.mjs', import.meta.url)),
  'oracle/HordeRoutingProbe.lean', 'oracle/OracleRun.lean', 'oracle/adapters/ts.mjs',
  'oracle/fuzz/duel.mjs', 'oracle/compare.mjs', 'oracle/sheets.generated.json',
  'oracle/sheets.json', 'oracle/vocabulary.json', 'oracle/vocabulary.generated.json',
  'Dnd/Content/RangerHuntersPrey.lean', 'tools/port/kinds/feature_hunter.py',
  'oracle/cases/port-colossus-slayer.json',
  realEngine, process.env.ORACLE_LEAN, process.env.HORDE_OLD_LEAN];
const fingerprints = () => Object.fromEntries(files.map(file => [file, hash(file)]));
const receipt = { status: 'BLOCKED', phase: 'setup', node: process.version,
  formalRevision: spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim(),
  productionRevision: process.env.DND_REPO ? spawnSync('git', ['-C', process.env.DND_REPO, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim() : null,
  before: fingerprints(), positives: [], frontierDiagnostics: [], controls: [], gaps: [], old: [] };
try {
  const { Battle, play, opening } = await import('../adapters/ts.mjs');
  const { transactions } = await import('./test-support/horde-routing-engine.mjs');
  const { Lean } = await import('./duel.mjs');
  const { compareCase } = await import('../compare.mjs');
  const sheetsFile = path.join(directory, 'sheets.json');
  write('sheets.json', { ...JSON.parse(fs.readFileSync('oracle/sheets.generated.json')),
    ...JSON.parse(fs.readFileSync('oracle/sheets.json')) });
  const lean = new Lean(process.env.ORACLE_LEAN, sheetsFile);
  const old = new Lean(process.env.HORDE_OLD_LEAN, sheetsFile);
  const all = scenarios();
  for (const original of all.slice(0, 4)) {
    const inputs = original.inputs;
    all.push({ ...original, name: original.name + '-block', testCase: { ...original.testCase,
      inputs: original.name.startsWith('miss') ? [inputs[0], inputs.slice(1).flat()] : [inputs.flat()] } });
  }
  const cases = all.map(s => s.testCase), probes = [];
  const tsRun = testCase => {
    const start = transactions.length, battle = new Battle(testCase), log = [opening(battle)], questions = [];
    for (const input of testCase.inputs) {
      log.push(play(battle, input));
      if (battle.pending) questions.push({ afterInput: log.length - 1, ask: battle.ask(),
        hole: structuredClone(battle.hole), frontier: structuredClone(battle.pending.frontier) });
    }
    return { log, questions, transactions: transactions.slice(start) };
  };
  receipt.phase = 'actual-engine-comparisons';
  try {
    for (const scenario of all) {
      const ts = tsRun(scenario.testCase), model = await lean.ask(scenario.testCase), prior = await old.ask(scenario.testCase);
      const comparison = compareCase(scenario.testCase, ts, model);
      const report = { name: scenario.name, testCase: scenario.testCase, ts, lean: model, comparison, old: prior };
      write(scenario.name + '.json', report);
      assert.equal(model.error, undefined, 'native setup is not a battle result');
      for (const log of [ts.log, model.log]) {
        assert.ok(log.slice(1).every(row => row.result === 'accepted'), scenario.name);
        assert.equal(log.at(-1).state.ask.kind, 'command');
        const hp = id => log.at(-1).state.creatures[id].hp;
        if (scenario.name.startsWith('hit')) {
          assert.equal(hp('hillgiant'), 101);
          assert.equal(hp('wizard'), scenario.name.includes('use') ? 17 : 20);
        } else if (scenario.name.startsWith('miss') || scenario.name.startsWith('seed3755')) {
          assert.equal(hp('adultgreendragon'), 207);
          assert.equal(hp('warlock'), scenario.name.includes('decline') ? 10 : 7);
        } else if (scenario.name === 'seed9-remaining') assert.equal(hp('hillgiant'), 95);
        else { assert.equal(hp('warlockb'), 60); assert.equal(hp('warlock'), 91); }
        assert.equal(log.at(-1).state.action, 0);
        assert.equal(log.at(-1).state.attacks, scenario.name === 'seed9-remaining' ? 0 : 1);
      }
      if (['hit-use', 'miss-use'].includes(scenario.name)) {
        // Existing adapter observation issue: the actual follow-up roll targets
        // the second creature, but ask() labels the primary creature instead.
        assert.equal(comparison.status, 'DIFF');
        assert.match(comparison.text, /asks: attack-roll by ranger against/);
        receipt.gaps.push({ name: scenario.name, owner: 'TS adapter follow-up attack-roll target label', text: comparison.text });
      } else assert.equal(comparison.status, 'ok', comparison.text);
      (scenario.name.endsWith('-block') || scenario.name.startsWith('seed')
        ? receipt.positives : receipt.frontierDiagnostics).push({ name: scenario.name, status: comparison.status });
      receipt.old.push({ name: scenario.name, lastResult: prior.log.at(-1).result, comparison: compareCase(scenario.testCase, ts, prior).status });
      if (['seed9-remaining', 'seed3755-completed'].includes(scenario.name))
        assert.equal(prior.log.at(-1).result, 'rejected', 'old native must detect the real unchanged reproducer');
    }
    // The unchanged discarded trial now reaches its real post-damage question.
    // Keep that DIFF separate from the explicitly completed block above.
    const exact = structuredClone(all.find(s => s.name === 'seed3755-completed').testCase);
    exact.inputs[1].pop();
    const exactTS = tsRun(exact), exactModel = await lean.ask(exact), exactOld = await old.ask(exact);
    const exactComparison = compareCase(exact, exactTS, exactModel);
    write('seed3755-exact.json', { testCase: exact, ts: exactTS, lean: exactModel, old: exactOld, comparison: exactComparison });
    assert.equal(exactOld.log.at(-1).result, 'rejected');
    assert.equal(exactModel.log.at(-1).result, 'accepted');
    assert.equal(exactModel.log.at(-1).state.creatures.warlock.hp, 7);
    assert.equal(exactModel.log.at(-1).state.ask.kind, 'reaction');
    assert.deepEqual(exactModel.log.at(-1).state.ask.options, ['hellish-rebuke']);
    assert.equal(exactTS.log.at(-1).state.ask.kind, 'command');
    assert.equal(exactComparison.status, 'DIFF');
    receipt.frontierDiagnostics.push({ name: 'seed3755-exact', status: exactComparison.status, text: exactComparison.text });
    receipt.gaps.push({ name: 'seed3755-exact', owner: 'existing Hellish Rebuke question/automatic-decline boundary', text: exactComparison.text });
    // Strict routing controls. The last two target controls expose a separate
    // pre-existing caller-fact/model contract gap; record it, never turn it green.
    for (const invalid of negatives) {
      const testCase = { ...setup(9), inputs: ['attack hillgiant', 'd20 20', 'dice 3 4', invalid, 'decline hunters-prey.horde'] };
      const ts = tsRun(testCase), model = await lean.ask(testCase), prior = await old.ask(testCase);
      const gap = ['hunters-prey.horde', 'hunters-prey.horde @hillgiant:near-horde-breaker'].includes(invalid);
      const report = { invalid, testCase, ts, lean: model, old: prior, targetContractGap: gap };
      write('control-' + receipt.controls.length + '.json', report);
      cases.push(testCase); probes.push({ caseIndex: cases.length - 1, invalid, gap, index:3, offered:'horde' });
      assert.equal(model.error, undefined);
      if (!gap) {
        assert.equal(model.log[4].result, 'rejected');
        assert.deepEqual(model.log[4].state, model.log[3].state);
        assert.equal(model.log[5].result, 'accepted');
        assert.equal(model.log[5].state.ask.kind, 'command');
      }
      if (gap || ts.log[4].result !== 'rejected') receipt.gaps.push({ invalid, owner: gap ? 'formal target contract' : 'TS adapter named-decline validation',
        native: model.log[4].result, ts: ts.log[4].result });
      receipt.controls.push({ invalid, native: model.log[4].result, ts: ts.log[4].result });
    }
    for (const control of additionalControls()) {
      const ts = tsRun(control.testCase), model = await lean.ask(control.testCase);
      write(control.name + '.json', { ...control, ts, lean: model });
      const at = control.index + 1;
      assert.equal(model.error, undefined);
      assert.equal(model.log[at].result, 'rejected');
      assert.deepEqual(model.log[at].state, model.log[at - 1].state);
      assert.equal(model.log[at + 1].result, 'accepted');
      assert.equal(model.log.at(-1).state.ask.kind, 'command');
      cases.push(control.testCase);
      probes.push({ caseIndex: cases.length - 1, index:control.index,
        offered:control.name.startsWith('slayer') ? 'slayer' : null });
      if (ts.log[at].result !== 'rejected') receipt.gaps.push({ name:control.name,
        owner:'TS adapter named-decline validation', native:model.log[at].result, ts:ts.log[at].result });
      receipt.controls.push({ name:control.name, native:model.log[at].result, ts:ts.log[at].result });
    }
  } finally { lean.stop(); old.stop(); }
  write('native-cases.json', cases);
  const nativeOutput = path.join(directory, 'native-state.json');
  const native = spawnSync('lake', ['env', 'lean', 'oracle/HordeRoutingProbe.lean'], { encoding: 'utf8',
    env: { ...process.env, HORDE_NATIVE_CASES: path.join(directory, 'native-cases.json'),
      HORDE_NATIVE_SHEETS: sheetsFile, HORDE_NATIVE_OUTPUT: nativeOutput } });
  fs.writeFileSync(path.join(directory, 'native-probe.log'), native.stdout + native.stderr);
  assert.equal(native.status, 0, 'actual native state inspection must run normally');
  const observed = JSON.parse(fs.readFileSync(nativeOutput));
  receipt.nativeIdentities = observed.identities;
  for (let i = 0; i < 4; i++) {
    const frontier = observed.cases[i][2].after;
    assert.equal(frontier.offerId, i < 2 ? observed.identities.horde : observed.identities.miss);
    const spent = observed.cases[i].at(-1).after.resources[all[i].testCase.roster.findIndex(r => r.id === 'ranger')].marks;
    assert.equal(spent.includes(String(observed.identities.horde)), all[i].name.includes('use'));
  }
  for (const probe of probes) if (!probe.gap) {
    const rows = observed.cases[probe.caseIndex];
    assert.equal(rows[probe.index].rejected, true);
    assert.equal(rows[probe.index].unchanged, true, 'refusal preserves the entire actual native state');
    assert.equal(rows[probe.index].after.offerId, probe.offered ? observed.identities[probe.offered] : null);
    assert.equal(rows[probe.index + 1].rejected, false, 'the valid response still recovers');
  }
  receipt.after = fingerprints(); assert.deepEqual(receipt.after, receipt.before);
  receipt.phase = 'qualified-routing-with-explicit-target-contract-gaps';
  receipt.routingStatus = 'PASS'; receipt.status = receipt.gaps.length ? 'ISSUES' : 'PASS';
} finally { write('receipt.json', receipt); }
console.log(JSON.stringify({ status: receipt.status, routingStatus: receipt.routingStatus,
  comparisons: receipt.positives.length, gaps: receipt.gaps, directory }));
