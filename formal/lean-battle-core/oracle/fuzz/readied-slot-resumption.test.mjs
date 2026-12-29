import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
const self = fileURLToPath(import.meta.url), core = fileURLToPath(new URL('../../', import.meta.url));
const repo = path.resolve(process.env.DND_REPO ?? path.join(core, '../..'));
process.chdir(core);
assert.equal(spawnSync('bash', [path.join(repo, 'scripts/assert-resource-lock.sh'), 'broad']).status, 0);
const enginePath = path.resolve(process.env.ORACLE_ENGINE);
const directory = process.env.READIED_SLOT_EVIDENCE ?? fs.mkdtempSync(path.join(os.tmpdir(), 'readied-slot-'));
fs.mkdirSync(directory, { recursive: true });
const hash = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const write = (name, value) => fs.writeFileSync(path.join(directory, name), JSON.stringify(value,
  (_key, item) => item instanceof Map ? { map: [...item] } : item instanceof Set ? { set: [...item] } : item, 2) + '\n');
const sources = ['spells-resolve-resources.ts', 'readied-release.ts', 'spells-resolve-save-gates.ts', 'spells-resolve-release.ts']
  .map(name => path.join(repo, 'packages/battle-runtime/src/battle-reducer', name));
const fingerprints = () => Object.fromEntries([self, enginePath, ...sources, 'oracle/adapters/ts.mjs', 'oracle/fuzz/accepted-ledgers.mjs', 'oracle/fuzz/reaction-ledger.mjs', 'oracle/fuzz/reaction-ledger.test.mjs',
  'oracle/sheets.generated.json', 'oracle/sheets.json'].map(file => [file, hash(file)]));
