import assert from 'node:assert/strict';
export const plain = value => JSON.parse(JSON.stringify(value, (_key, v) => v instanceof Map ? [...v] : v instanceof Set ? [...v] : v));
// Bard7 table classes.md584-597; Lore6 discoveries1737-1742 supply two
// additional Wizard-list cantrips (Light/Dancing Lights), also on the Bard list.
export const setup = () => ({ roster: [
  { id: 'bard', sheet: 'caster-bard', init: 25, team: 'foes', with: {
    content: true, class: 'bard', subclass: 'bard_college_of_lore', level: 7,
    abilities: [10, 14, 14, 10, 10, 16], maxHp: 52, ac: 12, speed: 30,
    weapon: 'dagger', saves: ['dex', 'cha'], features: ['bardic-inspiration', 'font-of-inspiration', 'cutting-words', 'countercharm'],
    uses: { 'bardic-inspiration': 3 }, slots: [4, 3, 3, 1],
    spells: ['heroism', 'cure-wounds', 'healing-word', 'thunderwave', 'longstrider',
      'hold-person', 'blindness-deafness', 'invisibility', 'mirror-image', 'dispel-magic', 'phantasmal-killer'],
    cantrips: ['vicious-mockery', 'message', 'true-strike', 'light', 'dancing-lights'],
  } },
  { id: 'skirmisher', sheet: 'fighter1', init: 22, team: 'party' },
  { id: 'fighter', sheet: 'fighter1', init: 20, team: 'party', hp: 3 },
  { id: 'friend', sheet: 'fighter1', init: 10, team: 'party' },
] });

export async function oldPilot(Duel, lean, br) {
  const duel = new Duel(lean, setup(), {}), report = { status: 'setup-failure', questions: [], stages: [] };
  let trial;
  const snapshot = battle => plain({ runtime: br.snapshotBattle(battle.session.state),
    fighter: battle.session.state.combatants.get('fighter'), bard: battle.session.state.combatants.get('bard'), pending: battle.pending });
  const answers = stage => battle => {
    trial = battle; const ask = battle.ask(); report.questions.push({ stage, ask: plain(ask), snapshot: snapshot(battle) });
    if (ask.kind === 'reaction') {
      const name = ask.options[0]; assert.ok(name);
      if (stage === 'spend-reaction') { assert.ok(['opportunity-attack', 'cutting-words'].includes(name)); return [name]; }
      return ['decline ' + name];
    }
    if (ask.kind === 'attack-roll') { assert.equal(stage, 'spend-reaction'); return ['d20 15']; }
    if (ask.kind === 'death-save') { assert.equal(ask.by, 'fighter'); assert.equal(ask.mode, 'normal'); return ['d20 15']; }
    if (ask.kind === 'save') { assert.equal(ask.by, 'fighter'); assert.equal(ask.ability, 'wis'); assert.equal(ask.mode, 'normal'); return ['d20 1 for=fighter.wis']; }
    if (ask.kind === 'dice') {
      assert.deepEqual(ask.extra, [0, 0]); assert.ok(['1d8', '4d10'].includes(ask.dice));
      return [ask.dice === '4d10' ? 'dice 1 1 1 1' : 'dice 1'];
    }
    throw new Error('unhandled actual question ' + JSON.stringify(ask));
  };
  const step = async (by, command, stage) => {
    const result = await duel.step(by, command, answers(stage));
    report.stages.push({ stage, by, command, result, comparison: duel.lastComparison,
      actualTrialFinal: trial && snapshot(trial) }); return result;
  };
  try {
    report.opening = await duel.open(); assert.equal(report.opening.status, 'ok');
    assert.equal(duel.battle.observe().creatures.bard.maxHp, 52);
    assert.equal((await step('bard', 'leave-reach fighter', 'spend-reaction')).status, 'ok');
    const caster = duel.battle.observe().creatures.bard;
    assert.equal(caster.hp, 48); assert.equal(caster.reaction, false); assert.equal(caster.uses['bardic-inspiration'], 2);
    assert.equal(duel.battle.observe().movement, 25);
    assert.equal((await step('bard', 'phantasmal-killer fighter', 'cast')).status, 'ok');
    assert.equal(duel.battle.observe().creatures.fighter.hp, 0); assert.equal(duel.battle.observe().creatures.fighter.life, 'dying');
    assert.ok(duel.battle.observe().creatures.bard.effects.includes('concentrating'));
    assert.equal((await step('bard', 'end', 'advance')).status, 'ok');
    assert.equal(duel.battle.actor, 'skirmisher'); report.setupReached = true;
    report.oldFault = await step('skirmisher', 'end', 'dying-end');
    assert.equal(report.oldFault.status, 'DIFF');
    assert.ok(report.questions.some(q => q.stage === 'dying-end' && q.ask.kind === 'death-save'));
    assert.ok(report.questions.some(q => q.stage === 'dying-end' && q.ask.kind === 'save' && q.ask.ability === 'wis'));
    report.actualSdkFinal = snapshot(trial);
    assert.deepEqual(report.actualSdkFinal.runtime.combatants.find(c => c.combatantId === 'fighter').zeroHpLifecycle.deathSaves,
      { tag: 'dying', deathSaves: { successes: 1, failures: 1 } });
    report.adoptedPrefix = duel.testCase(); report.status = 'OLD_WITNESS_PASS';
  } catch (error) {
    report.status = report.setupReached ? 'continuation-failure' : 'setup-failure';
    report.error = { message: error.message, stack: error.stack };
  }
  return report;
}

