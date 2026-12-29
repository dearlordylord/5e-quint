// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-haste-positive
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.HASTE_LETHARGY_LIFECYCLE

import { type Round as RoundType } from "@dnd/shared/types";

import { trueFormOrigin } from "../active-effect/assumed-form.ts";
import { givesSameConditions } from "../active-effect/condition-ledger.ts";
import { battleCreatureWithSpellActiveEffects } from "../active-effect/lifecycle.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";
import type {
  BattleActiveEffect,
  BattleActiveEffectExpiration,
  BattleSpellSpeedModifierEffect,
} from "../active-effect/types.ts";
import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import {
  battleEffectExecutionRefImmediatelyPrecedes,
  battleEffectExecutionRefOrdinalIsBefore,
  type CombatantId,
} from "../identity.ts";
import { currentActorId } from "./creature-state-leaves.ts";

type SpellEndTargetStateActiveEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "spellEndTargetState" }
>;

export type EndOfNextTurnExpirationTiming =
  | { readonly kind: "duringTurn" }
  | { readonly kind: "newRoundDurationTick" };

export const END_OF_NEXT_TURN_DURING_TURN = {
  kind: "duringTurn",
} as const satisfies EndOfNextTurnExpirationTiming;

export const END_OF_NEXT_TURN_NEW_ROUND_DURATION_TICK = {
  kind: "newRoundDurationTick",
} as const satisfies EndOfNextTurnExpirationTiming;

export function endOfNextTurnExpiration(
  state: BattleState,
  combatantId: CombatantId,
  timing: EndOfNextTurnExpirationTiming,
): Extract<BattleActiveEffectExpiration, { readonly kind: "endOfTurn" }> {
  const stillToAct = state.initiative.stillToAct.some(
    (entry) => entry.creature === combatantId,
  );
  const isCurrentActor = currentActorId(state) === combatantId;
  const expiresThisRound =
    stillToAct && (!isCurrentActor || timing.kind === "newRoundDurationTick");
  const round = expiresThisRound
    ? state.initiative.round
    : ((state.initiative.round + 1) as RoundType);
  return {
    kind: "endOfTurn",
    combatantId,
    round,
  };
}

export function battleCreatureWithSpellEndTargetStatePromotions(input: {
  readonly state: BattleState;
  readonly combatant: BattleCreatureState;
  readonly expiringEffects: readonly BattleActiveEffect[];
  readonly timing: EndOfNextTurnExpirationTiming;
}): BattleCreatureState {
  const endStates = input.expiringEffects.filter(isSpellEndTargetState);
  if (endStates.length === 0) {
    return input.combatant;
  }

  return endStates.reduce(
    (combatant, effect) =>
      battleCreatureWithSpellEndTargetStatePromotion(
        input.state,
        combatant,
        effect,
        input.timing,
      ),
    input.combatant,
  );
}

function isSpellEndTargetState(
  effect: BattleActiveEffect,
): effect is SpellEndTargetStateActiveEffect {
  return effect.kind === "spellEndTargetState";
}

export function spellEndTargetStatePromotesIncapacitated(
  effect: BattleActiveEffect,
): effect is SpellEndTargetStateActiveEffect & {
  readonly condition: "incapacitated";
} {
  return isSpellEndTargetState(effect) && effect.condition === "incapacitated";
}

function battleCreatureWithSpellEndTargetStatePromotion(
  state: BattleState,
  combatant: BattleCreatureState,
  effect: SpellEndTargetStateActiveEffect,
  timing: EndOfNextTurnExpirationTiming,
): BattleCreatureState {
  const expiresAt = endOfNextTurnExpiration(
    state,
    combatant.combatantId,
    timing,
  );
  const condition = allocateBattleEffectOccurrenceForCreature({
    owner: combatant,
    effect: {
      kind: "condition",
      magical: true,
      sourceProcedureRef: effect.sourceProcedureRef,
      sourceCombatantId: effect.sourceCombatantId,
      conditions: [effect.condition],
      end: { kind: "expiry" },
      speed: null,
      turnRestriction: null,
      turnStartDamage: null,
      expiresAt,
    },
  });
  const speed = allocateBattleEffectOccurrenceForCreature({
    owner: condition.owner,
    effect: {
      kind: "speedModifier",
      sourceProcedureRef: effect.sourceProcedureRef,
      sourceCombatantId: effect.sourceCombatantId,
      change: { kind: "zero" },
      overlap: {
        kind: "sameSpell",
        spellCombiningKey: effect.spellCombiningKey,
      },
      lethargyConditionEffectRef: condition.effect.effectRef,
      expiresAt,
    },
  });
  return battleCreatureWithSpellActiveEffects(speed.owner, [
    ...speed.owner.activeEffects,
    condition.effect,
    speed.effect,
  ]);
}

export function isSpellLethargySpeedModifier(
  effect: BattleActiveEffect,
): effect is BattleSpellSpeedModifierEffect<"zero"> {
  return (
    effect.kind === "speedModifier" &&
    effect.overlap.kind === "sameSpell" &&
    effect.change.kind === "zero"
  );
}

export function spellEndTargetStateLethargyOwnershipIsValid(
  holder: BattleCreatureState,
): boolean {
  return holder.activeEffects.every((effect) => {
    if (!isSpellLethargySpeedModifier(effect)) return true;
    const { scopeRef } = trueFormOrigin(holder).execution;
    if (
      effect.expiresAt.combatantId !== holder.combatantId ||
      !battleEffectExecutionRefOrdinalIsBefore(
        effect.effectRef,
        scopeRef,
        holder.nextEffectOrdinal,
      ) ||
      !battleEffectExecutionRefImmediatelyPrecedes(
        effect.lethargyConditionEffectRef,
        effect.effectRef,
        scopeRef,
      )
    )
      return false;
    const condition = holder.activeEffects.find(
      (candidate) => candidate.effectRef === effect.lethargyConditionEffectRef,
    );
    return (
      condition === undefined || isLethargyConditionPartner(condition, effect)
    );
  });
}

function isLethargyConditionPartner(
  condition: BattleCreatureState["activeEffects"][number],
  effect: BattleSpellSpeedModifierEffect<"zero">,
): boolean {
  return (
    condition.kind === "condition" &&
    condition.end.kind === "expiry" &&
    givesSameConditions(condition, ["incapacitated"]) &&
    condition.sourceCombatantId === effect.sourceCombatantId &&
    condition.sourceProcedureRef === effect.sourceProcedureRef &&
    condition.expiresAt.kind === "endOfTurn" &&
    condition.expiresAt.combatantId === effect.expiresAt.combatantId &&
    condition.expiresAt.round === effect.expiresAt.round
  );
}
