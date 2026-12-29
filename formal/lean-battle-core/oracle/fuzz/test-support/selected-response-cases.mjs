import fs from 'node:fs';

// All prefixes actually attack in a battle. No offer or observation is made up.
export function selectedResponseScenarios() {
  const load = word => JSON.parse(fs.readFileSync(new URL(`../../cases/${word}.json`, import.meta.url)));
  return [
    { name: 'horde-hit', fixture: 'port-horde-breaker', word: 'hunters-prey.horde',
      fact: 'near-horde-breaker', actor: 'ranger', prefix: ['attack ogre', 'd20 15', 'dice 2'], damage: 'dice 2' },
    { name: 'horde-miss', fixture: 'port-horde-breaker', word: 'hunters-prey.horde',
      fact: 'near-horde-breaker', actor: 'ranger', prefix: ['attack ogre', 'd20 1'], damage: 'dice 2' },
    { name: 'cleave-hit', fixture: 'port-cleave', word: 'mastery-cleave',
      fact: 'near-mastery-cleave', actor: 'fighter', prefix: ['attack ogre', 'd20 15', 'dice 5'], damage: 'dice 5' },
  ].map(scenario => {
    const base = load(scenario.fixture);
    delete base.known;
    delete base.inputs;
    if (scenario.actor === 'ranger') base.roster[0].with.weaponUse = 'dex';
    // A second legal secondary creature makes overfull distinct from original-ID refusal.
    base.roster.push({ id: 'bearb', sheet: 'srd-brown-bear', init: 3, team: 'foes' });
    const valid = `${scenario.word} @bear:${scenario.fact}`;
    return { ...scenario, base, valid,
      recovery: [valid, 'd20 15', scenario.damage],
      invalid: [
        { name: 'empty', line: scenario.word },
        { name: 'original', line: `${scenario.word} @ogre:${scenario.fact}` },
        { name: 'self', line: `${scenario.word} @${scenario.actor}:${scenario.fact}` },
        { name: 'overfull', line: `${scenario.word} @bear:${scenario.fact} @bearb:${scenario.fact}` },
        { name: 'wrong-fact', line: `${scenario.word} @bear:out-of-range` },
        { name: 'contradictory-range', line: `${scenario.word} @bear:${scenario.fact}:out-of-range` },
      ] };
  });
}

export function deadSelectedResponseScenarios() {
  return selectedResponseScenarios().map(scenario => {
    const base = structuredClone(scenario.base);
    base.roster.find(entry => entry.id === 'bearb').hp = 1;
    const first = ['attack bearb', 'd20 15', scenario.damage, `?decline ${scenario.word}`];
    const next = scenario.name === 'horde-miss'
      ? ['attack-again ogre', 'd20 1']
      : ['attack-again ogre', 'd20 15', scenario.damage];
    return { ...scenario, name: scenario.name + '-dead-target', base,
      prefix: [...first, ...next], invalid: [
        { name: 'dead', line: `${scenario.word} @bearb:${scenario.fact}` },
      ] };
  });
}
