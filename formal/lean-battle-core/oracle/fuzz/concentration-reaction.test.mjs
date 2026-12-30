import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const self = fileURLToPath(import.meta.url);
const core = fileURLToPath(new URL('../../', import.meta.url));
const repo = path.resolve(process.env.DND_REPO ?? path.join(core, '../..'));
process.chdir(core);
assert.equal(spawnSync('bash', [path.join(repo, 'scripts/assert-resource-lock.sh'), 'broad']).status, 0);
assert.ok(process.env.ORACLE_ENGINE && process.env.ORACLE_LEAN);
const directory = process.env.CONCENTRATION_REACTION_EVIDENCE ?? fs.mkdtempSync(path.join(os.tmpdir(), 'concentration-reaction-'));
fs.mkdirSync(directory, { recursive: true });
const hash = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const read = file => JSON.parse(fs.readFileSync(file));
const write = (name, data) => fs.writeFileSync(path.join(directory, name), JSON.stringify(data,
  (_key, value) => value instanceof Map ? { map: [...value] } : value instanceof Set ? { set: [...value] } : value, 2) + '\n');
const sourcePath = path.join(repo, 'packages/battle-runtime/src/battle-reducer/damage-apply.ts');
const enginePath = path.resolve(process.env.ORACLE_ENGINE);
const fingerprints = () => Object.fromEntries([self, sourcePath, enginePath, process.env.ORACLE_LEAN,
  'oracle/adapters/ts.mjs', 'oracle/fuzz/accepted-ledgers.mjs', 'oracle/sheets.generated.json', 'oracle/sheets.json']
  .map(file => [file, hash(file)]));

const scenarios = [
  { name: 'soaked-success', hp: 20, dice: [2, 2], dex: 20, con: 20, damage: 1, finalHp: 20, tempHp: 5, concentrating: true },
  { name: 'soaked-failure', hp: 20, dice: [2, 2], dex: 20, con: 1, damage: 1, finalHp: 20, tempHp: 5, concentrating: false },
  { name: 'zero-damage', hp: 20, dice: [1, 1], dex: 20, con: null, damage: 0, finalHp: 20, tempHp: 6, concentrating: true },
  { name: 'decline', hp: 20, decline: true, con: null, damage: 0, finalHp: 20, tempHp: 6, concentrating: true },
  { name: 'survive-success', hp: 5, dice: [10, 10], dex: 1, con: 20, damage: 10, finalHp: 1, tempHp: 0, concentrating: true },
  { name: 'survive-failure', hp: 5, dice: [10, 10], dex: 1, con: 1, damage: 10, finalHp: 1, tempHp: 0, concentrating: false },
  { name: 'drop-success', hp: 2, dice: [10, 10], dex: 1, con: 20, damage: 10, finalHp: 0, tempHp: 0, concentrating: false, knownExtraQuestion: true },
  { name: 'drop-failure', hp: 2, dice: [10, 10], dex: 1, con: 1, damage: 10, finalHp: 0, tempHp: 0, concentrating: false, knownExtraQuestion: true },
];
const setup = hp => ({ about: 'Actual False Life and Expeditious Retreat; red Dragonborn Wizard hit by Hellish Rebuke.', roster: [
  { id: 'caster', sheet: 'evoker5', init: 25, hp, team: 'party', with: { content: true, level: 3, maxHp: 20,
    spells: ['false-life', 'expeditious-retreat'], cantrips: [], slots: [4, 2], species: 'dragonborn', ancestry: 'red', resistances: ['fire'] } },
  { id: 'warlock', sheet: 'warlock1', init: 18, team: 'foes' },
  { id: 'friend', sheet: 'fighter1', init: 10, team: 'party' },
] });
const prefix = ['false-life', 'dice 1 1', 'end', 'end', 'end', 'expeditious-retreat', 'attack warlock', 'd20 15', 'dice 1'];

