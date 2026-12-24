// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SHORT_LIVED_EFFECT_ON_HIT
// What a stat block attack's hit limits for a time: the target's Reactions, or
// its Speed.
import { movementDeltaFeet } from "@dnd/shared/types";
import { Match } from "effect";
import { battleCreatureWithActiveEffects } from "../active-effect/condition-ledger.ts";
import type { StatBlockAttackLimit } from "../battle-action-options.ts";
import type { BattleState } from "../battle-state-execution.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";
import type { CombatantId } from "../identity.ts";
import { battleWithSourceProcedureEffect } from "./source-procedure-effect.ts";
import {
  END_OF_NEXT_TURN_DURING_TURN,
  endOfNextTurnExpiration,
} from "./spell-end-target-state.ts";

type StatBlockAttackLimitHit = {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
};

/** The battle once the hit's limit is on its target. */
export function battleWithStatBlockAttackLimit(
  input: StatBlockAttackLimitHit & { readonly limit: StatBlockAttackLimit },
): BattleState {
  const { limit, ...hit } = input;
  return Match.value(limit.rider).pipe(
    Match.when({ kind: "reactionsPrevented" }, () =>
      battleWithSourceProcedureEffect({
        state: hit.state,
        combatantId: hit.targetId,
        effect: {
          kind: "reactionsDenied",
          sourceProcedureRef: limit.procedureRef,
          sourceCombatantId: hit.attackerId,
          expiresAt: { kind: "startOfTurn", combatantId: hit.attackerId },
        },
      }),
    ),
    Match.when({ kind: "speedDecreased" }, ({ feet }) =>
      battleWithDecreasedSpeed(hit, limit.procedureRef, Number(feet)),
    ),
    Match.exhaustive,
  );
}

/** Each hit's decrease is its own, so two add up (ASSUMPTIONS A137). */
function battleWithDecreasedSpeed(
  { state, attackerId, targetId }: StatBlockAttackLimitHit,
  procedureRef: StatBlockAttackLimit["procedureRef"],
  feet: number,
): BattleState {
  const target = state.combatants.get(targetId);
  if (target === undefined) return state;
  const { owner, effect } = allocateBattleEffectOccurrenceForCreature({
    owner: target,
    effect: {
      kind: "speedModifier",
      sourceProcedureRef: procedureRef,
      sourceCombatantId: attackerId,
      change: { kind: "delta", deltaFeet: movementDeltaFeet(-feet) },
      overlap: { kind: "eachApplies", feature: "statBlockAttack" },
      expiresAt: endOfNextTurnExpiration(
        state,
        targetId,
        END_OF_NEXT_TURN_DURING_TURN,
      ),
    },
  });
  return {
    ...state,
    combatants: new Map(state.combatants).set(
      targetId,
      battleCreatureWithActiveEffects(owner, [...owner.activeEffects, effect]),
    ),
  };
}
