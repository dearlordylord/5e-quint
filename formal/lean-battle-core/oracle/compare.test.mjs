import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'oracle-accounting-'));
try {
  fs.copyFileSync(new URL('./compare.mjs', import.meta.url), path.join(temporary, 'compare.mjs'));
  for (const name of ['sheets.json', 'sheets.generated.json', 'vocabulary.json', 'vocabulary.generated.json']) fs.writeFileSync(path.join(temporary, name), '{}');
  const { compareCase } = await import(pathToFileURL(path.join(temporary, 'compare.mjs')));
  const testCase = { roster: [], inputs: ['end'] };
  const line = (kind = 'command') => ({ result: 'accepted', state: { creatures: {}, action: 1, attacks: 0, bonusAction: 1, movement: 30, actor: 'a', round: 1, ask: { kind } } });
  const opening = (kind = 'command') => ({ ...line(kind), input: null, result: 'start' });
  const full = { log: [opening(), { ...line(), input: 'end' }] };
  assert.equal(compareCase(testCase, full, full).status, 'ok');
  for (const [name, ts, lean] of [
    ['extra TS row', { log: [...full.log, { ...line(), input: 'unexpected' }] }, full],
    ['extra Lean row', full, { log: [...full.log, { ...line(), input: 'unexpected' }] }],
    ['wrong labels in both engines', { log: [opening(), { ...line(), input: 'wrong' }] }, { log: [opening(), { ...line(), input: 'wrong' }] }],
    ['malformed error record', { log: [null], error: 'crash: bad' }, full],
    ['missing result and scalars', { log: [{ state: { ask: { kind: 'command' }, creatures: {} } }] }, full],
  ]) assert.notEqual(compareCase(testCase, ts, lean).status, 'ok', name);

  for (const [ts, lean] of [[{ log: [] }, { log: [] }], [full, { log: [] }], [{ log: [] }, full], [full, { log: [opening()] }], [{ log: [opening()] }, full], [{ log: [opening()] }, { log: [opening()] }]]) {
    assert.notEqual(compareCase(testCase, ts, lean).status, 'ok', 'empty or truncated replay must not establish agreement');
  }
  assert.equal(compareCase({ roster: [], inputs: [] }, { log: [opening()] }, { log: [opening()] }).status, 'ok', 'fuzz opening prefix is complete with no declared inputs');
  assert.notEqual(compareCase(testCase, { log: [{ ...line('finished'), input: 'end' }] }, full).status, 'ok', 'a finished tail cannot replace the opening state');
  const finished = { log: [opening('finished')] };
  assert.equal(compareCase(testCase, finished, finished).status, 'ok', 'legitimate early battle finish remains comparable');
  const blockCase = { roster: [], inputs: [['attack foe', '?decline shield', 'd20 7']] };
  const block = { log: [opening(), { ...line(), input: 'attack foe & ?decline shield & d20 7' }] };
  assert.equal(compareCase(blockCase, block, block).status, 'ok', 'raw block labels retain optional answers exactly');
  const repeatedCase = { roster: [], inputs: ['dash', 'end'] };
  const repeated = { log: [opening(), { ...line(), input: 'dash' }, { ...line(), input: 'dash' }] };
  assert.notEqual(compareCase(repeatedCase, repeated, repeated).status, 'ok', 'repeating a prior command cannot replace the next input');
  const missingScalars = { log: [{ ...opening(), state: { ask: { kind: 'command' }, creatures: {} } }] };
  assert.notEqual(compareCase({ roster: [], inputs: [] }, missingScalars, missingScalars).status, 'ok', 'valid opening labels still require complete state scalars');
  const terminalCase = { roster: [], inputs: ['attack foe', 'dice 4', 'end'] };
  const terminalTs = { log: [opening(), { ...line('dice'), input: 'attack foe' }, { ...line(), input: 'dice 4' }, { ...line(), input: 'end' }] };
  const terminalLean = { log: [opening(), { ...line('finished'), input: 'attack foe' }] };
  assert.equal(compareCase(terminalCase, terminalTs, terminalLean).status, 'ok', 'N5 can complete pending TS answers after a legitimate Lean finish');
  const resourceCase = { roster: [{ id: 'a', with: { uses: { focus: 2 } } }], inputs: ['end'] };
  const creature = { hp: 10, maxHp: 10, tempHp: 0, ac: 12, life: 'alive', reaction: true, effects: [], slots: [], uses: { focus: 2 } };
  const observed = (lean, resources = { focus: 2 }) => ({ log: full.log.map(row => ({ ...row, state: { ...row.state,
    creatures: { a: { ...creature, uses: resources, ...(lean ? { concentrating: false } : {}) } } } })) });
  const realTs = observed(false), realLean = observed(true);
  assert.equal(compareCase(resourceCase, realTs, realLean).status, 'ok', 'TS omits a Concentration flag and Lean supplies its boolean');
  assert.equal(compareCase(resourceCase, realTs, observed(false)).infrastructure, true, 'missing Lean Concentration flag is malformed evidence');
  assert.equal(compareCase(resourceCase, observed(false, {}), observed(true, {})).infrastructure, true, 'jointly missing declared resource is incomplete evidence');
  assert.equal(compareCase(resourceCase, observed(false, {}), realLean).status, 'DIFF', 'resource missing only in TS remains an observable divergence');
  assert.equal(compareCase(resourceCase, realTs, observed(true, {})).status, 'DIFF', 'resource missing only in Lean remains an observable divergence');
  const cases = path.join(temporary, 'cases'); fs.mkdirSync(cases);
  for (const name of ['a', 'b']) fs.writeFileSync(path.join(cases, `${name}.json`), JSON.stringify(testCase));
  assert.equal(compareCase(testCase, { log: [opening(), { ...line(), input: 'end' }] }, { log: [opening(), { ...line('finished'), input: 'end' }] }).status, 'ok', 'N5 ignores only post-victory turn and question differences');
  const tsFile = path.join(temporary, 'ts.ndjson'), leanFile = path.join(temporary, 'lean.ndjson');
  const ledger = path.join(temporary, 'ledger.ndjson'), manifest = path.join(temporary, 'manifest.json');
  fs.writeFileSync(manifest, JSON.stringify(['a', 'b'].map(name => path.join(cases, `${name}.json`))));
  const run = (ts, lean) => {
    fs.writeFileSync(tsFile, typeof ts === 'string' ? ts : ts.map(x => JSON.stringify(x)).join('\n'));
    fs.writeFileSync(leanFile, lean.map(x => JSON.stringify(x)).join('\n'));
    const result = spawnSync(process.execPath, [path.join(temporary, 'compare.mjs'), tsFile, leanFile, cases, '--manifest', manifest, '--ledger', ledger, '--revision', 'test-revision'], { encoding: 'utf8' });
    return { ...result, rows: fs.readFileSync(ledger, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse) };
  };
  let result = run([{ case: 'a', ...full }], [{ case: 'a', ...full }]);
  assert.notEqual(result.status, 0); assert.equal(result.rows.length, 2);
  assert.equal(result.rows.find(x => x.case === 'b').classification, 'infrastructure-failure');
  result = run([{ case: 'a', ...full }, { case: 'a', ...full }], [{ case: 'a', ...full }]);
  assert.equal(result.rows.find(x => x.case === 'a').classification, 'infrastructure-failure');
  result = run([{ case: 'a', ...full }], [{ case: 'a', ...full }, { case: 'a', ...full }]);
  assert.equal(result.rows.find(x => x.case === 'a').classification, 'infrastructure-failure');
  result = run([], []);
  assert.equal(result.rows.length, 2); assert.ok(result.rows.every(x => x.classification === 'infrastructure-failure'));
  fs.writeFileSync(manifest, JSON.stringify([path.join(cases, 'a.json')]));
  result = run([{ case: 'a', ...full }], [{ case: 'a', ...full }]);
  assert.equal(result.status, 0); assert.deepEqual(result.rows.map(x => x.case), ['a'], 'subset manifest owns the requested replay set');
  result = run([{ case: 'a', ...full }, { case: 'b', ...full }], [{ case: 'a', ...full }]);
  assert.notEqual(result.status, 0); assert.equal(result.rows.find(x => x.case === 'b').classification, 'infrastructure-failure');
  fs.writeFileSync(manifest, JSON.stringify(['a', 'b'].map(name => path.join(cases, `${name}.json`))));
  result = run('{broken json', []);
  assert.notEqual(result.status, 0); assert.ok(result.rows.every(x => x.classification === 'infrastructure-failure'));
  result = run([{ case: 'a', log: [null] }], [{ case: 'a', ...full }]);
  assert.equal(result.rows.find(x => x.case === 'a').classification, 'infrastructure-failure');
  result = run([{ case: 'a', log: [null], error: 'crash: bad' }, { case: 'b', ...full }], [{ case: 'a', ...full }, { case: 'b', ...full }]);
  assert.notEqual(result.status, 0); assert.equal(result.rows.find(x => x.case === 'a').classification, 'infrastructure-failure');
  assert.equal(result.rows.find(x => x.case === 'b').classification, 'actual-agreement', 'malformed case does not prevent the next ledger row');
  const knownCase = { ...testCase, known: { finding: 'F999', says: 'historical disagreement' } };
  fs.writeFileSync(path.join(cases, 'a.json'), JSON.stringify(knownCase));
  result = run([{ case: 'a', ...full }, { case: 'b', ...full }], [{ case: 'a', ...full }, { case: 'b', ...full }]);
  const stale = result.rows.find(x => x.case === 'a');
  assert.equal(stale.classification, 'actual-agreement'); assert.equal(stale.staleKnown, true); assert.equal(stale.revision, 'test-revision');
  result = run([{ case: 'a', log: [], error: 'crash: setup failed' }], [{ case: 'a', ...full }]);
  assert.equal(result.rows.find(x => x.case === 'a').classification, 'infrastructure-failure');
  const different = { log: [opening(), { ...line(), input: 'end', state: { ...line().state, action: 0 } }] };
  fs.writeFileSync(path.join(cases, 'a.json'), JSON.stringify(testCase));
  result = run([{ case: 'a', ...full }, { case: 'b', ...full }], [{ case: 'a', ...different }, { case: 'b', ...full }]);
  assert.equal(result.rows.find(x => x.case === 'a').classification, 'new-divergence');
  fs.writeFileSync(path.join(cases, 'a.json'), JSON.stringify({ ...testCase, known: { finding: 'F999', says: compareCase(testCase, full, different).text } }));
  result = run([{ case: 'a', ...full }, { case: 'b', ...full }], [{ case: 'a', ...different }, { case: 'b', ...full }]);
  assert.equal(result.status, 0); assert.equal(result.rows.find(x => x.case === 'a').classification, 'known-divergence');
  fs.writeFileSync(path.join(cases, 'a.json'), JSON.stringify(testCase));
  result = run([{ case: 'a', log: [], error: 'unsupported: missing adapter command' }], [{ case: 'a', ...full }]);
  assert.equal(result.rows.find(x => x.case === 'a').classification, 'skip');
  console.log('Oracle accounting controls passed: complete replay, empty/truncated logs, early finish, missing/duplicate outputs, stale historical text and setup failure.');
} finally { fs.rmSync(temporary, { recursive: true, force: true }); }