async function execute(mode) {
  const { Duel, Lean } = await import('./duel.mjs');
  const { play } = await import('../adapters/ts.mjs');
  const { assertAcceptedLedgers } = await import('./accepted-ledgers.mjs');
  const engine = await import(pathToFileURL(enginePath));
  const before = fingerprints();
  const receipt = { mode, status: 'FAIL', checkoutRevision: spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim(),
    engineBuildRevision: fs.existsSync(path.join(path.dirname(enginePath), 'commit')) ? fs.readFileSync(path.join(path.dirname(enginePath), 'commit'), 'utf8').trim() : 'isolated-source-fault',
    before, results: [] };
  write('sheets.json', { ...read('oracle/sheets.generated.json'), ...read('oracle/sheets.json') });
  const lean = new Lean(process.env.ORACLE_LEAN, path.join(directory, 'sheets.json'));
  const selected = mode === 'clean' ? scenarios : scenarios.filter(row => row.name === ({ 'missing-soaked-save': 'soaked-success', 'spurious-zero-save': 'zero-damage', 'retained-failed-effect': 'soaked-failure' })[mode]);
  assert.ok(selected.length > 0);
  try {
    for (const row of selected) {
      const initial = setup(row.hp), duel = new Duel(null, initial, {});
      assert.equal((await duel.open()).status, 'ok');
      const battle = duel.battle, log = [...duel.log], frontiers = [], acceptedTransitions = [], ledgerProfiles = [], suppliedFacts = [];
      const expeditiousOffer = battle.acts().find(act => battle.matches(act, 'expeditious-retreat'));
      assert.ok(expeditiousOffer);
      const originalFact = battle.tableFact;
      battle.tableFact = function(pending) {
        const operation = originalFact.call(this, pending);
        suppliedFacts.push(structuredClone({ frontier: pending.frontier, operation }));
        return operation;
      };
      const originalAccepted = battle.onAccepted;
      const capture = state => ({ currentActorId: state.currentActorId, round: state.round, currentTurnStart: state.currentTurnStart,
        caster: state.combatants.get('caster'), warlock: state.combatants.get('warlock') });
      battle.onAccepted = (...args) => {
        originalAccepted(...args);
        acceptedTransitions.push({ operation: structuredClone(args[2]), before: structuredClone(capture(args[0])), after: structuredClone(capture(args[1])) });
      };
      const inputs = [];
      const submit = input => {
        const beforeState = structuredClone(battle.session.state), beforePending = JSON.stringify(battle.pending),
          session = battle.session, pending = battle.pending, fold = battle.acceptedFold;
        const output = play(battle, input);
        inputs.push(input);log.push(output);
        frontiers.push(structuredClone({ input, pending: battle.pending, rawCommitted: capture(battle.session.state) }));
        if (output.result === 'rejected') {
          assert.equal(battle.session, session);assert.equal(battle.pending, pending);assert.equal(battle.acceptedFold, fold);
          assert.deepEqual(battle.session.state, beforeState);assert.equal(JSON.stringify(battle.pending), beforePending);
        }
        assertAcceptedLedgers(battle.acceptedFold.value);
        ledgerProfiles.push({ input, resource: battle.acceptedFold.value.resource.uncovered, cast: battle.acceptedFold.value.cast.uncovered });
        return output;
      };
      for (const input of prefix) assert.equal(submit(input).result, 'accepted', input);
      assert.equal(log[2].state.creatures.caster.tempHp, 6);
      assert.deepEqual(log[2].state.creatures.caster.slots, [3, 2]);
      assert.ok(log[6].state.creatures.caster.effects.includes('expeditious-retreat'));
      const castSource = battle.session.state.combatants.get('caster');
      assert.equal(castSource.concentration.sourceProcedureRef, expeditiousOffer.subject.procedureRef);
      const castWitness = { subject: expeditiousOffer.subject, concentration: castSource.concentration,
        effects: castSource.activeEffects.filter(effect => effect.sourceProcedureRef === expeditiousOffer.subject.procedureRef) };
      assert.equal(castWitness.effects.length, 1);assert.ok(castWitness.effects[0].effectRef);
      assert.deepEqual(log[6].state.creatures.caster.slots, [2, 2]);
      assert.deepEqual(battle.ask(), { kind: 'reaction', by: 'warlock', options: ['hellish-rebuke'] });
      assert.equal(log.at(-1).state.creatures.warlock.hp, 7);
      const attackFacts = suppliedFacts.find(entry => entry.frontier.holes?.some(hole => hole.holeId === 'battle:attack:target'));
      const targetHole = attackFacts.frontier.holes.find(hole => hole.holeId === 'battle:attack:target');
      assert.equal(targetHole.damageTakenReactionRequests.length, 1);
      const request = targetHole.damageTakenReactionRequests[0];
      assert.equal(request.reactorId, 'warlock');assert.equal(request.damageSourceId, 'caster');
      assert.equal(request.rangeFeet, 60);assert.equal(request.requiresVisibleSource, true);
      const targetFill = attackFacts.operation.fills.find(fill => fill.kind === 'targetChoice');
      assert.equal(targetFill.value, 'warlock');
      assert.deepEqual(targetFill.spatialFacts.filter(fact => fact.kind === 'damageSourceWithinReactionRange'), [{
        kind: request.kind, reactorId: request.reactorId, damageSourceId: request.damageSourceId,
        sourceProcedureRef: request.sourceProcedureRef, rangeFeet: request.rangeFeet, reactorCanSeeSource: true }]);
      const saveAt = log.length;
      if (row.decline) assert.equal(submit('decline hellish-rebuke').result, 'accepted');
      else for (const input of ['hellish-rebuke', `d20 ${row.dex}`, `dice ${row.dice.join(' ')}`]) assert.equal(submit(input).result, 'accepted', input);
      if (!row.decline) assert.equal(log[saveAt].state.creatures.warlock.reaction, false, 'actual accepted Rebuke spends Reaction before later own-turn reset');
      const atDamage = { ruleRequiresSave: row.damage > 0 && row.finalHp > 0, ask: structuredClone(battle.ask()), pending: structuredClone(battle.pending), rawCommitted: structuredClone(capture(battle.session.state)) };
      const ruleRequiresSave = row.damage > 0 && row.finalHp > 0;
      const mustSave = ruleRequiresSave || row.knownExtraQuestion === true;
      let contractFailure;
      try {
        assert.equal(battle.ask().concentration === true, mustSave, 'damage eligibility: absorbed positive damage saves; zero damage does not');
        if (mustSave) {
          const hole = battle.pending.frontier.holes.find(hole => hole.kind === 'concentrationSavingThrow');
          assert.equal(hole.damageAmount, row.damage);assert.equal(hole.dc, 10);assert.equal(hole.combatantId, 'caster');
        }
      } catch(error) { contractFailure = error; }
      if (!contractFailure && row.con !== null) {
        if (row.name === 'soaked-success') {
          assert.equal(submit('dice 1').result, 'rejected', 'wrong answer must leave real pending save and resources untouched');
        }
        assert.equal(submit(`d20 ${row.con}`).result, 'accepted');
      }
      if (!contractFailure) {
        const settled = log.at(-1).state, caster = settled.creatures.caster, warlock = settled.creatures.warlock;
        try {
          assert.equal(caster.hp, row.finalHp);assert.equal(caster.tempHp, row.tempHp);
          assert.equal(caster.effects.includes('concentrating'), row.concentrating, 'failed save or unconsciousness ends Concentration');
          assert.equal(caster.effects.includes('expeditious-retreat'), row.concentrating, 'actual sourced effect ends with Concentration');
          assert.equal(battle.session.state.combatants.get('caster').concentration !== null, row.concentrating);
          assert.equal(battle.session.state.combatants.get('caster').activeEffects.some(effect => effect.effectRef === castWitness.effects[0].effectRef), row.concentrating);
          assert.equal(caster.life, row.finalHp ? 'alive' : 'dying');
          assert.equal(warlock.reaction, Boolean(row.decline || row.finalHp === 0));
          if (row.finalHp === 0) assert.equal(settled.actor, 'warlock', 'downed caster auto-ends and next actor regains Reaction');assert.deepEqual(warlock.slots, [row.decline ? 1 : 0]);
          assert.equal(warlock.hp, 7);assert.deepEqual(caster.slots, [2, 2]);
        } catch(error) { contractFailure = error; }
      }
      if (mode !== 'clean') {
        assert.ok(engine.concentrationReactionFaultProbe.hits > 0, 'isolated source fault must actually run');
        assert.ok(contractFailure, 'same behavioral assertion must detect the reached fault');
        const record = { name: row.name, status: 'DETECTED', hits: engine.concentrationReactionFaultProbe.hits, failure: contractFailure.message };
        write(row.name + '.json', { row, testCase: { ...initial, inputs }, ts: { log, frontiers, acceptedTransitions, atDamage, ledgerProfiles, suppliedFacts, castWitness }, fault: record });
        receipt.results.push(record);continue;
      }
      if (contractFailure) throw contractFailure;
      if (!row.knownExtraQuestion) assert.equal(submit('end').result, 'accepted');
      const testCase = { ...initial, inputs };
      const nativeCase = row.knownExtraQuestion ? { ...testCase, inputs: inputs.slice(0, -1) } : testCase;
      const native = await lean.ask(nativeCase);
      assert.equal(native.error, undefined);
      const { compareCase } = await import('../compare.mjs');
      const comparison = row.knownExtraQuestion
        ? compareCase(nativeCase, { log: log.slice(0, nativeCase.inputs.length + 1) }, native)
        : compareCase(testCase, { log }, native);
      if (!row.knownExtraQuestion) assert.equal(comparison.status, 'ok', comparison.text);
      else {
        assert.equal(comparison.status, 'DIFF');
        assert.ok(comparison.text.startsWith('at input 12 "dice 10 10": TS [turn: caster, round 2; asks: save by caster con]'), comparison.text);
        assert.ok(native.log.slice(1).every(step => step.result === 'accepted'));
        const nativeDamage = native.log[saveAt + 2].state;
        assert.equal(nativeDamage.ask.kind, 'command');assert.equal(nativeDamage.actor, 'warlock');
        assert.equal(nativeDamage.creatures.caster.hp, 0);assert.equal(nativeDamage.creatures.caster.tempHp, 0);
        assert.equal(nativeDamage.creatures.caster.life, 'dying');
        assert.equal(nativeDamage.creatures.warlock.reaction, true);assert.deepEqual(nativeDamage.creatures.warlock.slots, [0]);
        assert.ok(!nativeDamage.creatures.caster.effects.includes('concentrating'));
        assert.ok(!nativeDamage.creatures.caster.effects.includes('expeditious-retreat'));
      }
      const record = { name: row.name, status: row.knownExtraQuestion ? 'KNOWN-507-7' : 'PASS', damage: row.damage,
        hp: row.finalHp, tempHp: row.tempHp, concentrating: row.concentrating, acceptedLedgerChecks: inputs.length,
        comparisonScope: row.knownExtraQuestion ? 'shared prefix through Reaction damage; actual answers then differ' : 'complete supplied history',
        nativeInputs: nativeCase.inputs.length, productionInputs: inputs.length, comparison: comparison.status, ruleRequiresSave, actualSaveRequested: atDamage.ask.concentration === true };
      write(row.name + '.json', { row, testCase, nativeCase, ts: { log, frontiers, acceptedTransitions, atDamage, ledgerProfiles, suppliedFacts, castWitness }, native, comparison, result: record });
      receipt.results.push(record);
    }
    receipt.status = 'PASS';
  } catch(error) { receipt.error = { message: error.message, stack: error.stack };throw error; }
  finally {
    lean.stop();receipt.after = fingerprints();write('receipt.json', receipt);
    assert.deepEqual(receipt.after, before, 'runtime/model/test inputs remain unchanged');
  }
  console.log(JSON.stringify({ mode, status: receipt.status, results: receipt.results }));
}

