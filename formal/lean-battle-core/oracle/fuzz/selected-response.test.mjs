import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { selectedResponseScenarios, deadSelectedResponseScenarios } from './test-support/selected-response-cases.mjs';

assert.equal(process.env.SELECTED_RESPONSE_QUALIFY, '1');
assert.ok(process.env.ORACLE_ENGINE && process.env.ORACLE_LEAN && process.env.SELECTED_RESPONSE_OLD_LEAN);
const core = fileURLToPath(new URL('../../', import.meta.url));
process.chdir(core);
assert.equal(spawnSync('bash', [path.resolve(core, '../../scripts/assert-resource-lock.sh'), 'broad']).status, 0);
const directory = path.resolve(process.env.SELECTED_RESPONSE_EVIDENCE);
fs.mkdirSync(directory, { recursive: true });
const write = (file, value) => fs.writeFileSync(path.join(directory, file), JSON.stringify(value, null, 2) + '\n');
const files = [fileURLToPath(import.meta.url), 'oracle/fuzz/test-support/selected-response-cases.mjs',
  'oracle/HordeRoutingProbe.lean', 'oracle/SelectedResponseStateProbe.lean', 'oracle/OracleRun.lean', 'oracle/adapters/ts.mjs', 'oracle/fuzz/duel.mjs',
  'Dnd/Core.lean', 'Dnd/Step.lean', 'Dnd/WellFormed.lean', 'Dnd/Invariant.lean', 'Dnd/Fuel.lean',
  'Dnd/Laws.lean', 'Dnd/Library.lean', 'Dnd/Semantics.lean',
  'Dnd/Content/RangerHuntersPrey.lean', 'Dnd/Content/MasteryCleave.lean',
  'tools/port/kinds/feature_hunter.py', 'tools/port/kinds/feature_on_hit_trigger.py',
  'oracle/SelectedResponseContract.lean', 'oracle/cases/port-horde-breaker.json', 'oracle/cases/port-cleave.json',
  'oracle/sheets.generated.json', 'oracle/sheets.json', 'oracle/vocabulary.json', 'oracle/vocabulary.generated.json',
  process.env.ORACLE_ENGINE, process.env.ORACLE_LEAN, process.env.SELECTED_RESPONSE_OLD_LEAN];
const fingerprint = () => Object.fromEntries(files.map(file => [file,
  createHash('sha256').update(fs.readFileSync(file)).digest('hex')]));
