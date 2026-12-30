import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { plain } from './test-support/heroism-dying-cases.mjs';
import { checkTransition, checkRoll, checkQuestionCount, checkAutomaticWork } from './laws.mjs';
import { initialAcceptedLedgers, advanceAcceptedLedgers, assertAcceptedLedgers } from './accepted-ledgers.mjs';

for (const name of ['STABLE_EVIDENCE', 'ORACLE_ENGINE', 'ORACLE_LEAN', 'DND_REPO']) assert.ok(process.env[name], name);
const here = path.dirname(fileURLToPath(import.meta.url)), formal = path.resolve(here, '../..');
const directory = path.resolve(process.env.STABLE_EVIDENCE), engine = path.resolve(process.env.ORACLE_ENGINE);
const native = path.resolve(process.env.ORACLE_LEAN), fixture = path.join(here, 'test-support/stable-heroism.json');
fs.mkdirSync(directory, { recursive: true });
const write = (name, value) => fs.writeFileSync(path.join(directory, name), JSON.stringify(value, null, 2) + '\n');
const hash = filename => createHash('sha256').update(fs.readFileSync(filename)).digest('hex');
const revision = cwd => {
  const result = spawnSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr); return result.stdout.trim();
};
const frozen = JSON.parse(fs.readFileSync(fixture));
assert.equal(hash(fixture), '40d7ced8dfa3c566da7955b98e2bee0ccd054aae49b12d789e2d31517f2e520e');
assert.equal(frozen.inputs.length, 18);
const expectation = process.env.STABLE_EXPECTATION ?? 'repaired';
assert.ok(['gap', 'repaired'].includes(expectation), 'STABLE_EXPECTATION must be gap or repaired');
const expectedNativeSha256 = expectation === 'repaired' ? process.env.STABLE_NATIVE_SHA256
  : 'cfc406afc4e60ac249a70579d0fb5a3e1a9d126ef330bf3630ca24d52d64e061';
assert.match(expectedNativeSha256 ?? '', /^[a-f0-9]{64}$/, 'repaired mode requires exact STABLE_NATIVE_SHA256');
assert.equal(hash(native), expectedNativeSha256, 'native must match the externally supplied or historical hash');
const engineStamp = path.join(path.dirname(engine), 'commit');
assert.ok(revision(process.env.DND_REPO).startsWith(fs.readFileSync(engineStamp, 'utf8').trim()), 'engine revision stamp must match production checkout');
const inputs = [...frozen.inputs];
const failedThird = inputs.map((input, index) => index === 13 ? 'd20 9' : input);
const cases = [
  { name: 'stable-heroism-exact18', inputs, expected: expectation === 'repaired' ? 'ok' : 'DIFF', stable: true, tempHp: 3 },
  { name: 'quiet-stable-absent', inputs: [...inputs.slice(0, 15), 'end', 'end'], expected: 'ok', stable: true, tempHp: 0 },
  { name: 'quiet-stable-ended', inputs: [...inputs.slice(0, 17), 'attack bard', 'd20 15', 'dice 1', 'd20 1', 'end'], expected: 'ok', stable: true, tempHp: 0 },
  { name: 'unstable-unsuccessful-third', inputs: [...failedThird, 'd20 9'], expected: 'ok', stable: false, tempHp: 3 },
  { name: 'natural20-command', inputs: [...failedThird, 'd20 20', 'dodge'], expected: 'ok', stable: false, tempHp: 3, revived: true },
  { name: 'unstable-refusal-retry', inputs: [...failedThird, 'd20 15 15', 'd20 9'], expected: 'ok', stable: false, tempHp: 3, refusal: 18 },
];
const files = [fileURLToPath(import.meta.url), fixture, engine, engineStamp, native,
  ...fs.readdirSync(here, { recursive: true }).filter(name => name.endsWith('.mjs')).map(name => path.join(here, name)),
  ...['adapters/ts.mjs', 'compare.mjs', 'fuzz/duel.mjs', 'fuzz/laws.mjs', 'fuzz/accepted-ledgers.mjs',
    'fuzz/test-support/heroism-dying-engine.mjs', 'fuzz/test-support/heroism-dying-cases.mjs',
    'sheets.json', 'sheets.generated.json', 'vocabulary.json', 'vocabulary.generated.json'].map(name => path.join(formal, 'oracle', name)),
  ...fs.readdirSync(path.join(formal, 'Dnd'), { recursive: true }).filter(name => name.endsWith('.lean')).map(name => path.join(formal, 'Dnd', name)),
];
const hashes = () => Object.fromEntries([...new Set(files)].map(filename => [filename, hash(filename)]));
const receipt = { purpose: 'Stable scheduler qualification and matched controls; no production defect claim',
  expectation, expectedNativeSha256,
  sourceRevision: revision(process.env.DND_REPO), formalRevision: revision(formal), engine, native, node: process.version,
  before: hashes(), cases: [], limits: ['Quint MBT and MCP play not replaced or run by this probe',
    'Agreement uses the existing declared comparator normalizations, not raw pending-state parity',
    'Native public state does not expose Death Save counters or internal turn dispatch counts',
    'Quiet-state parity does not prove native visited the Stable Initiative slot',
    'Willing same-party Heroism target is an explicit caller premise, not inferred from Unconscious',
    'Observed actor entry/end submissions do not prove hidden same-amount grant multiplicity'] };
