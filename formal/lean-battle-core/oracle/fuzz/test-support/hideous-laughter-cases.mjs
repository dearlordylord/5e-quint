import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = relative => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
export function scenarios() {
  const laughter = read('../found/F82-end.json');
  delete laughter.known;
  const repeat = face => ({ ...structuredClone(laughter), inputs: [
    'hideous-laughter fighter', 'd20 10 for=fighter.wis', 'end', 'end', `d20 ${face} for=fighter.wis`,
  ] });
  const sleep = read('../../cases/port-sleep.json');
  delete sleep.known;
  sleep.inputs = ['sleep ogre', 'd20 2', 'end', 'greatclub fighter', 'end', 'd20 2',
    ['attack ogre', 'd20 15 14', 'dice 2 3'], 'end'];
  return [{ name: 'repeat-success', testCase: repeat(15) },
    { name: 'repeat-failure', testCase: repeat(1) }, { name: 'sleep-wakes-prone', testCase: sleep }];
}
const has = (state, id, condition) => state.creatures[id].effects.includes(condition);
const concentrating = (state, id) => state.creatures[id].concentrating ?? has(state, id, 'concentrating');
function laughterBound(state, expected, caster = true) {
  assert.equal(has(state, 'fighter', 'prone'), expected, 'Hideous Laughter Prone follows its duration');
  assert.equal(has(state, 'fighter', 'incapacitated'), expected, 'Hideous Laughter Incapacitated follows its duration');
  assert.equal(concentrating(state, 'warlock'), caster, 'the caster Concentration follows the spell');
}
export function checkScenario(name, log) {
  const state = n => log[n].state;
  if (name.startsWith('repeat-')) {
    for (const row of log.slice(1)) assert.equal(row.result, 'accepted');
    laughterBound(state(2), true);
    assert.equal(state(4).ask.kind, 'save');
    assert.equal(state(4).ask.by, 'fighter');
    assert.equal(state(4).ask.ability, 'wis');
    laughterBound(state(4), true);
    laughterBound(state(5), name === 'repeat-failure', name === 'repeat-failure');
    assert.equal(state(5).ask.kind, 'command');
    return;
  }
  assert.equal(log[4].result, 'rejected', 'the Incapacitated target cannot attack');
  assert.equal(state(5).ask.kind, 'save');
  assert.equal(state(5).ask.by, 'ogre');
  assert.equal(has(state(6), 'ogre', 'unconscious'), true, 'second failed Sleep save reaches Unconscious');
  assert.equal(has(state(6), 'ogre', 'prone'), true);
  assert.equal(log[7].result, 'accepted', 'a real hit wakes the target');
  assert.equal(has(state(7), 'ogre', 'unconscious'), false);
  assert.equal(has(state(7), 'ogre', 'incapacitated'), false);
  assert.equal(has(state(7), 'ogre', 'prone'), true, 'ending Unconscious leaves independent Prone');
  assert.ok(state(7).creatures.ogre.hp < state(6).creatures.ogre.hp);
  assert.equal(state(8).ask.kind, 'command');
}