const receipt = { status: 'BLOCKED', phase: 'setup', before: fingerprint(), positives: [], controls: [], oldRed: [],
  formalRevision: spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim(),
  productionRevision: spawnSync('git', ['-C', process.env.DND_REPO, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim(),
  node: process.version };
try {
  const { Lean } = await import('./duel.mjs');
  const { Battle, play, opening } = await import('../adapters/ts.mjs');
  const { compareCase } = await import('../compare.mjs');
  write('sheets.json', { ...JSON.parse(fs.readFileSync('oracle/sheets.generated.json')),
    ...JSON.parse(fs.readFileSync('oracle/sheets.json')) });
  const sheets = path.join(directory, 'sheets.json');
  const native = new Lean(process.env.ORACLE_LEAN, sheets);
  const old = new Lean(process.env.SELECTED_RESPONSE_OLD_LEAN, sheets);
  const cases = [], probes = [];
  receipt.phase = 'actual-battle-controls';
  try {
    for (const scenario of [...selectedResponseScenarios(), ...deadSelectedResponseScenarios()]) {
      for (const use of scenario.name.endsWith('-dead-target') ? [] : [false, true]) {
        const testCase = { ...scenario.base, inputs: [[...scenario.prefix,
          ...(use ? scenario.recovery : [`decline ${scenario.word}`])]] };
        const battle = new Battle(testCase), ts = { log: [opening(battle)] };
        for (const input of testCase.inputs) ts.log.push(play(battle, input));
        const lean = await native.ask(testCase);
        const comparison = compareCase(testCase, ts, lean);
        const name = scenario.name + (use ? '-use' : '-decline');
        write(name + '.json', { testCase, ts, lean, comparison });
        assert.equal(lean.error, undefined, 'setup failure is not a battle');
        assert.equal(comparison.status, 'ok', name + ': ' + comparison.text);
        assert.equal(lean.log.at(-1).result, 'accepted');
        assert.equal(lean.log.at(-1).state.ask.kind, 'command');
        const hp = lean.log.at(-1).state.creatures;
        assert.equal(hp.bearb.hp, lean.log[0].state.creatures.bearb.hp);
        assert.equal(hp.bear.hp, lean.log[0].state.creatures.bear.hp - (use ? (scenario.actor === 'fighter' ? 5 : 4) : 0));
        assert.equal(hp.ogre.hp, lean.log[0].state.creatures.ogre.hp - (scenario.name === 'horde-miss' ? 0 : scenario.actor === 'fighter' ? 8 : 4));
        assert.equal(lean.log.at(-1).state.action, 0);
        assert.equal(lean.log.at(-1).state.attacks, 1);
        receipt.positives.push({ name, comparison: comparison.status });
        cases.push(testCase);
      }
      for (const invalid of scenario.invalid) {
        const testCase = { ...scenario.base, inputs: [...scenario.prefix, invalid.line, ...scenario.recovery] };
        const lean = await native.ask(testCase), prior = await old.ask({ ...testCase,
          inputs: [...scenario.prefix, invalid.line] });
        const name = scenario.name + '-' + invalid.name, index = scenario.prefix.length;
        write(name + '.json', { testCase, lean, old: prior });
        assert.equal(lean.error, undefined);
        assert.equal(prior.error, undefined);
        assert.equal(lean.log[index].state.ask.kind, 'reaction', name + ' must reach an actual offer');
        assert.equal(lean.log[index + 1].result, 'rejected', name);
        assert.deepEqual(lean.log[index + 1].state, lean.log[index].state);
        assert.equal(lean.log[index + 2].result, 'accepted', name + ' valid retry');
        assert.equal(lean.log.at(-1).state.ask.kind, 'command');
        assert.equal(lean.log.at(-1).state.creatures.bearb.hp, lean.log[index].state.creatures.bearb.hp);
        if (['empty', 'original', 'overfull', 'dead'].includes(invalid.name)) {
          assert.equal(prior.log.at(-1).result, 'accepted', name + ' old native must reach and accept the actual bad selection');
          receipt.oldRed.push({ name, result: prior.log.at(-1).result, ask: prior.log.at(-1).state.ask });
        }
        probes.push({ caseIndex: cases.length, index, name });
        cases.push(testCase);
        receipt.controls.push({ name, rejection: lean.log[index + 1].result, recovery: lean.log[index + 2].result });
      }
    }
  } finally { native.stop(); old.stop(); }
  write('native-cases.json', cases);
  const output = path.join(directory, 'native-state.json');
  const probe = spawnSync('lake', ['env', 'lean', 'oracle/HordeRoutingProbe.lean'], { encoding: 'utf8',
    env: { ...process.env, HORDE_NATIVE_SHEETS: sheets,
      HORDE_NATIVE_CASES: path.join(directory, 'native-cases.json'), HORDE_NATIVE_OUTPUT: output } });
  fs.writeFileSync(path.join(directory, 'native-probe.log'), probe.stdout + probe.stderr);
  assert.equal(probe.status, 0, 'full actual native state inspection must succeed');
  const observed = JSON.parse(fs.readFileSync(output));
  for (const { caseIndex, index, name } of probes) {
    const rows = observed.cases[caseIndex];
    assert.equal(rows[index].rejected, true, name);
    assert.equal(rows[index].unchanged, true, name + ': full state and payment preserved');
    assert.equal(rows[index].after.offerId, rows[index].before.offerId);
    assert.notEqual(rows[index].before.offerId, null, 'reached native offer');
    assert.equal(rows[index + 1].rejected, false, name + ': retry');
  }
  receipt.nativeIdentities = observed.identities;
  const rawCases = [...selectedResponseScenarios(), ...deadSelectedResponseScenarios()].map(scenario => ({
    ...scenario.base, inputs: scenario.prefix, validTarget: 2,
    rawTargets: scenario.name.endsWith('-dead-target') ? [[3]] : [[99]],
  }));
  write('raw-cases.json', rawCases);
  const rawOutput = path.join(directory, 'raw-state.json');
  const raw = spawnSync('lake', ['env', 'lean', 'oracle/SelectedResponseStateProbe.lean'], { encoding: 'utf8',
    env: { ...process.env, SELECTED_RESPONSE_SHEETS: sheets,
      SELECTED_RESPONSE_CASES: path.join(directory, 'raw-cases.json'), SELECTED_RESPONSE_OUTPUT: rawOutput } });
  fs.writeFileSync(path.join(directory, 'raw-probe.log'), raw.stdout + raw.stderr);
  assert.equal(raw.status, 0, 'direct actual model inputs must execute');
  const direct = JSON.parse(fs.readFileSync(rawOutput));
  for (let index = 0; index < direct.length; index++) {
    const row = direct[index];
    assert.equal(row.trials[0].outcome.rejected, true);
    assert.match(row.trials[0].outcome.reason, /(?:^|\.)wrongTargets$/);
    assert.equal(row.recovery.rejected, false);
    if (index >= 3) assert.match(row.before.roster[3].life, /(?:^|\.)dead$/, 'the target was killed in the actual prefix');
  }
  receipt.directModelControls = direct.length;
  receipt.after = fingerprint(); assert.deepEqual(receipt.after, receipt.before);
  receipt.status = 'PASS'; receipt.phase = 'qualified';
} finally { write('receipt.json', receipt); }
console.log(JSON.stringify({ status: receipt.status, positives: receipt.positives.length,
  controls: receipt.controls.length, oldRed: receipt.oldRed.length, directory }));
