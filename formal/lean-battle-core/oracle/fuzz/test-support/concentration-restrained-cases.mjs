import assert from 'node:assert/strict';

export const scenarios = [
  { name: 'same-caster-no-reaction' },
  { name: 'same-caster-declined-counterspell', reaction: 'decline' },
  { name: 'same-caster-survived-counterspell', reaction: 'survive' },
  { name: 'same-caster-countered', reaction: 'countered' },
  { name: 'other-caster-preserved', otherCaster: true },
  { name: 'non-concentration-dodge', preserve: true },
];

export function rosterFor(scenario) {
  const druid = { level: 1, maxHp: 10, spells: ['entangle', 'faerie-fire', 'cure-wounds', 'thunderwave'],
    cantrips: ['guidance', 'produce-flame'], slots: [2] };
  return [
    { id: 'caster', sheet: 'caster-druid', init: 30, team: 'party', with: druid },
    { id: 'target', sheet: 'fighter1', init: 20, team: 'party' },
    ...(scenario.otherCaster ? [{ id: 'other', sheet: 'caster-druid', init: 10,
      team: 'party', with: { ...druid } }] : []),
    ...(scenario.reaction ? [{ id: 'reactor', sheet: 'wizard5', init: 5, team: 'foes',
      with: { spells: ['counterspell'], slots: [4, 3, 2] } }]
      : [{ id: 'passive', sheet: 'skeleton', init: 0, team: 'foes' }]),
  ];
}

export const plain = value => JSON.parse(JSON.stringify(value, (_key, item) =>
  item instanceof Map ? [...item] : item instanceof Set ? [...item] : item));

function effects(battle, spell, source) {
  return [...battle.session.state.combatants].flatMap(([owner, combatant]) =>
    combatant.activeEffects.filter(effect => battle.effectName(effect) === spell
      && (!source || String(effect.sourceCombatantId) === source)).map(effect => ({ owner, ...effect })));
}

export function snapshot(battle, br) {
  return plain({ observed: battle.observe(), checkpoint: br.snapshotBattle(battle.session.state),
    combatants: [...battle.session.state.combatants].map(([id, combatant]) => ({
      id, concentration: combatant.concentration, activeEffects: combatant.activeEffects })),
    pending: battle.pending });
}

