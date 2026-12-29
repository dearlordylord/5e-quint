import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { cases, checkClean, checkSave } from './test-support/fey-ancestry-cases.mjs';
import { buildMissingCharmClassificationFault, hash } from './test-support/fey-ancestry-build.mjs';

assert.equal(process.env.F30_QUALIFY, '1', 'explicitly request the real-engine F30 qualification');
assert.ok(process.env.ORACLE_ENGINE && process.env.ORACLE_LEAN && process.env.DND_REPO,
  'identify actual production source, engine bundle and native oracle');
const core = fileURLToPath(new URL('../../', import.meta.url));
process.chdir(core);
const repo = path.resolve(core, '../..');
const guard = spawnSync('bash', [path.join(repo, 'scripts/assert-resource-lock.sh'), 'broad']);
assert.equal(guard.status, 0, `use the normal broad resource guard: ${guard.stderr}`);
const directory = process.env.F30_EVIDENCE_DIR ?? fs.mkdtempSync(path.join(os.tmpdir(), 'fey-ancestry-'));
fs.mkdirSync(directory, { recursive: true });
const write = (name, value) => fs.writeFileSync(path.join(directory, name), JSON.stringify(value, null, 2) + '\n');
const read = file => JSON.parse(fs.readFileSync(file));
const git = (root, ...args) => {
  const r = spawnSync('git', ['-C', root, ...args], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr); return r.stdout.trim();
};

