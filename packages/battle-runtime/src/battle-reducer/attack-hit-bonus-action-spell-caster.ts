import { canSpendBonusAction } from "@dnd/shared-algebras/action-economy-algebra";
import type {
  BattleState,
  CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import {
  combatantCanTakeActions,
  isCharacterBattleCreatureState,
} from "./creature-state-execution.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-action-interdiction.ts";

/**
 * The attacker, when it can cast a Bonus Action spell as its weapon attack
 * hits (a smite): its own attack on its turn, made with something other than
 * a Bonus Action (whose Bonus Action is already taken), while it can take
 * actions, has its Bonus Action, and is outside magic suppression. Null when
 * it can't.
 */
export function attackHitBonusActionSpellCaster(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly attackMadeWithBonusAction: boolean;
}): CharacterBattleCreatureState | null {
  const { state, attackerId } = input;
  const attacker = state.combatants.get(attackerId);
  return !input.attackMadeWithBonusAction &&
    currentActorId(state) === attackerId &&
    isCharacterBattleCreatureState(attacker) &&
    combatantCanTakeActions(attacker) &&
    canSpendBonusAction(state.currentTurnResources) &&
    !combatantInsideActiveMagicSuppressionEmanation(state, attackerId)
    ? attacker
    : null;
}
