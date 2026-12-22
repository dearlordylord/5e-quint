import type {
  BattleActiveEffect,
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";

type NextAttackRollBySelfEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "nextAttackRollBySelf" }
>;

/**
 * The battle once a hit has given the target Disadvantage on its next attack
 * roll, in place of what an earlier hit from the same source gave it.
 */
export function battleWithNextAttackRollDisadvantage(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly sourceCombatantId: CombatantId;
  readonly expiresAt: NextAttackRollBySelfEffect["expiresAt"];
}): BattleState {
  const { state, target, sourceProcedureRef, sourceCombatantId } = input;
  const { owner, effect } = allocateBattleEffectOccurrenceForCreature({
    owner: target,
    effect: {
      kind: "nextAttackRollBySelf",
      sourceProcedureRef,
      sourceCombatantId,
      mode: "disadvantage",
      expiresAt: input.expiresAt,
    },
  });
  const activeEffects = [
    ...owner.activeEffects.filter(
      (earlier) =>
        !(
          earlier.kind === "nextAttackRollBySelf" &&
          "sourceProcedureRef" in earlier &&
          earlier.sourceProcedureRef === sourceProcedureRef &&
          earlier.sourceCombatantId === sourceCombatantId
        ),
    ),
    effect,
  ];
  return {
    ...state,
    combatants: new Map(state.combatants).set(target.combatantId, {
      ...owner,
      activeEffects,
    }),
  };
}