if (process.argv.includes('--run')) {
  const { Battle, play, opening } = await import('../adapters/ts.mjs');
  const { Lean, Duel } = await import('./duel.mjs');
  const { compareCase } = await import('../compare.mjs');
  const engine = await import(pathToFileURL(path.resolve(process.env.ORACLE_ENGINE)).href);
  const fault = process.env.F30_FAULT === '1';
  const sheetsFile = path.join(directory, 'sheets.json');
  const allCases = cases(), reports = [];
  const lean = new Lean(process.env.ORACLE_LEAN, sheetsFile);
  try {
    for (const { name, testCase: original } of allCases) {
      const testCase = structuredClone(original);
      // The old defect stops at the first two-face save. Do not present later
      // attempted commands at that unresolved hole as reached control play.
      if (fault && name === 'elf-charm-and-paralysis') testCase.inputs = testCase.inputs.slice(0, 2);
      const hitsBefore = engine.feyAncestryFaultHits ?? 0;
      const battle = new Battle(testCase), ts = { log: [opening(battle)] }, questions = [];
      for (const input of testCase.inputs) {
        ts.log.push(play(battle, input));
        if (battle.pending && battle.ask().kind === 'save') {
          const question = { afterInput: ts.log.length - 1, ask: battle.ask(),
            hole: structuredClone(battle.hole), frontier: structuredClone(battle.pending.frontier) };
          const modes = (question.hole.targetRollModes ?? []).filter(mode => mode.targetId === 'fighter');
          if (question.ask.mode === 'advantage') assert.ok(modes.some(mode => mode.rollMode === 'advantage'));
          else assert.ok(!modes.some(mode => mode.rollMode === 'advantage' || mode.rollMode === 'disadvantage'));
          questions.push(question);
        }
      }
      const model = await lean.ask(testCase);
      assert.equal(model.error, undefined, 'native setup must execute');
      const result = compareCase(testCase, ts, model);
      const faultHits = (engine.feyAncestryFaultHits ?? 0) - hitsBefore;
      if (fault && name === 'elf-charm-and-paralysis') {
        assert.ok(faultHits > 0, 'the injected avoided-condition branch was reached');
        checkSave(ts.log[1], 'normal'); checkSave(model.log[1], 'advantage');
        assert.equal(ts.log[2].result, 'rejected'); assert.equal(ts.log[2].reason, 'bad-roll-shape');
        assert.equal(model.log[2].result, 'accepted');
        assert.equal(result.status, 'DIFF');
      } else {
        checkClean(name, ts.log); checkClean(name, model.log);
        assert.equal(result.status, 'ok', result.text ?? result.error);
        assert.equal(faultHits, 0, 'the fault must leave Hold Person initial/repeated saves untouched');
      }
      reports.push({ name, testCase, ts, questions, lean: model, status: result.status, text: result.text, faultHits });
    }
  } finally { lean.stop(); }
  const setup = structuredClone(allCases[0].testCase); delete setup.inputs;
  const duelLean = new Lean(process.env.ORACLE_LEAN, sheetsFile);
  const nativeReturns = [], rawJudgements = [];
  const askNative = duelLean.ask.bind(duelLean);
  duelLean.ask = async testCase => {
    const actual = await askNative(testCase);
    nativeReturns.push({ testCase: structuredClone(testCase), actual: structuredClone(actual) });
    return actual;
  };
  let outcome;
  const hitsBefore = engine.feyAncestryFaultHits ?? 0;
  try {
    const duel = new Duel(duelLean, setup, {}), judge = duel.judge.bind(duel);
    duel.judge = async (inputs, command, log) => {
      const actual = await judge(inputs, command, log), native = nativeReturns.at(-1);
      assert.deepEqual(native.testCase.inputs, inputs);
      rawJudgements.push({ command, testCase: native.testCase, ts: { log: structuredClone(log) },
        lean: native.actual, verdict: actual });
      return actual;
    };
    assert.equal((await duel.open()).status, 'ok');
    outcome = await duel.step('wizard', ['hypnotic-pattern fighter', 'd20 2 20'],
      () => { throw Error('the saved two-die block must need no invented answer'); });
    assert.equal(outcome.status, fault ? 'DIFF' : 'ok');
  } finally { duelLean.stop(); }
  const reached = (engine.feyAncestryFaultHits ?? 0) - hitsBefore;
  if (fault) {
    assert.ok(reached > 0);
    assert.ok(outcome.diffs.some(f => /^hypnotic-pattern: TS \[.*rejected: bad-roll-shape/.test(f.sig)
      && /Lean \[.*accepted/.test(f.sig)), 'actual Duel must reach the old two-die refusal signature');
  }
  write(process.env.F30_CHILD_FILE, { fault, reports, duel: { outcome, rawJudgements, faultHits: reached } });
  console.log(JSON.stringify({ fault, comparisons: reports.map(r => ({ name: r.name, status: r.status, faultHits: r.faultHits })) }));
} else {
  const sourceTarget = path.join(process.env.DND_REPO, 'packages/battle-runtime/src/battle-reducer/spells-damage-fills.ts');
  const inputs = [fileURLToPath(import.meta.url), fileURLToPath(new URL('./test-support/fey-ancestry-cases.mjs', import.meta.url)),
    fileURLToPath(new URL('./test-support/fey-ancestry-build.mjs', import.meta.url)), sourceTarget,
    path.join(core, 'oracle/adapters/ts.mjs'), path.join(core, 'oracle/adapters/engine-entry.ts'),
    path.join(core, 'oracle/fuzz/duel.mjs'), path.join(core, 'oracle/compare.mjs'),
    path.join(core, 'oracle/cases/port-stake-charmed.json'), path.join(core, 'oracle/fuzz/known.json'),
    ...['sheets.json', 'sheets.generated.json', 'vocabulary.json', 'vocabulary.generated.json'].map(f => path.join(core, 'oracle', f)),
    process.env.ORACLE_ENGINE, process.env.ORACLE_LEAN];
  const fingerprints = () => Object.fromEntries(inputs.map(file => [file, hash(file)]));
  const receipt = { status: 'BLOCKED', phase: 'setup', node: process.version, directory,
    formalRevision: git(repo, 'rev-parse', 'HEAD'), productionRevision: git(process.env.DND_REPO, 'rev-parse', 'HEAD'), before: fingerprints() };
  try {
    const initialRevision = '675d1389d386428a03621198afda38979198e1c4';
    const initial = JSON.parse(git(repo, 'show', `${initialRevision}:formal/lean-battle-core/oracle/fuzz/known.json`));
    const current = read(path.join(core, 'oracle/fuzz/known.json'));
    receipt.classifierMap = { initialRevision, initialEntries: initial.length, currentEntries: current.length,
      initialF30Predicates: initial.filter(k => k.finding === 'F30').length,
      currentF30Predicates: current.filter(k => k.finding === 'F30').length };
    assert.equal(initial.length, 109); assert.equal(receipt.classifierMap.initialF30Predicates, 0);
    assert.equal(receipt.classifierMap.currentF30Predicates, 0, 'F30 qualification owns saved metadata only');
    const sheets = { ...read('oracle/sheets.generated.json'), ...read('oracle/sheets.json') };
    write('sheets.json', sheets);
    const run = (label, bundle, fault) => {
      const childFile = `${label}.json`, output = path.join(directory, childFile);
      const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--run'], {
        env: { ...process.env, ORACLE_ENGINE: bundle, F30_FAULT: fault ? '1' : '0', F30_CHILD_FILE: childFile },
        encoding: 'utf8', timeout: 120_000, maxBuffer: 8 * 1024 * 1024,
      });
      fs.writeFileSync(path.join(directory, `${label}.stdout`), r.stdout ?? '');
      fs.writeFileSync(path.join(directory, `${label}.stderr`), r.stderr ?? '');
      assert.equal(r.status, 0, `${label} must execute and qualify: ${r.stderr}`);
      assert.ok(fs.existsSync(output)); return { evidence: output, ...read(output) };
    };
    receipt.phase = 'baseline'; receipt.baseline = run('baseline', process.env.ORACLE_ENGINE, false);
    receipt.phase = 'fault-build'; receipt.fault = await buildMissingCharmClassificationFault(process.env.DND_REPO, directory);
    receipt.phase = 'fault-runtime'; receipt.mutant = run('missing-charm-classification', receipt.fault.outfile, true);
    receipt.phase = 'final-input-identity'; receipt.after = fingerprints();
    assert.deepEqual(receipt.after, receipt.before); receipt.status = 'PASS';
  } catch (error) { receipt.error = error.stack; throw error; }
  finally { write('receipt.json', receipt); console.log(JSON.stringify({ status: receipt.status, phase: receipt.phase, directory })); }
}
