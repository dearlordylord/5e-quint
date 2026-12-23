import type { BattleState } from "../battle-state-execution.ts";
import {
  allocateBattleEffectOccurrenceForCreature,
  type BattleActiveEffectOccurrenceTemplate,
} from "../effect-execution-ref.ts";
import type { CombatantId } from "../identity.ts";

/** An effect that a procedure of one combatant gave, named by both. */
type SourceProcedureEffect = Extract<
  BattleActiveEffectOccurrenceTemplate,
  {
    readonly kind:
      | "nextAttackRollAgainstSelf"
      | "nextAttackRollBySelf"
      | "reactionsDenied";
    readonly sourceProcedureRef: unknown;
  }
>;

/**
 * The battle once the combatant has the effect, in place of the one an earlier
 * use of the same procedure by the same source gave it.
 */
export function battleWithSourceProcedureEffect(input: {
  readonly state: BattleState;
  readonly combatantId: CombatantId;
  readonly effect: SourceProcedureEffect;
}): BattleState {
  const { state, combatantId } = input;
  const combatant = state.combatants.get(combatantId);
  if (combatant === undefined) return state;
  const { owner, effect } = allocateBattleEffectOccurrenceForCreature({
    owner: combatant,
    effect: input.effect,
  });
  const activeEffects = [
    ...owner.activeEffects.filter(
      (earlier) =>
        !(
          earlier.kind === effect.kind &&
          "sourceProcedureRef" in earlier &&
          earlier.sourceProcedureRef === effect.sourceProcedureRef &&
          earlier.sourceCombatantId === effect.sourceCombatantId
        ),
    ),
    effect,
  ];
  return {
    ...state,
    combatants: new Map(state.combatants).set(combatantId, {
      ...owner,
      activeEffects,
    }),
  };
}
