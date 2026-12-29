import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
assert.equal(process.env.REBUKE_FACTS_QUALIFY, '1');
assert.ok(process.env.ORACLE_ENGINE && process.env.ORACLE_LEAN);
const core = fileURLToPath(new URL('../../', import.meta.url));
process.chdir(core);
assert.equal(spawnSync('bash', [path.resolve(core, '../../scripts/assert-resource-lock.sh'), 'broad']).status, 0);
const directory = process.env.REBUKE_FACTS_EVIDENCE_DIR ?? fs.mkdtempSync(path.join(os.tmpdir(), 'rebuke-facts-'));
fs.mkdirSync(directory, { recursive: true });
const write = (name, value) => fs.writeFileSync(path.join(directory, name), JSON.stringify(value, (_k, x) => x instanceof Map ? { map: [...x] } : x instanceof Set ? { set: [...x] } : x, 2) + '\n');
const hash = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const read = file => JSON.parse(fs.readFileSync(file));
const originalEngine = path.resolve(process.env.ORACLE_ENGINE);
process.env.REBUKE_FACTS_REAL_ENGINE = originalEngine;
process.env.ORACLE_ENGINE = fileURLToPath(new URL('./test-support/rebuke-facts-engine.mjs', import.meta.url));
const files = [fileURLToPath(import.meta.url), process.env.ORACLE_ENGINE, originalEngine, process.env.ORACLE_LEAN,
 'oracle/adapters/ts.mjs', 'oracle/fuzz/test-support/rebuke-facts-horde.json', 'oracle/cases/port-cleave.json',
 'oracle/sheets.generated.json', 'oracle/sheets.json', 'oracle/vocabulary.generated.json', 'oracle/vocabulary.json'];