process.env.HEROISM_REAL_ENGINE = engine;
process.env.ORACLE_ENGINE = path.join(here, 'test-support/heroism-dying-engine.mjs');
process.chdir(formal);
const { Battle, play, opening } = await import('../adapters/ts.mjs');
const { br, transactions } = await import(pathToFileURL(process.env.ORACLE_ENGINE).href);
const { Lean } = await import('./duel.mjs');
const { compareCase } = await import('../compare.mjs');
const sheets = Object.assign({}, ...['sheets.generated.json', 'sheets.json'].map(name => JSON.parse(fs.readFileSync(path.join(formal, 'oracle', name)))));
write('sheets.json', sheets);
const lean = new Lean(native, path.join(directory, 'sheets.json'));
const snapshot = battle => plain({ runtime: br.snapshotBattle(battle.session.state), pending: battle.pending,
  observed: battle.observe(), actor: battle.actor, ask: battle.ask() });
const creature = state => state.runtime.combatants.find(c => c.combatantId === 'fighter');
try {
  for (const spec of cases) {
    const testCase = { ...frozen, inputs: [...spec.inputs] }, record = { name: spec.name, testCase, steps: [], operations: [], deathSaveRequests: [], refusals: [] };
    receipt.cases.push(record);
    const transactionStart = transactions.length;
    const battle = new Battle(testCase); record.opening = opening(battle);
    battle.onRoll = checkRoll; battle.onQuestionCount = checkQuestionCount; battle.onAutomaticWork = checkAutomaticWork;
    battle.acceptedFold = { advance: advanceAcceptedLedgers,
      value: initialAcceptedLedgers(testCase.roster, battle.sheets, battle.session.state, record.opening.state,
        battle.reactionAdmissions(), battle.resourceOpening()) };
    assertAcceptedLedgers(battle.acceptedFold.value);
    let inputIndex;
    battle.onAccepted = (before, after, operation, beforeSnapshot, afterSnapshot) => {
      checkTransition(before, after, operation, beforeSnapshot, afterSnapshot);
      record.operations.push(plain({ inputIndex, operation, before: beforeSnapshot, after: afterSnapshot,
        beforeTurnStart: before.currentTurnStart, afterTurnStart: after.currentTurnStart }));
    };
    for (inputIndex = 0; inputIndex < testCase.inputs.length; inputIndex++) {
      const input = testCase.inputs[inputIndex], before = snapshot(battle), rawBefore = plain({ state: battle.session.state, pending: battle.pending });
      if (before.ask.kind === 'death-save') record.deathSaveRequests.push({ inputIndex, input, ask: before.ask, lifecycle: creature(before).zeroHpLifecycle });
      const row = play(battle, input), after = snapshot(battle);
      assertAcceptedLedgers(battle.acceptedFold.value);
      record.steps.push({ input, before, row, after });
      write(spec.name + '.json', record);
      if (inputIndex === spec.refusal) {
        assert.equal(row.result, 'rejected', row.raw);
        assert.deepEqual(plain({ state: battle.session.state, pending: battle.pending }), rawBefore);
        assert.deepEqual(after, before); record.refusals.push({ inputIndex, input, reason: row.reason, fullStateUnchanged: true,
          before: rawBefore, after: plain({ state: battle.session.state, pending: battle.pending }) });
      } else assert.equal(row.result, 'accepted', `${spec.name} input${inputIndex + 1} ${input}: ${row.reason} ${row.raw}`);
      if (inputIndex === 13) {
        const saves = creature(after).zeroHpLifecycle.deathSaves;
        if (spec.stable) assert.equal(saves.tag, 'stable');
        else assert.deepEqual(saves, { tag: 'dying', deathSaves: { successes: 2, failures: 1 } });
        record.afterThirdSave = after;
      }
      if (input === 'heroism fighter') {
        assert.equal(after.observed.creatures.bard.slots[0], 1);
        assert.equal(after.observed.creatures.fighter.tempHp, 0);
        assert.ok(after.observed.creatures.bard.effects.includes('concentrating'));
        const grant = battle.session.state.combatants.get('fighter').activeEffects.find(e => e.kind === 'turnStartTemporaryHitPoints');
        assert.equal(grant?.amount, 3); assert.equal(grant.sourceCombatantId, 'bard'); record.actualGrant = plain(grant);
      }
    }
    record.final = snapshot(battle); const final = creature(record.final);
    assert.equal(final.hp, spec.revived ? 1 : 0); assert.equal(final.tempHp, spec.tempHp);
    assert.equal(battle.actor, spec.revived ? 'fighter' : 'friend'); assert.equal(battle.ask().kind, 'command');
    if (spec.stable) {
      assert.equal(final.zeroHpLifecycle.deathSaves.tag, 'stable'); assert.ok(final.conditions.includes('unconscious'));
      assert.equal(record.deathSaveRequests.length, 3);
      const last = testCase.inputs.length - 1;
      record.quietTraversal = record.operations.filter(operation => operation.inputIndex === last);
      const entries = record.quietTraversal.filter(operation => operation.before.currentActorId !== 'fighter' && operation.after.currentActorId === 'fighter');
      const ends = record.quietTraversal.filter(operation => operation.operation.subject?.command === 'endTurn' && operation.operation.subject.actorId === 'fighter');
      assert.equal(entries.length, 1); assert.equal(ends.length, 1);
      assert.equal(ends[0].beforeTurnStart, 'started'); assert.equal(ends[0].after.currentActorId, 'friend');
      if (spec.name !== 'stable-heroism-exact18') {
        assert.ok(!record.final.observed.creatures.bard.effects.includes('concentrating'));
        assert.ok(!record.final.observed.creatures.fighter.effects.includes('heroism'));
      }
      if (spec.name === 'quiet-stable-ended') {
        assert.equal(record.final.observed.creatures.bard.hp, 6);
        record.concentrationSave = record.steps.find(step => step.before.ask.kind === 'save' && step.before.ask.concentration);
        assert.equal(record.concentrationSave?.input, 'd20 1');
      }
    } else if (spec.revived) {
      assert.ok(final.dodging); assert.ok(!final.conditions.includes('unconscious'));
    } else assert.deepEqual(final.zeroHpLifecycle.deathSaves, { tag: 'dying', deathSaves: { successes: 2, failures: 2 } });
    record.native = await lean.ask(testCase); record.sdk = { log: [record.opening, ...record.steps.map(step => step.row)] };
    assert.equal(record.sdk.log.length, testCase.inputs.length + 1);
    assert.equal(record.native.log.length, testCase.inputs.length + 1);
    record.actualDeathSaves = record.steps.filter(step => step.before.ask.kind === 'death-save' && step.row.result === 'accepted')
      .map(step => ({ input: step.input, before: creature(step.before).zeroHpLifecycle, after: creature(step.after).zeroHpLifecycle }));
    record.comparison = compareCase(testCase, record.sdk, record.native);
    record.openingComparison = compareCase({ ...testCase, inputs: [] }, { log: [record.opening] }, { log: [record.native.log[0]] });
    assert.equal(record.openingComparison.status, 'ok');
    assert.equal(record.comparison.status, spec.expected, record.comparison.text ?? record.comparison.error);
    if (expectation === 'repaired') {
      const last = record.native.log.at(-1).state;
      assert.equal(last.creatures.fighter.hp, spec.revived ? 1 : 0);
      assert.equal(last.creatures.fighter.tempHp, spec.tempHp);
      assert.equal(last.actor, spec.revived ? 'fighter' : 'friend');
      assert.equal(last.ask.kind, 'command');
      assert.equal(last.round, 4);
    }
    if (spec.name === 'stable-heroism-exact18') {
      assert.deepEqual(testCase, frozen);
      record.prefixComparison = compareCase({ ...testCase, inputs: testCase.inputs.slice(0, -1) },
        { log: record.sdk.log.slice(0, -1) }, { log: record.native.log.slice(0, -1) });
      assert.equal(record.prefixComparison.status, 'ok');
      if (expectation === 'gap') {
        assert.equal(record.comparison.text, 'at input 18 "end": TS [fighter.tempHp: 0 -> 3] Lean []');
        assert.equal(record.native.log.at(-1).state.creatures.fighter.tempHp, 0);
      } else {
        const before = record.native.log.at(-2).state, after = record.native.log.at(-1).state;
        assert.equal(before.creatures.fighter.tempHp, 0);
        assert.equal(after.creatures.fighter.tempHp, 3);
        assert.equal(after.creatures.fighter.life, 'dying');
        assert.equal(before.actor, 'hostile');
        assert.equal(before.creatures.bard.concentrating, true);
        assert.equal(after.creatures.bard.concentrating, true);
        assert.deepEqual(after.creatures.bard.slots, [1]);
      }
    }
    for (const refused of record.refusals) {
      const index = refused.inputIndex; assert.equal(record.native.log[index + 1].result, 'rejected');
      assert.deepEqual(record.native.log[index + 1].state, record.native.log[index].state);
    }
    record.transactions = plain(transactions.slice(transactionStart).map(({ input, result }) => ({ operation: input.operation,
      tag: result.tag, frontier: result.frontier, holes: result.resolution?.envelope?.frontier?.holes })));
    if (record.actualGrant) {
      const asked = record.transactions.flatMap(transaction => transaction.holes ?? [])
        .find(hole => hole.spellTargetSpatialFactRequest?.requiresKnownWillingTarget);
      const request = asked?.spellTargetSpatialFactRequest; assert.ok(request);
      const answered = record.transactions.flatMap(transaction => transaction.operation.fills ?? [])
        .find(fill => fill.holeId === asked.holeId && fill.value === 'fighter' && fill.spatialFacts?.some(fact => fact.kind === 'spellTargetKnownWilling'));
      const willing = answered?.spatialFacts.find(fact => fact.kind === 'spellTargetKnownWilling');
      assert.equal(willing?.casterId, 'bard'); assert.equal(willing.targetId, 'fighter');
      assert.equal(willing.sourceProcedureRef, request.sourceProcedureRef);
      record.actualWillingRequestAndAnswer = { asked, answered };
    }
    record.acceptedLedgers = plain(battle.acceptedFold.value); record.status = 'PASS';
    write(spec.name + '.json', record);
  }
  receipt.status = expectation === 'repaired' ? 'PASS_REPAIRED_NATIVE_WITH_MATCHED_CONTROLS'
    : 'PASS_DIAGNOSTIC_WITH_REPRODUCED_FORMAL_GAP';
} catch (error) {
  receipt.status = 'BLOCKED'; receipt.error = { message: error.message, stack: error.stack }; process.exitCode = 1;
} finally {
  lean.stop(); receipt.after = hashes(); receipt.sourceRevisionAfter = revision(process.env.DND_REPO);
  assert.deepEqual(receipt.after, receipt.before, 'inputs and artifacts must remain unchanged');
  assert.equal(receipt.sourceRevisionAfter, receipt.sourceRevision);
  receipt.counts = { histories: receipt.cases.length, completedHistories: receipt.cases.filter(record => record.status === 'PASS').length,
    actualAgreements: receipt.cases.filter(record => record.status === 'PASS' && record.comparison.status === 'ok').length,
    exactHistoricalFaultReproductions: receipt.cases.filter(record => record.status === 'PASS' && record.comparison.status === 'DIFF').length,
    fullStateRefusalRetryControls: receipt.cases.reduce((sum, record) => sum + record.refusals.length, 0),
    completedBattles: 0, productionDefects: 0, repairs: 0, proofChanges: 0, mbtRuns: 0, mcpCalls: 0 };
  write('receipt.json', receipt);
  const summary = { status: receipt.status, expectation, expectedNativeSha256, sourceRevision: receipt.sourceRevision, engineSha256: hash(engine), nativeSha256: hash(native),
    fixtureSha256: hash(fixture), counts: receipt.counts,
    cases: receipt.cases.map(record => ({ name: record.name, status: record.status ?? 'BLOCKED', inputs: record.testCase.inputs.length,
      comparison: record.comparison?.status, text: record.comparison?.text, actualDeathSaves: record.actualDeathSaves?.length, deathSaveAnswerAttempts: record.deathSaveRequests.length })), error: receipt.error };
  write('summary.json', summary); console.log(JSON.stringify(summary));
}
