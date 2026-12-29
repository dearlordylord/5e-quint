import assert from 'node:assert/strict';
import fs from 'node:fs';

export function cases() {
  const saved = JSON.parse(fs.readFileSync(new URL('../../cases/port-stake-charmed.json', import.meta.url)));
  delete saved.known;
  const paralysis = structuredClone(saved);
  paralysis.roster.find(entry => entry.id === 'wizard').with.spells = ['hold-person'];
  return [
    { name: 'elf-charm-and-paralysis', testCase: { ...structuredClone(saved), inputs: [
      'hypnotic-pattern fighter', 'd20 2 20', 'end', 'end', 'hold-person fighter', 'd20 2',
      'end', 'd20 20', 'end', 'd20 20',
    ] } },
    { name: 'elf-paralysis-only', testCase: { ...paralysis, inputs: [
      'hold-person fighter', 'd20 2', 'end', 'd20 20', 'end', 'd20 20',
    ] } },
  ];
}
export function checkSave(row, mode) {
  assert.equal(row.state.ask.kind, 'save');
  assert.equal(row.state.ask.by, 'fighter');
  assert.equal(row.state.ask.ability, 'wis');
  assert.equal(row.state.ask.mode, mode);
}
export function checkParalysis(log, offset) {
  checkSave(log[offset + 1], 'normal');
  assert.equal(log[offset + 2].result, 'accepted', 'ordinary initial Hold Person save accepts one die');
  assert.ok(log[offset + 2].state.creatures.fighter.effects.includes('paralyzed'));
  assert.equal(log[offset + 4].result, 'rejected', 'an early repeated save is unasked');
  assert.ok(log[offset + 4].state.creatures.fighter.effects.includes('paralyzed'));
  assert.deepEqual(log[offset + 4].state, log[offset + 3].state, 'the unasked save cannot change the game');
  checkSave(log[offset + 5], 'normal');
  assert.equal(log[offset + 6].result, 'accepted', 'ordinary repeated Hold Person save accepts one die');
  assert.ok(!log[offset + 6].state.creatures.fighter.effects.includes('paralyzed'));
  assert.equal(log[offset + 6].state.ask.kind, 'command');
}
export function checkClean(name, log) {
  if (name === 'elf-charm-and-paralysis') {
    checkSave(log[1], 'advantage');
    assert.equal(log[2].result, 'accepted', 'Fey Ancestry accepts both Hypnotic Pattern dice');
    assert.ok(!log[2].state.creatures.fighter.effects.includes('charmed'), 'the higher20 avoids Charmed');
    assert.ok(!log[2].state.creatures.fighter.effects.includes('incapacitated'));
    checkParalysis(log, 4);
  } else checkParalysis(log, 0);
}
