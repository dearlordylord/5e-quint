import assert from 'node:assert/strict';
export const plain = value => JSON.parse(JSON.stringify(value, (_key, item) =>
  item instanceof Map ? [...item] : item instanceof Set ? [...item] : item));
export const historicalHeroism = {
  finding: 'F85', match: '^end\\S*: TS \\[X.tempHp: N -> N\\] Lean \\[\\]$',
  on: 'dying.*heroism', why: 'The same at the start: Heroism gives its Temporary Hit Points.',
};
export const scenarios = ['dying-heroism', 'living-heroism', 'dying-no-heroism',
  'dying-concentration-ended', 'revived-natural20', 'dead-on-death-save'];
// Full Bard1 spell selections: SRD classes.md 470-478, 866-878.
export const setup = () => ({ roster: [
  { id: 'bard', sheet: 'caster-bard', init: 25, team: 'party', with: {
    content: true, class: 'bard', level: 1, abilities: [10, 14, 14, 10, 10, 16],
    maxHp: 10, ac: 12, weapon: 'dagger', speed: 30, saves: ['dex', 'cha'],
    features: ['bardic-inspiration'], uses: { 'bardic-inspiration': 3 },
    spells: ['heroism', 'cure-wounds', 'healing-word', 'thunderwave'],
    cantrips: ['dancing-lights', 'vicious-mockery'], slots: [2],
  } },
  { id: 'hostile', sheet: 'fighter5', init: 22, team: 'foes' },
  { id: 'fighter', sheet: 'fighter1', init: 20, team: 'party', hp: 3 },
  { id: 'friend', sheet: 'fighter1', init: 10, team: 'party' },
], inputs: [] });
export function exercise(Battle, play, opening, br, transactions, scenario = 'dying-heroism', malformed = true, negativeCommand = null) {
  const testCase = setup(), report = { name: scenario, negativeCommand, testCase, rows: [], snapshots: [], lines: [], refusals: [], status: 'setup-failure' };
  let battle; const start = transactions.length;
  const snapshot = () => plain({ runtime: br.snapshotBattle(battle.session.state), pending: battle.pending,
    fighter: battle.session.state.combatants.get('fighter'), bard: battle.session.state.combatants.get('bard') });
  const step = (input, expected = 'accepted') => {
    const row = play(battle, input); testCase.inputs.push(input); report.rows.push(row); report.snapshots.push(snapshot());
    assert.equal(row.result, expected, JSON.stringify(input) + ': ' + row.reason + ': ' + row.raw); return row;
  };
  const refuse = input => {
    const before = plain({ state: battle.session.state, pending: battle.pending }), observed = battle.observe();
    const session = battle.session, pending = battle.pending, calls = transactions.length;
    const row = step(input, 'rejected');
    assert.deepEqual(plain({ state: battle.session.state, pending: battle.pending }), before);
    assert.deepEqual(battle.observe(), observed); assert.equal(battle.session, session); assert.equal(battle.pending, pending);
    report.refusals.push({ input, inputIndex: testCase.inputs.length - 1, reason: row.reason,
      fullStateUnchanged: true, transactions: transactions.length - calls,
      owner: transactions.length === calls ? 'adapter before transaction' : 'actual runtime transaction' });
  };
  try {
    battle = new Battle(testCase); report.opening = opening(battle);
    battle.onLine = (phase, index, text) => report.lines.push({ phase, index, text,
      ask: plain(battle.ask()), state: battle.observe(), snapshot: snapshot() });
    assert.equal(battle.actor, 'bard'); assert.equal(battle.observe().creatures.bard.maxHp, 10);
    assert.equal(battle.observe().creatures.bard.uses['bardic-inspiration'], 3);
    const heroism = scenario !== 'dying-no-heroism';
    step(heroism ? 'heroism fighter' : 'dodge');
    assert.equal(battle.observe().creatures.fighter.effects.includes('heroism'), heroism);
    assert.equal(battle.observe().creatures.bard.effects.includes('concentrating'), heroism);
    assert.equal(battle.observe().creatures.bard.slots[0], heroism ? 1 : 2);
    report.actualBindings = plain(battle.session.state.combatants.get('fighter').activeEffects);
    if (heroism) {
      const grant = report.actualBindings.find(e => e.kind === 'turnStartTemporaryHitPoints');
      assert.ok(grant); assert.equal(grant.sourceCombatantId, 'bard'); assert.equal(grant.amount, 3);
    }
    assert.equal(battle.observe().creatures.fighter.tempHp, 0);
    step('end'); assert.equal(battle.actor, 'hostile');
    step('attack fighter'); assert.equal(battle.ask().kind, 'attack-roll'); assert.equal(battle.ask().mode, 'normal');
    step(scenario === 'living-heroism' ? 'd20 1' : 'd20 15');
    if (scenario !== 'living-heroism') { assert.equal(battle.ask().kind, 'dice'); step('dice 1'); }
    const down = battle.observe().creatures.fighter;
    assert.equal(down.hp, scenario === 'living-heroism' ? 3 : 0);
    assert.equal(down.life, scenario === 'living-heroism' ? 'alive' : 'dying'); assert.equal(down.tempHp, 0);
    assert.equal(down.effects.includes('heroism'), heroism); report.downed = snapshot(); report.setupReached = true;
    if (scenario === 'dying-concentration-ended') {
      step('attack-again bard'); assert.equal(battle.ask().kind, 'attack-roll'); step('d20 15'); step('dice 1');
      assert.equal(battle.ask().kind, 'save'); assert.equal(battle.ask().by, 'bard'); assert.equal(battle.ask().concentration, true);
      report.actualConcentrationSave = plain(battle.ask()); step('d20 1');
      assert.equal(battle.observe().creatures.bard.hp, 6);
      assert.ok(!battle.observe().creatures.bard.effects.includes('concentrating'));
      assert.ok(!battle.observe().creatures.fighter.effects.includes('heroism'));
      assert.ok(!battle.session.state.combatants.get('fighter').activeEffects.some(e => e.kind === 'turnStartTemporaryHitPoints'));
    }
    const living = scenario === 'living-heroism', face = scenario === 'revived-natural20' ? 20 : scenario === 'dead-on-death-save' ? 1 : 15;
    if (!malformed && !living) {
      step(['end', `d20 ${face}`]);
    } else {
      step('end');
      if (!living) {
        assert.equal(battle.ask().kind, 'death-save'); assert.equal(battle.ask().by, 'fighter');
        assert.equal(battle.ask().mode, 'normal'); assert.deepEqual(battle.ask().extra, [0, 0]);
        report.actualDeathSave = { ask: plain(battle.ask()), snapshot: snapshot(), state: battle.observe() };
        assert.equal(battle.observe().creatures.fighter.tempHp, 0);
        if (malformed) refuse(negativeCommand ?? 'd20 15 15');
        step(`d20 ${face}`);
      }
    }
    if (!living && !report.actualDeathSave) report.actualDeathSave = report.lines.find(l =>
      l.phase === 'begin' && l.text === `d20 ${face}` && l.ask.kind === 'death-save');
    if (!living) assert.ok(report.actualDeathSave, 'the answer must reach a real Death Saving Throw');
    if (scenario === 'dead-on-death-save') {
      const first = br.snapshotBattle(battle.session.state).combatants.find(c => c.combatantId === 'fighter');
      assert.deepEqual(first.zeroHpLifecycle.deathSaves, { tag: 'dying', deathSaves: { successes: 0, failures: 2 } });
      assert.equal(first.tempHp, 3); assert.equal(battle.actor, 'friend');
      step('end'); assert.equal(battle.actor, 'bard'); step('end'); assert.equal(battle.actor, 'hostile');
      step('end'); assert.equal(battle.ask().kind, 'death-save'); assert.equal(battle.ask().by, 'fighter');
      report.secondDeathSave = { ask: plain(battle.ask()), snapshot: snapshot() }; step('d20 1');
      report.deadEffectLimit = 'Already has 3 Temporary HP: unchanged amount cannot distinguish an attempted same-amount regrant; no life-policy exclusion proof is claimed from that alone.';
    }
    const final = battle.observe().creatures.fighter;
    const revived = scenario === 'revived-natural20', dead = scenario === 'dead-on-death-save';
    assert.equal(final.hp, revived ? 1 : living ? 3 : 0);
    assert.equal(final.life, dead ? 'dead' : revived || living ? 'alive' : 'dying');
    assert.equal(final.tempHp, heroism && scenario !== 'dying-concentration-ended' ? 3 : 0);
    if (!living && !revived) assert.ok(final.effects.includes('unconscious'));
    const lifecycle = br.snapshotBattle(battle.session.state).combatants.find(c => c.combatantId === 'fighter').zeroHpLifecycle;
    assert.equal(lifecycle.policy, 'usesDeathSavingThrows'); assert.equal(lifecycle.deathSaves.tag, dead ? 'dead' : 'dying');
    if (!dead) assert.deepEqual(lifecycle.deathSaves.deathSaves,
      { successes: living || revived ? 0 : 1, failures: 0 });
    assert.equal(battle.actor, living || revived ? 'fighter' : 'friend'); assert.equal(battle.ask().kind, 'command');
    if (revived) { step('dodge'); assert.ok(battle.observe().creatures.fighter.effects.includes('dodge')); }
    report.final = snapshot(); report.status = 'pass';
  } catch (error) {
    report.status = report.setupReached ? 'continuation-failure' : 'setup-failure';
    report.error = { message: error.message, stack: error.stack };
  }
  report.transactions = plain(transactions.slice(start)); return report;
}
