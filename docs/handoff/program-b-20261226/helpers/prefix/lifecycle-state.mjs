import assert from 'node:assert/strict';

const lifecycleTools = new Set([
  'start_battle', 'battle_lifecycle', 'add_combatant', 'remove_combatant',
  'apply_initiative_swap', 'finalize_initial_initiative_setup',
]);

export function lifecycleTransition(previous, tool, raw) {
  if (raw.isError === true) return undefined;
  const result = raw.structuredContent?.operation?.result;
  const state = result?.session?.battleState;
  if (tool === 'end_battle') {
    assert.equal(typeof result?.endedBattleId, 'string', 'No typed end_battle result');
    assert.equal(result.endedBattleId, previous.battleId, 'end_battle names another battle');
    assert.equal(state?.tag, 'none', 'end_battle result still has a battle');
    assert.equal(raw.structuredContent?.projection?.battleState?.tag, 'none', 'end_battle projection still has a battle');
    return { started: true, ended: true, battleId: result.endedBattleId };
  }
  if (!lifecycleTools.has(tool) || result?.tag === 'invalid' || result?.result?.tag === 'invalid') return undefined;
  if (state?.tag !== 'activeBattle' && state?.tag !== 'initialInitiativeSetup') return undefined;
  assert.equal(typeof state.battleId, 'string', 'Lifecycle result has no battle ID');
  return { started: true, ended: false, battleId: state.battleId };
}