export function exercise(Battle, play, opening, br, scenario, transactions) {
  const report = { name: scenario.name, scenario, status: 'setup-failure', setupReached: false,
    replacementReached: false, windowReached: false, firstSaveReached: false, completionReached: false,
    steps: [], checks: [], violations: [], replay: { roster: rosterFor(scenario), inputs: [] } };
  const transactionStart = transactions.length;
  const check = (name, run) => {
    try { run(); report.checks.push({ name, status: 'PASS' }); }
    catch (error) { report.violations.push({ name, message: error.message, actual: error.actual, expected: error.expected }); }
  };
  let battle;
  const step = (input, stage, roll) => {
    const row = play(battle, input);
    report.replay.inputs.push(input);
    report.steps.push({ stage, input, ...(roll && { roll }), ...row, live: snapshot(battle, br) });
    assert.equal(row.result, 'accepted', `${stage}: setup/continuation refused ${input}: ${row.reason}: ${row.raw}`);
  };
  const save = (face, stage) => {
    const question = battle.ask();
    assert.equal(question.kind, 'save', stage + ' must reach a real save');
    assert.deepEqual(question.extra, [0, 0], 'these fixtures add no numeric save dice');
    step(`d20 ${face}${question.mode === 'normal' ? '' : ` ${face}`}`, stage,
      { face, by: question.by, ability: question.ability, mode: question.mode });
  };
  const checkpointTarget = state => state.checkpoint.combatants.find(c => c.combatantId === 'target');
  try {
    battle = new Battle(report.replay);
    report.opening = opening(battle);
    report.preparedProfile = plain(battle.sheets.caster);
    report.preparedAdmissions = plain(battle.acts().filter(a => a.subject.tag === 'actionSpell')
      .map(a => battle.castSubmission({ kind: 'ordinarySubject', subject: a.subject })));
    for (const spell of ['entangle', 'faerie_fire', 'cure_wounds', 'thunderwave']) assert.ok(report.preparedAdmissions.some(a =>
      a.kind === 'fresh' && a.admission.access === 'prepared' && a.admission.spellId === spell),
    'the actual SDK profile must admit prepared ' + spell);
    report.spellPresentations = plain(br.battleAdmittedSpellPresentations(battle.session));
    for (const spell of ['guidance', 'produce_flame']) assert.ok(report.spellPresentations.some(p =>
      p.invocation.spellId === spell && JSON.parse(JSON.parse(p.procedureRef).scopeRef).combatantId === 'caster'), 'actual SDK must admit selected cantrip ' + spell);
    if (scenario.otherCaster) { step('end', 'setup-turn'); step('end', 'setup-turn'); }
    const oldCaster = scenario.otherCaster ? 'other' : 'caster';
    assert.equal(battle.actor, oldCaster);
    step('entangle target', 'entangle-declaration');
    if (battle.ask().kind === 'reaction') {
      assert.ok(scenario.reaction);
      assert.ok(battle.ask().options.includes('counterspell'));
      step('decline counterspell', 'entangle-counterspell-decline');
    }
    assert.equal(battle.ask().by, 'target');
    assert.equal(battle.ask().ability, 'str');
    save(1, 'entangle-save');
    assert.equal(battle.ask().kind, 'command');
    report.established = snapshot(battle, br);
    report.oldEffects = plain(effects(battle, 'entangle', oldCaster));
    report.oldRefs = report.oldEffects.map(effect => effect.effectRef);
    assert.ok(report.oldRefs.length > 0 && report.oldRefs.every(Boolean), 'Entangle needs actual sourced occurrence identities');
    assert.ok(checkpointTarget(report.established).conditions.includes('restrained'), 'the actual target must be Restrained');
    assert.equal(report.established.observed.creatures[oldCaster].effects.includes('concentrating'), true);
    report.setupReached = true;
    if (scenario.otherCaster) {
      for (let i = 0; i < report.replay.roster.length && battle.actor !== 'caster'; i++) step('end', 'advance-turn');
    } else for (let i = 0; i < report.replay.roster.length; i++) step('end', 'advance-turn');
    assert.equal(battle.actor, 'caster');
    assert.ok(checkpointTarget(snapshot(battle, br)).conditions.includes('restrained'), 'restraint must survive until the next action');
    step(scenario.preserve ? 'dodge' : 'faerie-fire target', 'replacement-declaration');
    report.replacementReached = true;
    if (scenario.reaction) {
      assert.equal(battle.ask().kind, 'reaction');
      assert.ok(battle.ask().options.includes('counterspell'));
      report.windowReached = true;
      report.window = snapshot(battle, br);
      check('old restraint ends before Counterspell decision', () =>
        assert.equal(checkpointTarget(report.window).conditions.includes('restrained'), false));
      if (scenario.reaction === 'decline') step('decline counterspell', 'replacement-counterspell-decline');
      else {
        step('counterspell', 'replacement-counterspell-use');
        assert.equal(battle.ask().by, 'caster');
        assert.equal(battle.ask().ability, 'con');
        save(scenario.reaction === 'countered' ? 1 : 20, 'counterspell-save');
      }
    }
    if (!scenario.preserve && scenario.reaction !== 'countered') {
      assert.equal(battle.ask().kind, 'save');
      assert.equal(battle.ask().by, 'target');
      assert.equal(battle.ask().ability, 'dex');
      report.firstSaveReached = true;
      report.firstSave = { question: battle.ask(), ...snapshot(battle, br) };
      check('first replacement save uses surviving conditions', () => {
        assert.equal(report.firstSave.question.mode, scenario.otherCaster ? 'disadvantage' : 'normal',
          'SRD Concentration455, Restrained1222: the old same-caster condition cannot modify this save');
        assert.deepEqual(report.firstSave.question.extra, [0, 0]);
      });
      // Use the actual requested dice arity even on the known F78 path. Final
      // effects are a separate observation, not inferred from the mode check.
      save(1, 'replacement-save');
    }
    assert.equal(battle.ask().kind, 'command', 'all actual cast consequences must finish');
    report.completionReached = true;
    report.final = snapshot(battle, br);
    const oldNow = effects(battle, 'entangle', oldCaster), newNow = effects(battle, 'faerie-fire', 'caster');
    report.finalEffects = plain({ oldNow, newNow });
    check('final effects and source concentration', () => {
      const preserve = Boolean(scenario.otherCaster || scenario.preserve);
      const refs = oldNow.map(e => e.effectRef);
      assert.equal(refs.length > 0, preserve);
      for (const ref of report.oldRefs) assert.equal(refs.includes(ref), preserve);
      assert.equal(checkpointTarget(report.final).conditions.includes('restrained'), preserve);
      assert.equal(newNow.length > 0, !scenario.preserve && scenario.reaction !== 'countered');
      assert.equal(report.final.observed.creatures[oldCaster].effects.includes('concentrating'),
        scenario.otherCaster || scenario.preserve || scenario.reaction !== 'countered');
      assert.equal(report.final.observed.creatures.caster.effects.includes('concentrating'),
        scenario.preserve || scenario.reaction !== 'countered');
    });
    check('actual prepared slots and Counterspell payment', () => {
      const casterSlots = report.final.observed.creatures.caster.slots;
      assert.equal(casterSlots[0], scenario.otherCaster ? 1 : scenario.preserve || scenario.reaction === 'countered' ? 1 : 0);
      if (scenario.otherCaster) assert.equal(report.final.observed.creatures.other.slots[0], 1);
      if (scenario.reaction) {
        const used = scenario.reaction !== 'decline';
        assert.equal(report.final.observed.creatures.reactor.slots[2], used ? 1 : 2);
        assert.equal(report.final.observed.creatures.reactor.reaction, !used);
      }
    });
    report.status = report.violations.length ? 'rule-violation' : 'pass';
    if (report.violations.some(v => v.name === 'first replacement save uses surviving conditions'))
      report.knownIssue = 'https://github.com/dearlordylord/5e-quint/issues/1454';
  } catch (error) {
    report.error = { name: error.name, message: error.message, stack: error.stack };
    report.status = report.setupReached ? 'continuation-failure' : 'setup-failure';
    if (report.setupReached && scenario.reaction && report.replacementReached && !report.windowReached) {
      report.status = 'blocked-known-counterspell-window';
      report.knownIssue = 'https://github.com/dearlordylord/5e-quint/issues/1240';
    }
  }
  report.transactions = plain(transactions.slice(transactionStart));
  return report;
}