const fingerprints = () => Object.fromEntries(files.map(f => [f, hash(f)]));
const receipt = { status: 'BLOCKED', node: process.version, cwd: core,
 revision: spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim(),
 productionRevision: spawnSync('git', ['-C', process.env.DND_REPO, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim(),
 before: fingerprints(), results: [] };
const { Battle, opening, play } = await import('../adapters/ts.mjs');
const { transactions } = await import('./test-support/rebuke-facts-engine.mjs');
const { Lean } = await import('./duel.mjs');
const { compareCase } = await import('../compare.mjs');
const sheetFile = path.join(directory, 'sheets.json');
write('sheets.json', { ...read('oracle/sheets.generated.json'), ...read('oracle/sheets.json') });
const lean = new Lean(process.env.ORACLE_LEAN, sheetFile);
const horde = read('oracle/fuzz/test-support/rebuke-facts-horde.json');
const cleave = read('oracle/cases/port-cleave.json');
cleave.roster[2] = { id: 'warlock', sheet: 'warlock1', init: 4, team: 'foes' };
cleave.inputs = [['attack ogre', 'd20 15', 'dice 5', 'mastery-cleave @warlock:near-mastery-cleave', 'd20 15', 'dice 5']];
const tsRun = (testCase, { unseen = false, BattleClass = Battle } = {}) => {
 const start = transactions.length, battle = new BattleClass(testCase), log = [opening(battle)], questions = [], supplied = [];
 const answer = battle.tableFact;
 battle.tableFact = function(p) {
  const returned = answer.call(this, p);
  supplied.push({ frontier: structuredClone(p.frontier), returned: structuredClone(returned) });
  return returned;
 };
 if (unseen) {
  const facts = battle.damageFacts;
  battle.damageFacts = function(hole) {
   const answer = facts.call(this, hole);
   return /(?:horde-breaker|cleave):target$/.test(hole.holeId)
    ? answer.map(f => ({ ...f, reactorCanSeeSource: false })) : answer;
  };
 }
 for (const input of testCase.inputs) {
  log.push(play(battle, input));
  questions.push({ ask: battle.ask(), pending: structuredClone(battle.pending) });
 }
 return { log, questions, supplied, transactions: transactions.slice(start), rawEnd: battle.session.state };
};
const finish = (fixture, decision) => {
 const c = structuredClone(fixture);
 c.inputs.at(-1).push(...(decision === 'use' ? ['hellish-rebuke', 'd20 5', 'dice 3 4'] : ['decline hellish-rebuke']));
 return c;
};
const resourceCase = (fixture, refresh) => {
 const c = structuredClone(fixture);
 c.roster.push({ id: 'prior', sheet: 'srd-ogre', init: 30, team: 'party' });
 if (!refresh) Object.assign(c.roster.find(r => r.id === 'warlock'), { with: { level: 2, maxHp: 17, slots: [2] } });
 const warlock = c.roster.find(r => r.id === 'warlock'); warlock.init = 20;
 c.inputs.unshift(['greatclub warlock', 'd20 12', 'dice 1 1', 'hellish-rebuke', 'd20 5', 'dice 3 4'], 'end',
  ...(refresh ? ['end', 'end', 'end', 'end'] : []));
 return c;
};
const assertRequestedFact = (ts, family, visible = true) => {
 const pair = ts.supplied.find(p => p.frontier.holes?.[0].holeId === `battle:${family}:target`);
 assert.ok(pair, 'actual follow-up target hole reached');
 const requests = pair.frontier.holes[0].damageTakenReactionRequests ?? [];
 const facts = pair.returned.fills[0].spatialFacts.filter(f => f.kind === 'damageSourceWithinReactionRange');
 assert.equal(requests.length, 1); assert.equal(facts.length, 1);
 const request = requests[0], fact = facts[0];
 assert.equal(request.reactorId, 'warlock'); assert.equal(request.damageSourceId, family === 'hunters-prey:horde-breaker' ? 'ranger' : 'fighter');
 assert.equal(request.rangeFeet, 60); assert.equal(request.requiresVisibleSource, true);
 assert.deepEqual(fact, { kind: request.kind, reactorId: request.reactorId, damageSourceId: request.damageSourceId,
  sourceProcedureRef: request.sourceProcedureRef, rangeFeet: request.rangeFeet, reactorCanSeeSource: visible });
 return { request, fact };
};
const accepted = output => {
 assert.equal(output.error, undefined, 'native setup failure is not a battle');
 assert.ok(output.log.length > 1);
 assert.ok(output.log.slice(1).every(row => row.result === 'accepted'), JSON.stringify(output.log));
};
const offer = output => {
 accepted(output); const state = output.log.at(-1).state;
 assert.deepEqual(state.ask, { kind: 'reaction', by: 'warlock', options: ['hellish-rebuke'] });
 assert.equal(state.creatures.warlock.reaction, true); assert.deepEqual(state.creatures.warlock.slots, [1]);
};
const runPair = async (name, testCase, frontier = false) => {
 const ts = tsRun(testCase), native = await lean.ask(testCase), comparison = compareCase(testCase, ts, native);
 write(name + '.json', { testCase, ts, native, comparison });
 accepted(ts);accepted(native);
 if (!frontier) assert.equal(comparison.status, 'ok', comparison.text);
 else {
  assert.equal(comparison.status, 'DIFF');
  assert.ok(comparison.text.includes('the case ends at a question'), 'unfinished frontier is diagnostic, never a completed agreement');
 }
 return { ts, native };
};
try {
 for (const [family, fixture, attacker, hp] of [
  ['hunters-prey:horde-breaker', horde, 'ranger', 7], ['weapon-mastery-cleave', cleave, 'fighter', 5],
 ]) {
  const label = attacker === 'ranger' ? 'horde' : 'cleave';
  const reached = await runPair(label + '-offer', fixture, true);
  for (const output of [reached.ts, reached.native]) {
   offer(output); assert.equal(output.log.at(-1).state.creatures.warlock.hp, hp);
  }
  const witness = assertRequestedFact(reached.ts, family);
  assert.ok(reached.ts.questions.at(-1).pending.frontier.kind === 'interruptDecision');
  receipt.results.push({ name: label + '-offer', status: 'PASS', witness });
  for (const decision of ['use', 'decline']) {
   const testCase = finish(fixture, decision), outputs = await runPair(label + '-' + decision, testCase);
   for (const output of [outputs.ts, outputs.native]) {
    const state = output.log.at(-1).state, warlock = state.creatures.warlock;
    assert.equal(state.ask.kind, 'command');assert.equal(warlock.hp, hp);
    assert.equal(warlock.reaction, decision === 'decline');assert.deepEqual(warlock.slots, [decision === 'decline' ? 1 : 0]);
    assert.equal(state.creatures[attacker].hp, fixture.roster[0].with.maxHp - (decision === 'use' ? 7 : 0));
    assert.equal(state.attacks, 1, 'the primary action retains its owed attack');
   }
   assertRequestedFact(outputs.ts, family);
   const decisions = outputs.ts.transactions.filter(t => t.operation.kind === 'interruptDecision');
   assert.equal(decisions.length, 1, 'one real Rebuke response, no automatic decision');
   assert.equal(decisions[0].operation.fill.value.kind, decision === 'use' ? 'resolve' : 'decline');
   assert.ok(!outputs.ts.log.some(row => row.tableFacts?.some(note => note.includes('declined hellish'))));
   receipt.results.push({ name: label + '-' + decision, status: 'PASS' });
  }
  const unseen = tsRun(fixture, { unseen: true });
  write(label + '-unseen.json', { testCase: fixture, ts: unseen, scope: 'actual TS runtime supplied false sight; native grammar has no sight fact, no two-engine agreement claimed' });
  accepted(unseen); assertRequestedFact(unseen, family, false);
  assert.equal(unseen.log.at(-1).state.ask.kind, 'command');
  assert.equal(unseen.log.at(-1).state.creatures.warlock.hp, hp);
  assert.equal(unseen.log.at(-1).state.creatures.warlock.reaction, true);
  assert.deepEqual(unseen.log.at(-1).state.creatures.warlock.slots, [1]);
  assert.ok(!unseen.transactions.some(t => t.operation.kind === 'interruptDecision'));
  receipt.results.push({ name: label + '-unseen', status: 'PASS', scope: 'TS runtime' });
 }
 for (const [name, fixture, refresh, expectedHp] of [
  ['horde-no-slot', horde, true, 1], ['cleave-spent-reaction', cleave, false, 6],
 ]) {
  const testCase = resourceCase(fixture, refresh), outputs = await runPair(name, testCase);
  for (const output of [outputs.ts, outputs.native]) {
   const before = output.log.at(-2).state.creatures.warlock, after = output.log.at(-1).state;
   assert.equal(before.reaction, refresh); assert.deepEqual(before.slots, [refresh ? 0 : 1]);
   assert.equal(after.ask.kind, 'command'); assert.equal(after.creatures.warlock.hp, expectedHp);
   assert.equal(after.creatures.warlock.reaction, refresh); assert.deepEqual(after.creatures.warlock.slots, before.slots);
  }
  const target = outputs.ts.supplied.find(p => /(?:horde-breaker|cleave):target$/.test(p.frontier.holes?.[0].holeId));
  assert.ok(target); assert.equal((target.frontier.holes[0].damageTakenReactionRequests ?? []).length, 0);
  assert.ok(!target.returned.fills[0].spatialFacts.some(f => f.kind === 'damageSourceWithinReactionRange'));
  assert.equal(outputs.ts.transactions.filter(t => t.operation.kind === 'interruptDecision').length, 1, 'only prior real Rebuke use');
  receipt.results.push({ name, status: 'PASS', scope: 'real prior spend/turn history' });
 }
 // Counterfactual adapter only: remove exactly the new forwarding expression in
 // an isolated module/config copy. The production bundle/native stay untouched.
 const repaired = fs.readFileSync('oracle/adapters/ts.mjs', 'utf8');
 const replacement = ',\n        ...battle.damageFacts(hole)] };';
 assert.equal(repaired.split(replacement).length, 2);
 const oldBytes = repaired.replace(replacement, '] };');
 const scratch = path.join(directory, 'old-adapter');fs.mkdirSync(path.join(scratch, 'adapters'), { recursive: true });
 for (const file of ['sheets.generated.json', 'sheets.json', 'vocabulary.json']) fs.copyFileSync('oracle/' + file, path.join(scratch, file));
 const oldModule = path.join(scratch, 'adapters/ts.mjs');fs.writeFileSync(oldModule, oldBytes);
 const { pathToFileURL } = await import('node:url');
 const { Battle: OldBattle } = await import(pathToFileURL(oldModule));
 const oldTS = tsRun(horde, { BattleClass: OldBattle }), native = await lean.ask(horde), comparison = compareCase(horde, oldTS, native);
 write('missing-forwarding-control.json', { testCase: horde, ts: oldTS, native, comparison, adapterSha256: hash(oldModule) });
 accepted(oldTS);offer(native);assert.equal(oldTS.log.at(-1).state.creatures.warlock.hp, 7);
 assert.equal(oldTS.log.at(-1).state.ask.kind, 'command');assert.equal(comparison.status, 'DIFF');
 assert.throws(() => offer(oldTS), assert.AssertionError, 'the positive offer assertion must catch the missing forwarding');
 receipt.results.push({ name: 'missing-forwarding-control', status: 'DETECTED', scope: 'one adapter counterfactual, no engine mutation' });
 receipt.status = 'PASS';
} catch(error) {
 receipt.status = 'FAIL';receipt.error = { message: error.message, stack: error.stack };throw error;
} finally {
 lean.stop();receipt.after = fingerprints();write('receipt.json', receipt);
 assert.deepEqual(receipt.after, receipt.before, 'all qualified source/config/runtime bytes remain unchanged');
}
console.log(JSON.stringify({ status: receipt.status, results: receipt.results.map(r => ({ name: r.name, status: r.status })) }, null, 2));