const rows = [
  { name: 'caster-shield-blocks-resumption', defender: 'A', shield: true, blocked: true },
  { name: 'caster-declines-completes', defender: 'A', shield: false },
  { name: 'other-defender-shields-completes', defender: 'C', shield: true },
  { name: 'readied-release-declined', declineReady: true },
];
const setup = () => ({ roster: [
  { id: 'B', sheet: 'evoker5', init: 30, team: 'foes', with: { level: 3, spells: ['chromatic-orb'], cantrips: [], slots: [2, 0] } },
  { id: 'A', sheet: 'evoker5', init: 25, team: 'party', with: { level: 3, spells: ['grease', 'shield'], cantrips: [], slots: [2, 0] } },
  { id: 'C', sheet: 'evoker5', init: 10, team: 'party', with: { level: 3, spells: ['shield'], cantrips: [], slots: [2, 0] } },
] });
async function execute(mode) {
  const { Battle, play } = await import('../adapters/ts.mjs');
  const { assertAcceptedLedgers, initialAcceptedLedgers, advanceAcceptedLedgers } = await import('./accepted-ledgers.mjs');
  const engine = await import(pathToFileURL(enginePath)), { br, sdk } = engine;
  const before = fingerprints(), receipt = { mode, status: 'FAIL', before, results: [],
    checkoutRevision: spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim(),
    engineBuildRevision: mode === 'clean' ? fs.readFileSync(path.join(path.dirname(enginePath), 'commit'), 'utf8').trim() : 'ephemeral-source-fault',
    native: { status: 'UNSUPPORTED', reason: 'Native oracle input grammar lacks Ready and Chromatic Orb; no paired trace claimed.' } };
  try {
    for (const row of mode === 'clean' ? rows : [rows[2]]) {
      const battle = new Battle(setup()), accepted = [], suppliedFacts = [], steps = [], ledgerProfiles = [];
      battle.acceptedFold = { advance: advanceAcceptedLedgers, value: initialAcceptedLedgers(setup().roster, battle.sheets, battle.session.state, battle.observe(), battle.reactionAdmissions(), battle.resourceOpening()) };
      const originalAccepted = battle.onAccepted;
      battle.onAccepted = (...args) => { originalAccepted?.(...args);accepted.push(structuredClone({ before: args[0], after: args[1], operation: args[2] })); };
      const originalFact = battle.tableFact;
      battle.tableFact = function(pending) {
        const hole = pending.frontier.holes?.[0], subject = pending.frontier.replaySubject;
        let operation;
        if (hole?.kind === 'targetChoice' && subject.command === 'releaseReadiedSpell') {
          const request = hole.spellTargetSpatialFactRequest;
          assert.equal(request.casterId, 'B');assert.equal(request.requiresExactDistance, true);
          assert.equal(request.requiresEnemyProximityQualification, true);assert.equal(request.rangeFeet, 90);
          assert.ok(hole.choices.includes(row.defender));
          operation = { kind: 'ordinarySubject', subject, fills: [{ kind: hole.kind, holeId: hole.holeId, value: row.defender, spatialFacts: [
            { kind: 'spellTarget', casterId: request.casterId, targetId: row.defender, sourceProcedureRef: request.sourceProcedureRef,
              distanceFeet: 30, cover: 'none', attackerCover: 'none' },
            { kind: 'rangedAttackEnemyProximity', attackerId: request.casterId, procedureRef: request.sourceProcedureRef, enemies: [] },
          ] }] };
        } else operation = originalFact.call(this, pending);
        suppliedFacts.push(structuredClone({ frontier: pending.frontier, operation }));return operation;
      };
      const capture = () => structuredClone({ state: battle.session.state, snapshot: br.snapshotBattle(battle.session.state),
        pending: battle.pending, adapterObservation: battle.observe() });
      const submit = (label, action, refused = false) => {
        const session = battle.session, pending = battle.pending, fold = battle.acceptedFold,
          state = structuredClone(session.state), pendingText = JSON.stringify(pending), before = capture();
        let output, failure;
        try { output = action(); } catch (error) { failure = { reason: error.reason, raw: error.raw, message: error.message }; }
        if (refused) {
          assert.ok(failure || output?.result === 'rejected', label);
          assert.equal(battle.session, session);assert.equal(battle.pending, pending);assert.equal(battle.acceptedFold, fold);
          assert.deepEqual(battle.session.state, state);assert.equal(JSON.stringify(battle.pending), pendingText);
        } else { assert.equal(failure, undefined, JSON.stringify(failure));if (output?.result) assert.equal(output.result, 'accepted', label); }
        assertAcceptedLedgers(battle.acceptedFold.value);
        ledgerProfiles.push(structuredClone({ resource: battle.acceptedFold.value.resource.uncovered, cast: battle.acceptedFold.value.cast.uncovered,
          reaction: battle.acceptedFold.value.reaction }));
        steps.push({ label, output, failure, before, after: capture() });return { output, failure };
      };
      const input = text => submit(text, () => play(battle, text)), c = id => battle.observe().creatures[id];
      let detected;
      try {
        const ready = battle.acts().find(act => act.presentation?.invocation?.spellId === 'chromatic_orb'
          && act.subject.mode?.tag === 'ready' && act.subject.mode.trigger === 'saveFailed');
        assert.ok(ready);assert.equal(ready.presentation.invocation.tag, 'spellSlot');
        submit('B readies actual offered Orb on failed save', () => battle.transact({ word: 'chromatic-orb/fire', targets: [] },
          { kind: 'ordinarySubject', subject: ready.subject, fills: [] }));
        assert.deepEqual(c('B').slots, [1, 0], 'Ready pays one slot on earlier turn');
        assert.equal(battle.observe().action, 0);assert.equal(battle.session.state.readiedSpells.size, 1);
        assert.equal(battle.session.state.combatants.get('B').concentration.sourceProcedureRef, ready.subject.procedureRef);
        input('end');assert.equal(battle.observe().actor, 'A');input('grease B');input('d20 2');
        assert.equal(battle.offer.decisionHole.trigger, 'saveFailed');assert.deepEqual(c('A').slots, [2, 0]);assert.equal(battle.observe().action, 1);
        if (row.declineReady) input('decline chromatic-orb');
        else {
          const release = battle.offer.choices.find(choice => choice.subject?.command === 'releaseReadiedSpell').subject;
          assert.equal(release.readiedSpellCasterId, 'B');assert.equal(release.procedureRef, ready.subject.procedureRef);
          submit('B releases offered readied Orb', () => battle.decide({ kind: 'resolve', responderId: 'B', choice: {
            kind: 'releaseReadiedSpell', procedureRef: release.procedureRef, fills: [] } },
          { ...battle.pending, word: 'chromatic-orb/fire', reaction: 'chromatic-orb', targets: [row.defender], interrupted: ['B'] }));
          assert.equal(battle.hole.kind, 'attackRoll');assert.equal(battle.hole.attackBonus, 5);
          submit('B hits with natural15 plus asked5', () => battle.answer(sdk.attackRollFill(battle.hole, { total: 20, naturalD20: 15 })));
          assert.equal(battle.offer.decisionHole.trigger, 'attackHit');assert.deepEqual(battle.offer.decisionHole.eligibleResponders, [row.defender]);
          input(row.shield ? 'shield' : 'decline shield');
          assert.deepEqual(c('B').slots, [1, 0], 'release never repays earlier slot');assert.equal(c('B').reaction, false);
          assert.deepEqual(c(row.defender).slots, row.shield ? [1, 0] : [2, 0]);
          assert.equal(c(row.defender).ac, row.shield ? 17 : 12);assert.equal(c(row.defender).reaction, !row.shield);
          assert.equal(battle.hole.kind, 'rolledDice');assert.equal(battle.hole.critical, false);
          const damageHole = battle.hole;
          if (row.defender === 'C') submit('wrong dice refused without changing payment or pending damage',
            () => battle.answer(sdk.damageRollFillWithGroups(damageHole, [[1]])), true);
          const damageFill = sdk.damageRollFillWithGroups(damageHole, [[1, 2, 3]]);
          const outcome = submit('distinct lawful Orb damage then Grease resumption', () => battle.answer(damageFill), !!row.blocked);
          if (row.blocked) {
            assert.equal(outcome.failure.reason, 'bad-dice');
            assert.equal(outcome.failure.raw, 'staleSubject: This turn has already expended a Spell Slot.');
            assert.deepEqual(c('A').slots, [1, 0]);assert.equal(c('A').hp, 20);assert.equal(c('A').ac, 17);
            assert.equal(battle.observe().action, 1);assert.equal(battle.hole.holeId, damageHole.holeId);
            assert.ok(!c('B').effects.includes('prone'));
          }
        }
        if (!row.blocked) {
          assert.equal(battle.pending, null);assert.equal(battle.observe().action, 0);
          assert.deepEqual(c('A').slots, [1, 0], 'completed Grease pays exactly once');
          assert.deepEqual(c('B').slots, [1, 0], 'release or decline never repays Ready');
          assert.deepEqual(c('C').slots, row.defender === 'C' && row.shield ? [1, 0] : [2, 0]);
          assert.equal(c('A').hp, row.defender === 'A' ? 14 : 20);assert.equal(c('C').hp, row.defender === 'C' ? 14 : 20);
          assert.ok(c('B').effects.includes('prone'));
          assert.equal(battle.session.state.readiedSpells.has('B'), !!row.declineReady, 'completed release removes held spell');
          assert.equal(!!battle.session.state.combatants.get('B').concentration, !!row.declineReady);assert.equal(c('B').reaction, !!row.declineReady);
        }
      } catch (error) { detected = { message: error.message, stack: error.stack }; }
      const hits = engine.readiedSlotFaultProbe?.hits ?? 0;
      write(row.name + '.json', { row, setup: setup(), steps, accepted, suppliedFacts, ledgerProfiles, detected, faultHits: hits });
      if (mode === 'clean') assert.equal(detected, undefined, detected?.stack);
      else { assert.ok(hits > 0);assert.ok(detected);assert.ok(detected.message.includes(({ 'free-ready': 'Ready pays one slot',
        'free-grease': 'completed Grease pays exactly once', 'retained-ready': 'completed release removes held spell' })[mode]), detected.message); }
      receipt.results.push({ name: row.name, status: mode !== 'clean' ? 'FAULT-DETECTED' : row.blocked ? 'KNOWN-1716-RESUMPTION-BLOCKED' : 'PASS',
        runtimeOperations: accepted.length, ledgerChecks: steps.length, externalInputs: steps.length, faultHits: hits, detected: detected?.message });
    }
    receipt.status = 'PASS';
  } finally { receipt.after = fingerprints();write('receipt.json', receipt);assert.deepEqual(receipt.after, before); }
  console.log(JSON.stringify(receipt.results));
}
async function buildFault(name) {
  const { build } = await import(pathToFileURL(path.join(repo, 'node_modules/esbuild/lib/main.js')));
  const source = name === 'retained-ready' ? sources[1] : name === 'free-ready' ? sources[3] : sources[0], original = fs.readFileSync(source, 'utf8'), before = hash(source);
  let from, to;
  if (name === 'retained-ready') { from = '  readiedSpells.delete(casterId);';to = '  readiedSlotFaultProbe.hits++;'; }
  else if (name === 'free-ready') { from = '      ...expendSpellSlot(state, actorId, resource),';to = '      ...(readiedSlotFaultProbe.hits++, state),'; }
  else {
    from = '  const slotted = expendSpellSlot(\n    afterPriorConcentration,\n    input.actorId,\n    resource,\n  );';
    to = '  const slotted = (readiedSlotFaultProbe.hits++, afterPriorConcentration);';
  }
  assert.equal(original.split(from).length, 2);let loads = 0;
  const outfile = path.join(directory, name + '.mjs'), entry = fs.readFileSync('oracle/adapters/engine-entry.ts', 'utf8')
    + `\nexport { readiedSlotFaultProbe } from ${JSON.stringify(source)};\n`;
  await build({ stdin: { contents: entry, loader: 'ts', resolveDir: path.join(repo, 'packages/character-battle-runtime/src') },
    bundle: true, platform: 'node', format: 'esm', target: 'node22', logLevel: 'warning', outfile,
    plugins: [{ name, setup(api) { api.onLoad({ filter: /(?:spells-resolve-resources|readied-release|spells-resolve-release)\.ts$/ }, args => {
      if (args.path !== source) return;loads++;
      return { contents: 'export const readiedSlotFaultProbe = { hits: 0 };\n' + original.replace(from, to), loader: 'ts' };
    }); } }] });
  assert.equal(loads, 1);assert.equal(hash(source), before);
  return { name, outfile, source, sourceSha256: before, engineSha256: hash(outfile), loads };
}
if (process.argv[2] === '--child') await execute(process.argv[3]);
else {
  const run = (mode, engine) => {
    const childDirectory = path.join(directory, mode);fs.mkdirSync(childDirectory, { recursive: true });
    const child = spawnSync(process.execPath, [self, '--child', mode], { encoding: 'utf8', timeout: 90_000,
      env: { ...process.env, ORACLE_ENGINE: engine, READIED_SLOT_EVIDENCE: childDirectory } });
    fs.writeFileSync(path.join(childDirectory, 'stdout.log'), child.stdout ?? '');fs.writeFileSync(path.join(childDirectory, 'stderr.log'), child.stderr ?? '');
    write(mode + '-command.json', { engine, status: child.status, signal: child.signal, error: child.error?.message });assert.equal(child.status, 0, child.stderr);
  };
  run('clean', enginePath);const faults = [];
  for (const name of ['free-ready', 'free-grease', 'retained-ready']) { const fault = await buildFault(name);faults.push(fault);run(name, fault.outfile); }
  write('fault-builds.json', faults);
  console.log('Readied Orb interrupting Grease: three completed controls, known paid-Shield resumption refusal, three reached source faults.');
}
