// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.OUTCOME_TRIGGER
import { canSpendBonusAction } from "@dnd/shared-algebras/action-economy-algebra";
import { attackOutcomeTriggerFires } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import type { AttackOutcomeFacts } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import type {
  BattleAttackHostSubject,
  BattleState,
  CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import type { BattleSpellProcedureExecution } from "../character-execution-queries.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import { executableSpellProceduresForActor } from "./executable-spell-procedures.ts";
import type { AttackHitBonusActionSpellProcedure } from "./spell-interrupt-procedure-kinds.ts";
import {
  spellActTurnResourceAvailable,
  spellHasAvailableSpend,
} from "./spell-turn-resources.ts";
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

/** A spell cast with a Bonus Action as a weapon attack hits. */
type AttackHitBonusActionSpellInvocation = Extract<
  BattleSpellProcedureExecution,
  { readonly procedure: AttackHitBonusActionSpellProcedure }
>;

/**
 * The spells of one kind (`isOfKind`) that the attacker can cast with its
 * Bonus Action as this weapon attack hits, each a use at the hit: while
 * {@link attackHitBonusActionSpellCaster} admits the attacker, it has the
 * spell's resource, and the spell's trigger fires for this attack.
 */
export function attackHitBonusActionSpellUses(
  input: {
    readonly state: BattleState;
    readonly subject: BattleAttackHostSubject;
    readonly attackerId: CombatantId;
    readonly attackOutcomeFacts: AttackOutcomeFacts;
  },
  isOfKind: (
    invocation: BattleSpellProcedureExecution,
  ) => invocation is AttackHitBonusActionSpellInvocation,
): readonly BattleProcedureExecutionRef[] {
  const { state, attackerId } = input;
  const attacker = attackHitBonusActionSpellCaster({
    state,
    attackerId,
    attackMadeWithBonusAction: input.subject.tag === "bonusAction",
  });
  if (attacker === null) return [];
  return executableSpellProceduresForActor(state, attacker).flatMap(
    (invocation) =>
      isOfKind(invocation) &&
      attackOutcomeTriggerFires(
        invocation.trigger,
        "attackHit",
        input.attackOutcomeFacts,
      ) &&
      spellHasAvailableSpend(attacker, invocation) &&
      spellActTurnResourceAvailable(
        state.currentTurnResources,
        attackerId,
        invocation,
      )
        ? [invocation.sourceProcedureRef]
        : [],
  );
}