async function buildFault(name) {
  const { build } = await import(pathToFileURL(path.join(repo, 'node_modules/esbuild/lib/main.js')));
  const before = hash(sourcePath), original = fs.readFileSync(sourcePath, 'utf8');
  const header = 'export const concentrationReactionFaultProbe = { hits: 0 };\n';
  let from, to;
  if (name === 'missing-soaked-save') {
    from = '    effectiveDamage <= 0 ||';
    to = from + '\n    (effectiveDamage <= Number(combatant.tempHp) && (concentrationReactionFaultProbe.hits++, true)) ||';
  } else if (name === 'spurious-zero-save') {
    from = '    effectiveDamage <= 0 ||';
    to = '    (effectiveDamage <= 0 && (concentrationReactionFaultProbe.hits++, false)) ||';
  } else {
    assert.equal(name, 'retained-failed-effect');
    from = 'concentrationSavingThrowFillThatStands(fill).value.succeeded === false &&';
    to = '(concentrationSavingThrowFillThatStands(fill).value.succeeded === false ? (concentrationReactionFaultProbe.hits++, false) : false) &&';
  }
  assert.equal(original.split(from).length, 2, 'one exact owning rule branch');
  let loads = 0;
  const outfile = path.join(directory, name + '.mjs');
  const entry = fs.readFileSync('oracle/adapters/engine-entry.ts', 'utf8') + `\nexport { concentrationReactionFaultProbe } from ${JSON.stringify(sourcePath)};\n`;
  await build({ stdin: { contents: entry, loader: 'ts', resolveDir: path.join(repo, 'packages/character-battle-runtime/src') },
    bundle: true, platform: 'node', format: 'esm', target: 'node22', logLevel: 'warning', outfile,
    plugins: [{ name, setup(api) { api.onLoad({ filter: /damage-apply\.ts$/ }, args => {
      if (args.path !== sourcePath) return;
      loads++;return { contents: header + original.replace(from, to), loader: 'ts' };
    }); } }] });
  assert.equal(loads, 1);assert.equal(hash(sourcePath), before);
  return { name, outfile, source: sourcePath, sourceSha256: before, engineSha256: hash(outfile), loads };
}

