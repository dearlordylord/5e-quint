// Direct spell-owned condition lifecycle composite transition.
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DIRECT_CONDITION_LIFECYCLE

import { battleCreatureWithSpellActiveEffects } from "../active-effect/lifecycle.ts";
import {
  givesSameConditions,
  isConditionActiveEffectEndingBy,
} from "../active-effect/condition-ledger.ts";
import type {
  BattleActiveEffect,
  BattleExecutableSpellInvocation,
  BattleState,
  ConditionActiveEffectEndingBy,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";
import { combatantsAfterConcentrationSpellEffectsEndedIfNoEffects } from "./spell-condition-effects-helpers.ts";

type DirectConditionSpellInvocation = Extract<
  BattleExecutableSpellInvocation,
  { readonly procedure: "directCondition" }
>;

type TargetActionEndedConditionEffect =
  ConditionActiveEffectEndingBy<"targetAction">;

export function applyDirectConditionSpellEffects(
  state: BattleState,
  actorId: CombatantId,
  targetIds: readonly CombatantId[],
  invocation: DirectConditionSpellInvocation,
): BattleState {
  return targetIds.reduce<BattleState>((nextState, targetId) => {
    const target = nextState.combatants.get(targetId);
    if (target === undefined) {
      return nextState;
    }
    const replacing = target.activeEffects.filter((effect) =>
      sameDirectConditionSpellEffect(
        effect,
        actorId,
        invocation.sourceProcedureRef,
        invocation.activeEffect.conditions,
      ),
    );
    const allocation = allocateBattleEffectOccurrenceForCreature({
      owner: target,
      effect: {
        ...invocation.activeEffect,
        sourceProcedureRef: invocation.sourceProcedureRef,
      },
    });
    const activeEffects = [
      ...allocation.owner.activeEffects.filter(
        (effect) => !replacing.includes(effect),
      ),
      allocation.effect,
    ];
    return {
      ...nextState,
      combatants: new Map(nextState.combatants).set(
        targetId,
        battleCreatureWithSpellActiveEffects(allocation.owner, activeEffects),
      ),
    };
  }, state);
}

export function battleStateAfterDirectConditionTargetActionEarlyEndForActor(
  state: BattleState,
  actorId: CombatantId,
): BattleState {
  const actor = state.combatants.get(actorId);
  if (actor === undefined) {
    return state;
  }
  const targetActionConditionSources = actor.activeEffects
    .filter(
      (
        effect,
      ): effect is BattleActiveEffect & TargetActionEndedConditionEffect =>
        isConditionActiveEffectEndingBy(effect, "targetAction"),
    )
    .reduce<
      readonly TargetActionEndedConditionEffect[]
    >((sources, effect) => (sources.some((source) => sameTargetActionConditionSource(effect, source)) ? sources : [...sources, effect]), []);
  return targetActionConditionSources.reduce(
    battleStateAfterTargetActionConditionSourceEarlyEnd,
    state,
  );
}

function sameDirectConditionSpellEffect(
  effect: BattleActiveEffect,
  sourceCombatantId: CombatantId,
  sourceProcedureRef: DirectConditionSpellInvocation["sourceProcedureRef"],
  conditions: DirectConditionSpellInvocation["activeEffect"]["conditions"],
): boolean {
  return (
    isConditionActiveEffectEndingBy(effect, "targetAction") &&
    effect.sourceProcedureRef === sourceProcedureRef &&
    effect.sourceCombatantId === sourceCombatantId &&
    givesSameConditions(effect, conditions)
  );
}

function sameTargetActionConditionSource(
  effect: BattleActiveEffect,
  source: TargetActionEndedConditionEffect,
): boolean {
  return (
    isConditionActiveEffectEndingBy(effect, "targetAction") &&
    effect.sourceCombatantId === source.sourceCombatantId &&
    effect.sourceProcedureRef === source.sourceProcedureRef
  );
}

function battleStateAfterTargetActionConditionSourceEarlyEnd(
  state: BattleState,
  source: TargetActionEndedConditionEffect,
): BattleState {
  const combatants = new Map(
    [...state.combatants].map(([combatantId, combatant]) => {
      const activeEffects = combatant.activeEffects.filter(
        (effect) => !sameTargetActionConditionSource(effect, source),
      );
      return [
        combatantId,
        activeEffects.length === combatant.activeEffects.length
          ? combatant
          : { ...combatant, activeEffects },
      ] as const;
    }),
  );
  return {
    ...state,
    combatants: combatantsAfterConcentrationSpellEffectsEndedIfNoEffects(
      combatants,
      {
        sourceCombatantId: source.sourceCombatantId,
        sourceProcedureRef: source.sourceProcedureRef,
      },
    ),
  };
}
