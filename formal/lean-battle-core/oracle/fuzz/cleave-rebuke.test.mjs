// SRD equipment.md98, spells.md3129–3134, glossary927/1507 and A190.
// Primary damage has begun; fresh Cleave has not. No production rules are replaced.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
assert.equal(process.env.CLEAVE_REBUKE_QUALIFY, '1');
assert.ok(process.env.ORACLE_ENGINE && process.env.ORACLE_LEAN);
const core = fileURLToPath(new URL('../../', import.meta.url));
process.chdir(core);
assert.equal(spawnSync('bash', [path.resolve(core, '../../scripts/assert-resource-lock.sh'), 'broad']).status, 0);
const directory = process.env.CLEAVE_REBUKE_EVIDENCE_DIR ?? fs.mkdtempSync(path.join(os.tmpdir(), 'cleave-rebuke-'));
fs.mkdirSync(directory, { recursive: true });
const write = (name, value) => fs.writeFileSync(path.join(directory, name), JSON.stringify(value, (_k, x) => x instanceof Map ? { map: [...x] } : x instanceof Set ? { set: [...x] } : x, 2) + '\n');
const hash = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const read = file => JSON.parse(fs.readFileSync(file));
const originalEngine = path.resolve(process.env.ORACLE_ENGINE);
process.env.CLEAVE_REBUKE_REAL_ENGINE = originalEngine;
process.env.ORACLE_ENGINE = fileURLToPath(new URL('./test-support/cleave-rebuke-engine.mjs', import.meta.url));
const files = [fileURLToPath(import.meta.url), process.env.ORACLE_ENGINE, originalEngine, process.env.ORACLE_LEAN,
 'oracle/adapters/ts.mjs', 'oracle/cases/port-cleave.json',
 'oracle/sheets.generated.json', 'oracle/sheets.json', 'oracle/vocabulary.generated.json', 'oracle/vocabulary.json'];
