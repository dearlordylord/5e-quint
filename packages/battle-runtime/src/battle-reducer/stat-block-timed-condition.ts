// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.TIMED_CONDITION_ON_HIT
// The conditions a stat block attack's hit gives its target until a turn.
import { Match } from "effect";
import {
  battleCreatureWithActiveEffects,
  givesCondition,
  isConditionActiveEffect,
} from "../active-effect/condition-ledger.ts";
import type {
  BattleActiveEffect,
  BattleActiveEffectExpiration,
} from "../active-effect/types.ts";
import type { StatBlockAttackTimedConditionRider } from "../battle-action-options.ts";
import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";
import type { CombatantId } from "../identity.ts";
import { optionalProperty } from "../optional-property.ts";
import type { StatBlockAttackTimedConditions } from "../statblock-attack-timed-condition-support.ts";
import {
  conditionApplicationPreventedByConditionImmunity,
  conditionApplicationPreventedByCreatureTypeProtection,
} from "./spell-condition-effects-helpers.ts";
import {
  END_OF_NEXT_TURN_DURING_TURN,
  endOfNextTurnExpiration,
} from "./spell-end-target-state.ts";

type TimedConditionHit = {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly timedConditions: StatBlockAttackTimedConditions;
};

/**
 * The battle once the target has the hit's conditions, each its own effect so
 * that one can end without the other. The target doesn't get one that
 * something keeps from it (ASSUMPTIONS A112).
 */
export function battleWithStatBlockAttackTimedConditions(
  hit: TimedConditionHit,
): BattleState {
  const target = hit.state.combatants.get(hit.targetId);
  if (target === undefined) return hit.state;
  const riders = hit.timedConditions.riders.filter(
    ({ condition }) => !conditionIsKeptFromTarget(hit, target, condition),
  );
  return riders.length === 0
    ? hit.state
    : {
        ...hit.state,
        combatants: new Map(hit.state.combatants).set(
          hit.targetId,
          riders.reduce(
            (creature, rider) => withTimedCondition(hit, creature, rider),
            target,
          ),
        ),
      };
}

function conditionIsKeptFromTarget(
  hit: TimedConditionHit,
  target: BattleCreatureState,
  condition: StatBlockAttackTimedConditionRider["condition"],
): boolean {
  return (
    conditionApplicationPreventedByConditionImmunity(
      hit.state,
      target,
      condition,
    ) ||
    conditionApplicationPreventedByCreatureTypeProtection(
      hit.state,
      hit.attackerId,
      target,
      condition,
    )
  );
}

/** The creature with the condition, in place of an earlier hit's. */
function withTimedCondition(
  hit: TimedConditionHit,
  creature: BattleCreatureState,
  rider: StatBlockAttackTimedConditionRider,
): BattleCreatureState {
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: creature,
    effect: {
      kind: "condition",
      sourceProcedureRef: hit.timedConditions.procedureRef,
      sourceCombatantId: hit.attackerId,
      conditions: [rider.condition],
      end: { kind: "expiry" },
      turnStartDamage: null,
      turnRestriction: null,
      speed: null,
      ...optionalProperty(
        "preventsHitPointRegain",
        rider.preventsHitPointRegain,
      ),
      expiresAt: timedConditionExpiration(hit, rider),
    },
  });
  return battleCreatureWithActiveEffects(allocation.owner, [
    ...allocation.owner.activeEffects.filter(
      (effect) => !isSameTimedCondition(hit, rider, effect),
    ),
    allocation.effect,
  ]);
}

function isSameTimedCondition(
  hit: TimedConditionHit,
  rider: StatBlockAttackTimedConditionRider,
  effect: BattleActiveEffect,
): boolean {
  return (
    isConditionActiveEffect(effect) &&
    effect.sourceProcedureRef === hit.timedConditions.procedureRef &&
    effect.sourceCombatantId === hit.attackerId &&
    givesCondition(effect, rider.condition)
  );
}

function timedConditionExpiration(
  hit: TimedConditionHit,
  rider: StatBlockAttackTimedConditionRider,
): BattleActiveEffectExpiration {
  return Match.value(rider.expiresAt).pipe(
    Match.when("source_next_turn_start", () => ({
      kind: "startOfTurn" as const,
      combatantId: hit.attackerId,
    })),
    Match.when("source_next_turn_end", () =>
      endOfNextTurnExpiration(
        hit.state,
        hit.attackerId,
        END_OF_NEXT_TURN_DURING_TURN,
      ),
    ),
    Match.when("target_next_turn_end", () =>
      endOfNextTurnExpiration(
        hit.state,
        hit.targetId,
        END_OF_NEXT_TURN_DURING_TURN,
      ),
    ),
    Match.exhaustive,
  );
}