export const scenarios = ['dying-failed-end', 'dying-successful-end', 'natural20-command',
  'living-failed-end', 'ended-concentration', 'dying-end-damage-death'];

export function exercise(Battle, play, opening, br, scenario, malformed = true, transactionCount = () => 0) {
  const testCase = { ...setup(), inputs: [] };
  if (scenario === 'living-failed-end') testCase.roster.find(c => c.id === 'fighter').hp = 12;
  const report = { name: scenario, testCase, rows: [], snapshots: [], questions: [], refusals: [], status: 'setup-failure' };
  let battle;
  const snapshot = () => plain({ runtime: br.snapshotBattle(battle.session.state), pending: battle.pending,
    fighter: battle.session.state.combatants.get('fighter'), bard: battle.session.state.combatants.get('bard') });
  const observe = () => battle.observe();
  const step = (input, expected = 'accepted') => {
    const row = play(battle, input); testCase.inputs.push(input); report.rows.push(row); report.snapshots.push(snapshot());
    assert.equal(row.result, expected, JSON.stringify(input) + ': ' + row.reason + ': ' + row.raw); return row;
  };
  const refuse = input => {
    const before = plain({ state: battle.session.state, pending: battle.pending }), observed = observe();
    const session = battle.session, pending = battle.pending, calls = transactionCount(), row = step(input, 'rejected');
    assert.deepEqual(plain({ state: battle.session.state, pending: battle.pending }), before);
    assert.deepEqual(observe(), observed); assert.equal(battle.session, session); assert.equal(battle.pending, pending);
    assert.equal(transactionCount(), calls, 'the adapter must refuse before a runtime transaction');
    report.refusals.push({ input, inputIndex: testCase.inputs.length - 1, reason: row.reason,
      fullStateUnchanged: true, transactionCalls: transactionCount() - calls, owner: 'adapter before transaction' });
  };
  const question = stage => { const ask = plain(battle.ask()); report.questions.push({ stage, ask, snapshot: snapshot() }); return ask; };
  const normalRoll = (stage, face, invalid = false) => {
    const ask = question(stage); assert.ok(['attack-roll', 'save', 'death-save'].includes(ask.kind));
    assert.equal(ask.mode, 'normal'); assert.deepEqual(ask.extra, [0, 0]);
    if (malformed && invalid) { refuse('dice 1'); refuse('d20 15 15'); }
    step('d20 ' + face);
  };
  try {
    battle = new Battle(testCase); report.opening = opening(battle);
    assert.equal(observe().creatures.bard.maxHp, 52); assert.equal(observe().creatures.bard.uses['bardic-inspiration'], 3);
    step('leave-reach fighter');
    let ask = question('opportunity-offer'); assert.equal(ask.kind, 'reaction'); assert.equal(ask.by, 'fighter');
    assert.ok(ask.options.includes('opportunity-attack')); step('opportunity-attack');
    normalRoll('opportunity-attack', 15);
    ask = question('cutting-words-offer'); assert.equal(ask.kind, 'reaction'); assert.equal(ask.by, 'bard');
    assert.ok(ask.options.includes('cutting-words')); step('cutting-words');
    assert.equal(question('cutting-words-die').dice, '1d8'); step('dice 1');
    assert.equal(question('opportunity-damage').dice, '1d8'); step('dice 1');
    assert.equal(battle.ask().kind, 'command'); assert.equal(battle.actor, 'bard');
    const caster = observe().creatures.bard;
    assert.equal(caster.hp, 48); assert.equal(caster.reaction, false); assert.equal(caster.uses['bardic-inspiration'], 2);
    assert.equal(observe().movement, 25); report.prelude = snapshot();
    step('phantasmal-killer fighter');
    ask = question('initial-save'); assert.equal(ask.kind, 'save'); assert.equal(ask.by, 'fighter'); assert.equal(ask.ability, 'wis');
    normalRoll('initial-save-roll', 1);
    assert.equal(question('initial-damage').dice, '4d10'); step('dice 1 1 1 1');
    assert.equal(observe().creatures.fighter.hp, scenario === 'living-failed-end' ? 8 : 0);
    assert.ok(observe().creatures.fighter.effects.includes('phantasmal-killer'));
    report.actualBindings = plain(battle.session.state.combatants.get('fighter').activeEffects);
    assert.ok(report.actualBindings.some(e => e.kind === 'attackAndAbilityCheckRollModeEndTurnSave' && e.sourceCombatantId === 'bard'));
    assert.ok(observe().creatures.bard.effects.includes('concentrating'));
    step('end'); assert.equal(battle.actor, 'skirmisher'); report.setupReached = true;
    if (scenario === 'ended-concentration') {
      step('attack bard'); normalRoll('caster-hit', 15);
      assert.equal(question('caster-damage').dice, '1d8'); step('dice 1');
      ask = question('caster-concentration'); assert.equal(ask.kind, 'save'); assert.equal(ask.by, 'bard'); assert.equal(ask.concentration, true);
      normalRoll('caster-concentration-roll', 1, true);
      assert.equal(observe().creatures.bard.hp, 44);
      assert.ok(!observe().creatures.bard.effects.includes('concentrating'));
      assert.ok(!observe().creatures.fighter.effects.includes('phantasmal-killer'));
    }
    step('end');
    const living = scenario === 'living-failed-end', revived = scenario === 'natural20-command';
    const dead = scenario === 'dying-end-damage-death', ended = scenario === 'ended-concentration';
    if (!living) {
      ask = question('death-save'); assert.equal(ask.kind, 'death-save'); assert.equal(ask.by, 'fighter');
      assert.equal(observe().creatures.fighter.hp, 0); assert.equal(observe().creatures.fighter.life, 'dying');
      normalRoll('death-save-roll', revived ? 20 : dead ? 1 : 15, true);
      report.deathAnswerInputIndex = testCase.inputs.length - 1;
    }
    if (living || revived) {
      assert.equal(battle.actor, 'fighter'); assert.equal(battle.ask().kind, 'command');
      assert.equal(observe().creatures.fighter.hp, revived ? 1 : 8);
      assert.equal(observe().creatures.fighter.life, 'alive'); report.voluntaryWindow = snapshot();
      step('dodge'); assert.ok(observe().creatures.fighter.effects.includes('dodge')); step('end');
    }
    if (!ended) {
      ask = question('end-wisdom-save'); assert.equal(ask.kind, 'save'); assert.equal(ask.by, 'fighter');
      assert.equal(ask.ability, 'wis'); assert.equal(ask.mode, 'normal');
      if (!living && !revived) assert.equal(observe().creatures.fighter.life, 'dying');
      const success = scenario === 'dying-successful-end' || revived;
      normalRoll('end-wisdom-roll', success ? 20 : 1, true);
      if (!success) {
        assert.equal(question('end-damage').dice, '4d10');
        if (malformed) { refuse('d20 15'); refuse('dice 1 1 1'); }
        step('dice 1 1 1 1');
      }
      assert.equal(observe().creatures.fighter.effects.includes('phantasmal-killer'), !success);
      assert.equal(observe().creatures.bard.effects.includes('concentrating'), !success);
    }
    assert.equal(battle.actor, 'friend'); assert.equal(battle.ask().kind, 'command');
    const target = observe().creatures.fighter;
    assert.equal(target.hp, living ? 4 : revived ? 1 : 0); assert.equal(target.tempHp, 0);
    assert.equal(target.life, dead ? 'dead' : living || revived ? 'alive' : 'dying');
    const life = br.snapshotBattle(battle.session.state).combatants.find(c => c.combatantId === 'fighter').zeroHpLifecycle;
    if (dead) assert.equal(life.deathSaves.tag, 'dead');
    else assert.deepEqual(life.deathSaves, { tag: 'dying', deathSaves: {
      successes: living || revived ? 0 : 1,
      failures: scenario === 'dying-failed-end' ? 1 : 0,
    } });
    assert.equal(observe().creatures.bard.hp, ended ? 44 : 48);
    assert.equal(observe().creatures.bard.reaction, false);
    assert.equal(observe().creatures.bard.uses['bardic-inspiration'], 2);
    report.final = snapshot(); report.status = 'pass';
  } catch (error) {
    report.status = report.setupReached ? 'continuation-failure' : 'setup-failure';
    report.error = { message: error.message, stack: error.stack };
  }
  return report;
}