const fingerprints = () => Object.fromEntries(files.map(f => [f, hash(f)]));
const receipt = { status: 'BLOCKED', node: process.version, cwd: core,
 revision: spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim(),
 productionRevision: spawnSync('git', ['-C', process.env.DND_REPO, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim(),
 before: fingerprints(), results: [] };
const { Battle, opening, play } = await import('../adapters/ts.mjs');
const { transactions } = await import('./test-support/cleave-rebuke-engine.mjs');
const { Lean } = await import('./duel.mjs');
const { compareCase } = await import('../compare.mjs');
const sheetFile = path.join(directory, 'sheets.json');
write('sheets.json', { ...read('oracle/sheets.generated.json'), ...read('oracle/sheets.json') });
const lean = new Lean(process.env.ORACLE_LEAN, sheetFile);
const primary = ['attack caster', 'd20 15', 'dice 5'];
const followUp = ['mastery-cleave @second:near-mastery-cleave', 'd20 15', 'dice 5'];
const fixture = initialHp => {
 const base = read('oracle/cases/port-cleave.json');
 return { about: 'Fresh Cleave after primary-hit Hellish Rebuke; A190.', roster: [
  { ...base.roster[0], hp: initialHp, team: 'party' },
  { id: 'caster', sheet: 'warlock1', init: 20, team: 'foes' },
  { id: 'ally', sheet: 'fighter5', init: 15, team: 'party' },
  { id: 'second', sheet: 'skeleton', init: 5, team: 'foes' },
 ] };
};
function tsRun(testCase) {
 const start = transactions.length, battle = new Battle(testCase), log = [opening(battle)], frontiers = [], refusals = [];
 for (const input of testCase.inputs) {
  const session = battle.session, pending = battle.pending;
  const state = structuredClone(session.state), pendingValue = structuredClone(pending);
  const row = play(battle, input);
  if (row.result === 'rejected') {
   assert.equal(battle.session, session); assert.equal(battle.pending, pending);
   assert.deepEqual(battle.session.state, state); assert.deepEqual(battle.pending, pendingValue);
   assert.deepEqual(row.state, log.at(-1).state);
   refusals.push({ input, actor: row.state.actor, reason: row.reason, sameSession: true, samePending: true, fullStateUnchanged: true });
  }
  log.push(row);
  frontiers.push(structuredClone({ ask: battle.ask(), pending: battle.pending }));
 }
 return { battle, log, frontiers, refusals, transactions: transactions.slice(start) };
}
function accepted(output) {
 assert.equal(output.error, undefined, 'setup failure is not a reached battle');
 assert.ok(output.log.length > 1);
 assert.ok(output.log.slice(1).every(row => row.result === 'accepted'), JSON.stringify(output.log));
}
const resultingState = record => record.result.tag === 'needsHoles' ? record.result.resolution.session.state : record.result.session?.state;
try {
 for (const initialHp of [1, 5]) for (const saveFace of [1, 20]) {
  const remainingHp = Math.max(0, initialHp - (saveFace === 20 ? 2 : 4));
  const testCase = { ...fixture(initialHp), inputs: [...primary, 'hellish-rebuke', `d20 ${saveFace}`, 'dice 2 2', ...(remainingHp ? followUp : [])] };
  const ts = tsRun(testCase), native = await lean.ask(testCase), comparison = compareCase(testCase, ts, native);
  const name = `hp${initialHp}-save${saveFace}`;
  write(name + '.json', { testCase, ts: { ...ts, battle: undefined, rawEnd: ts.battle.session.state }, native, comparison });
  accepted(ts); accepted(native); assert.equal(comparison.status, 'ok', comparison.text);
  for (const output of [ts, native]) {
   const atOffer = output.log[3].state;
   assert.equal(atOffer.creatures.caster.hp, 2, 'primary damage occurs before Rebuke');
   assert.equal(atOffer.creatures.fighter.hp, initialHp);
   assert.deepEqual(atOffer.ask, { kind: 'reaction', by: 'caster', options: ['hellish-rebuke'] });
   const end = output.log.at(-1).state;
   assert.equal(end.creatures.fighter.hp, remainingHp);
   assert.equal(end.creatures.fighter.life, remainingHp ? 'alive' : 'dying');
   if (!remainingHp) for (const condition of ['unconscious', 'incapacitated']) assert.ok(end.creatures.fighter.effects.includes(condition));
   assert.equal(end.creatures.caster.hp, 2);
   assert.equal(end.creatures.second.hp, remainingHp ? 8 : 13, 'Cleave damage omits positive ability modifier');
   assert.equal(end.ask.kind, 'command');
   assert.equal(output.log[4].state.creatures.caster.reaction, false, 'accepted Reaction spent before own-turn reset');
   if (remainingHp) assert.deepEqual(output.log[7].state.ask, { kind: 'attack-roll', by: 'fighter', against: 'second', mode: 'normal', extra: [0, 0] });
  }
  const payment = ts.transactions.find(t => t.input.operation.subject?.reactorId === 'caster' && t.input.operation.fills?.some(f => f.kind === 'rolledDice'));
  assert.ok(payment, 'actual accepted Rebuke damage operation');
  const afterRebuke = resultingState(payment);
  assert.ok(afterRebuke);
  assert.equal(afterRebuke.combatants.get('caster').reactionAvailable, false);
  assert.deepEqual(afterRebuke.combatants.get('caster').origin.spellcasting.spellSlots, [{ slotPool: 'pactMagic', spellLevel: 1, count: 1, expended: 1 }]);
  assert.equal(afterRebuke.combatants.get('fighter').hp, remainingHp);
  const holes = ts.frontiers.flatMap(f => f.pending?.frontier.holes ?? []);
  if (!remainingHp) {
   assert.equal(afterRebuke.combatants.get('fighter').standaloneConditions.unconscious, true);
   assert.equal(afterRebuke.combatants.get('fighter').zeroHpLifecycle.deathSaves.tag, 'dying');
   assert.ok(!holes.some(h => /cleave/.test(h.holeId)), 'no fresh Cleave decision or attack roll after downing');
  } else {
   const roll = holes.find(h => h.holeId === 'battle:weapon-mastery-cleave:attack-roll');
   assert.ok(roll, 'survivor actually reaches Cleave attack roll');
   assert.equal(roll.attack.damageAbilityModifier, 0);
   const target = ts.transactions.flatMap(t => t.input.operation.fills ?? []).find(f => f.kind === 'targetChoice' && f.holeId === 'battle:weapon-mastery-cleave:target');
   assert.ok(target); assert.equal(target.value, 'second');
  }
  receipt.results.push({ name, status: 'PASS', initialHp, saveFace, remainingHp, outcome: remainingHp ? 'surviving-cleave-completed' : 'downed-no-fresh-cleave' });
 }

 // The native protocol has no standalone Cleave verb outside an offer.
 // Keep that unsupported shape explicit; do not call it an ordinary refusal.
 for (const saveFace of [1, 20]) {
  const prefix = [...primary, 'hellish-rebuke', `d20 ${saveFace}`, 'dice 2 2'];
  const testCase = { ...fixture(1), inputs: [...prefix, 'd20 15', 'end'] };
  const ts = tsRun(testCase), native = await lean.ask(testCase), comparison = compareCase(testCase, ts, native);
  const name = `downed-stale-save${saveFace}`;
  const staleCase = { ...fixture(1), inputs: [...prefix, followUp[0], 'end'] };
  const staleTS = tsRun(staleCase);
  write(name + '.json', { testCase, ts: { ...ts, battle: undefined, rawEnd: ts.battle.session.state }, native, comparison,
   staleCleave: { scope: 'TS adapter only; native has no standalone Cleave verb outside an offer', testCase: staleCase,
    ts: { ...staleTS, battle: undefined, rawEnd: staleTS.battle.session.state } } });
  assert.equal(native.error, undefined);
  // After automatic dying-turn advancement this is a stale-command safety
  // check, not an incapacity-specific command that the dying actor was offered.
  for (const output of [ts, native, staleTS]) {
   assert.equal(output.log[6].state.ask.kind, 'command');
   assert.equal(output.log[6].state.actor, 'caster');
   assert.equal(output.log[7].result, 'rejected');
   assert.deepEqual(output.log[7].state, output.log[6].state);
   assert.equal(output.log[8].result, 'accepted', 'legal end recovers after refusal');
   assert.equal(output.log[8].state.actor, 'ally');
   assert.equal(output.log[8].state.ask.kind, 'command');
   assert.equal(output.log[8].state.creatures.second.hp, 13);
  }
  assert.equal(ts.refusals.length, 1); assert.equal(staleTS.refusals.length, 1);
  assert.equal(comparison.status, 'ok', comparison.text);
  receipt.results.push({ name, status: 'PASS', pairedRollRefusal: ts.refusals,
   tsOnlyStaleCleaveRefusal: staleTS.refusals, nativePreservation: 'whole public observation only', recoveryActor: 'ally' });
 }
 {
  const testCase = { ...fixture(1), inputs: [...primary, 'decline hellish-rebuke', ...followUp] };
  const ts = tsRun(testCase), native = await lean.ask(testCase), comparison = compareCase(testCase, ts, native);
  write('declined-rebuke.json', { testCase, ts: { ...ts, battle: undefined, rawEnd: ts.battle.session.state }, native, comparison });
  accepted(ts); accepted(native); assert.equal(comparison.status, 'ok', comparison.text);
  for (const output of [ts, native]) {
   const state = output.log.at(-1).state;
   assert.equal(state.ask.kind, 'command'); assert.equal(state.creatures.fighter.hp, 1);
   assert.equal(state.creatures.caster.hp, 2); assert.equal(state.creatures.second.hp, 8);
   assert.equal(state.creatures.caster.reaction, true); assert.deepEqual(state.creatures.caster.slots, [1]);
   assert.deepEqual(output.log[5].state.ask, { kind: 'attack-roll', by: 'fighter', against: 'second', mode: 'normal', extra: [0, 0] });
  }
  receipt.results.push({ name: 'declined-rebuke', status: 'PASS', outcome: 'legal-cleave-completed-with-caster-resources-preserved' });
 }
 receipt.status = 'PASS';
} catch (error) {
 receipt.status = 'FAIL'; receipt.error = { message: error.message, stack: error.stack }; throw error;
} finally {
 lean.stop(); receipt.after = fingerprints(); write('receipt.json', receipt);
 assert.deepEqual(receipt.after, receipt.before, 'source/config/runtime bytes remain unchanged');
}
console.log(JSON.stringify(receipt.results));
