import assert from 'node:assert/strict';

export const scenarios = [
  { name: 'standing-move', standing: true },
  { name: 'crawl-move' },
  { name: 'crawl-leave-decline', reaction: 'decline' },
  { name: 'crawl-leave-hit', reaction: 'hit' },
  { name: 'stand-then-move', stand: true },
  { name: 'crawl-dash', dash: true },
  { name: 'crawl-insufficient-recovery', armor: true },
];

export const plain = value => JSON.parse(JSON.stringify(value, (_key, item) =>
  item instanceof Map ? [...item] : item instanceof Set ? [...item] : item));

export function exercise(Battle, play, opening, br, transactions, scenario) {
  const testCase = { roster: [
    { id: 'shover', sheet: 'fighter1', init: 30, team: 'party' },
    { id: 'mover', sheet: scenario.armor ? 'srd-animated-armor' : 'fighter1', init: 20, team: 'foes' },
  ], inputs: [] };
  const report = { name: scenario.name, scenario, testCase, status: 'setup-failure', setupReached: false,
    rows: [], snapshots: [], checks: [] };
  const start = transactions.length;
  let battle;
  const check = (name, condition) => { assert.ok(condition, name); report.checks.push(name); };
  const snapshot = () => plain({ runtime: br.snapshotBattle(battle.session.state), pending: battle.pending });
  const step = (input, expected = 'accepted') => {
    const row = play(battle, input);
    testCase.inputs.push(input); report.rows.push(row); report.snapshots.push(snapshot());
    assert.equal(row.result, expected, `${scenario.name}: ${JSON.stringify(input)}: ${row.reason}: ${row.raw}`);
    return row;
  };
  const state = () => battle.observe();
  const prone = () => state().creatures.mover.effects.includes('prone');
  const movement = () => state().movement;
  const roll = face => {
    const ask = battle.ask();
    assert.ok(['save', 'attack-roll'].includes(ask.kind), 'roll must answer an actual requested D20');
    assert.deepEqual(ask.extra, [0, 0]);
    step(`d20 ${face}${ask.mode === 'normal' ? '' : ` ${face}`}`);
  };
  const refusedUnchanged = input => {
    const before = snapshot(), observed = state(), session = battle.session, pending = battle.pending;
    const row = step(input, 'rejected');
    assert.equal(row.reason, 'not-available');
    assert.deepEqual(snapshot(), before, 'refusal must preserve full runtime state and pending frontier');
    assert.deepEqual(state(), observed);
    assert.equal(battle.session, session); assert.equal(battle.pending, pending);
    check(input + ' refusal preserves state/payment', true);
  };
  try {
    battle = new Battle(testCase); report.opening = opening(battle);
    assert.equal(battle.actor, 'shover');
    if (!scenario.standing) {
      step('shove-prone mover');
      assert.equal(battle.ask().kind, 'save'); assert.equal(battle.ask().by, 'mover');
      roll(1);
      check('legal failed Shove establishes actual Prone', prone());
    }
    step('end');
    assert.equal(battle.actor, 'mover');
    assert.equal(prone(), !scenario.standing);
    assert.equal(movement(), scenario.armor ? 25 : 30);
    report.setupReached = true;
    if (scenario.standing) {
      step('move'); assert.equal(movement(), 25); check('standing move costs 5', true);
    } else if (scenario.stand) {
      step('stand-up'); assert.equal(movement(), 15); assert.equal(prone(), false);
      step('move'); assert.equal(movement(), 10); check('stand costs 15 then walking costs 5', true);
    } else if (scenario.dash) {
      step('dash'); assert.equal(movement(), 60); check('Dash grants unchanged Speed 30', true);
      step('move'); assert.equal(movement(), 50); assert.equal(prone(), true);
      check('Dash movement is still priced as crawling', true);
    } else if (scenario.armor) {
      step('move'); assert.equal(movement(), 15);
      step('move'); assert.equal(movement(), 5); check('two truthful Armor crawls leave 5', true);
      report.insufficientInputIndex = testCase.inputs.length;
      refusedUnchanged('move');
      refusedUnchanged('leave-reach shover');
      assert.equal(battle.ask().kind, 'command');
      step('dash'); assert.equal(movement(), 30); check('Armor Dash grants unchanged Speed 25', true);
      step('move'); assert.equal(movement(), 20); assert.equal(prone(), true);
      check('valid retry after actual refusal and Dash', true);
    } else if (scenario.reaction) {
      const hp = state().creatures.mover.hp;
      step('leave-reach shover');
      assert.equal(battle.ask().kind, 'reaction');
      assert.ok(battle.ask().options.includes('opportunity-attack'));
      report.actualOffer = plain(battle.ask());
      if (scenario.reaction === 'decline') {
        step('decline opportunity-attack');
      } else {
        step('opportunity-attack');
        assert.equal(battle.ask().kind, 'attack-roll'); roll(15);
        assert.equal(battle.ask().kind, 'dice'); step('dice 1');
      }
      assert.equal(movement(), 20); assert.equal(prone(), true);
      assert.equal(state().creatures.shover.reaction, scenario.reaction === 'decline');
      assert.equal(state().creatures.mover.hp, scenario.reaction === 'decline' ? hp : hp - 4);
      check('actual Opportunity Attack decision preserves crawling price and payment', true);
    } else {
      step('move'); assert.equal(movement(), 20); assert.equal(prone(), true);
      check('5 feet of crawling costs 10', true);
    }
    assert.equal(battle.ask().kind, 'command');
    report.final = snapshot(); report.status = 'pass';
  } catch (error) {
    report.status = report.setupReached ? 'continuation-failure' : 'setup-failure';
    report.error = { message: error.message, stack: error.stack };
  }
  report.transactions = plain(transactions.slice(start));
  return report;
}