if (process.argv[2] === '--child') await execute(process.argv[3]);
else {
  const run = (mode, engine) => {
    const childDirectory = path.join(directory, mode);fs.mkdirSync(childDirectory, { recursive: true });
    const args = [self, '--child', mode];
    const child = spawnSync(process.execPath, args, { encoding: 'utf8', timeout: 90_000,
      env: { ...process.env, ORACLE_ENGINE: engine, CONCENTRATION_REACTION_EVIDENCE: childDirectory } });
    fs.writeFileSync(path.join(childDirectory, 'stdout.log'), child.stdout ?? '');
    fs.writeFileSync(path.join(childDirectory, 'stderr.log'), child.stderr ?? '');
    write(mode + '-command.json', { executable: process.execPath, args, engine, status: child.status, signal: child.signal, error: child.error?.message });
    assert.equal(child.status, 0, child.stderr);
  };
  run('clean', enginePath);
  const controls = [];
  for (const name of ['missing-soaked-save', 'spurious-zero-save', 'retained-failed-effect']) {
    const fault = await buildFault(name);controls.push(fault);run(name, fault.outfile);
  }
  write('fault-builds.json', controls);
  console.log('Concentration × actual Hellish Rebuke: clean matrix and three reached source faults passed. Known extra drop-to-zero questions retained.');
}
