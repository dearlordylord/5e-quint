import assert from 'node:assert/strict';

// Exact pre-retirement definitions from c10a499960's known.json. These are
// historical fault-witness expectations, never an additional live suppression.
export const historicalF88 = [
  { finding: 'F88', match: 'Lean \\[asks: attack-roll by X against X disadvantage; rejected: bad-roll-shape\\]$',
    on: 'dodge.*(grappled|restrained)', why: 'Dodge goes on helping a creature whose Speed is 0 in Lean.' },
  { finding: 'F88', match: 'Lean \\[asks: save by X dex advantage; rejected: bad-roll-shape\\]$',
    on: 'dodge.*(grappled|restrained)', why: 'The same for its Dexterity saves.' },
  { finding: 'F88', match: 'Lean \\[asks: attack-roll by X against X; rejected: bad-roll-shape\\]$',
    on: 'dodge.*restrained', why: 'The same against the Advantage that Restrained gives.' },
];

export const scenarios = ['ordinary', 'exhausted', 'grappled', 'restrained'].flatMap(condition =>
  ['attack', 'save'].map(probe => ({ name: `${condition}-${probe}`, condition, probe })));
export const plain = value => JSON.parse(JSON.stringify(value, (_key, item) =>
  item instanceof Map ? [...item] : item instanceof Set ? [...item] : item));

export function exercise(Battle, play, opening, br, transactions, scenario, malformed = true) {
  const testCase = { roster: [
    { id: 'dodger', sheet: 'fighter2', init: 30, team: 'party' },
    { id: 'binder', sheet: scenario.condition === 'restrained' ? 'srd-crocodile' : 'fighter1', init: 20, team: 'foes' },
    { id: 'caster', sheet: 'cleric3', init: 10, team: 'foes' },
  ], inputs: [] };
  const report = { name: scenario.name, scenario, testCase, status: 'setup-failure', setupReached: false,
    rows: [], snapshots: [], checks: [] };
  const start = transactions.length;
  let battle;
  const snapshot = () => plain({ runtime: br.snapshotBattle(battle.session.state), pending: battle.pending });
  const step = (input, expected = 'accepted') => {
    const row = play(battle, input);
    testCase.inputs.push(input); report.rows.push(row); report.snapshots.push(snapshot());
    assert.equal(row.result, expected, `${scenario.name}: ${JSON.stringify(input)}: ${row.reason}: ${row.raw}`);
    return row;
  };
  const rollText = (ask, face) => `d20 ${face}${ask.mode === 'normal' ? '' : ` ${face}`}`;
  const roll = face => {
    const ask = battle.ask(); assert.ok(['save', 'attack-roll'].includes(ask.kind));
    assert.deepEqual(ask.extra, [0, 0]); return step(rollText(ask, face));
  };
  const effects = () => battle.observe().creatures.dodger.effects;
  try {
    battle = new Battle(testCase); report.opening = opening(battle);
    assert.equal(battle.actor, 'dodger'); assert.equal(battle.observe().movement, 30);
    if (scenario.condition === 'exhausted') {
      for (let n = 0; n < 6; n++) step('move');
      assert.equal(battle.observe().movement, 0);
      report.checks.push('six legal moves spend movement without changing the Speed 30 profile');
    }
    step('dodge'); assert.ok(effects().includes('dodge')); step('end');
    assert.equal(battle.actor, 'binder');
    if (scenario.condition === 'grappled') {
      step('grapple dodger'); assert.equal(battle.ask().kind, 'save'); roll(1);
      assert.ok(effects().includes('grappled'));
    } else if (scenario.condition === 'restrained') {
      step('bite dodger'); assert.equal(battle.ask().kind, 'attack-roll');
      assert.equal(battle.ask().mode, 'disadvantage'); roll(18);
      assert.equal(battle.ask().kind, 'dice'); step('dice 1');
      assert.ok(effects().includes('grappled')); assert.ok(effects().includes('restrained'));
    }
    step('end'); assert.equal(battle.actor, 'caster');
    report.setupReached = true; // Legal Dodge and the intended condition have actually been established.
    const expected = scenario.condition === 'grappled' ? 'normal' : scenario.condition === 'restrained'
      ? (scenario.probe === 'attack' ? 'advantage' : 'disadvantage')
      : (scenario.probe === 'attack' ? 'disadvantage' : 'advantage');
    const command = scenario.probe === 'attack' ? 'attack dodger' : 'sacred-flame dodger';
    const face = scenario.probe === 'attack' ? 1 : 20;
    report.beforeProbe = snapshot(); report.effectsBefore = [...effects()];
    report.bindingStateBefore = plain({ dodger: battle.session.state.combatants.get('dodger'),
      binder: battle.session.state.combatants.get('binder') });
    report.prefixInputs = structuredClone(testCase.inputs);
    if (malformed) {
      step(command);
      const ask = battle.ask(); report.actualQuestion = plain(ask);
      assert.equal(ask.kind, scenario.probe === 'attack' ? 'attack-roll' : 'save');
      assert.equal(ask.mode, expected); assert.deepEqual(ask.extra, [0, 0]);
      report.setupReached = true;
      const before = snapshot(), observed = battle.observe(), session = battle.session, pending = battle.pending;
      const calls = transactions.length;
      const bad = expected === 'normal' ? `d20 ${face} ${face}` : `d20 ${face}`;
      const row = step(bad, 'rejected'); assert.equal(row.reason, 'bad-roll-shape');
      assert.deepEqual(snapshot(), before); assert.deepEqual(battle.observe(), observed);
      assert.equal(battle.session, session); assert.equal(battle.pending, pending);
      report.refusal = { input: bad, inputIndex: testCase.inputs.length - 1,
        unchangedFullState: true, transactions: transactions.length - calls,
        owner: transactions.length === calls ? 'adapter before transaction' : 'actual runtime transaction' };
      roll(face);
    } else {
      // The canonical witness is an actual fresh SDK command block, not an edited log.
      const expectedAskRoll = `d20 ${face}${expected === 'normal' ? '' : ` ${face}`}`;
      step([command, expectedAskRoll]); report.setupReached = true;
    }
    assert.equal(battle.ask().kind, 'command');
    assert.deepEqual(effects(), report.effectsBefore, 'miss/successful save preserves Dodge and binding conditions');
    report.bindingStateAfter = plain({ dodger: battle.session.state.combatants.get('dodger'),
      binder: battle.session.state.combatants.get('binder') });
    assert.deepEqual(report.bindingStateAfter, report.bindingStateBefore,
      'actual Dodge flag, condition sources, grappling links, HP and resources survive a miss/successful save');
    assert.equal(battle.observe().creatures.dodger.hp, report.rows.at(-2)?.state?.creatures.dodger.hp ??
      report.opening.state.creatures.dodger.hp);
    report.command = command; report.expectedMode = expected;
    report.final = snapshot(); report.status = 'pass';
  } catch (error) {
    report.status = report.setupReached ? 'continuation-failure' : 'setup-failure';
    report.error = { message: error.message, stack: error.stack };
  }
  report.transactions = plain(transactions.slice(start));
  return report;
}
