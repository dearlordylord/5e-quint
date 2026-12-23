// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.TIMED_CONDITION_ON_HIT
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.GRADED_SAVING_THROW_ON_HIT
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.CONDITION_UNTIL_END_TURN_SAVE_ON_HIT
// The conditions a stat block attack's hit gives its target: until a turn, past
// the battle, or for what a failed saving throw against the hit says.
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { Match } from "effect";
import {
  battleCreatureWithActiveEffects,
  givesCondition,
  isConditionActiveEffect,
} from "../active-effect/condition-ledger.ts";
import type {
  BattleActiveEffect,
  BattleActiveEffectExpiration,
  ConditionActiveEffectEndingBy,
} from "../active-effect/types.ts";
import type {
  StatBlockAttackConditionForDuration,
  StatBlockAttackConditionUntilEndTurnSave,
  StatBlockAttackConditionUntilRepeatedSave,
  StatBlockAttackSavingThrowFailure,
  StatBlockAttackSavingThrowRider,
  StatBlockAttackLastingConditionRider,
  StatBlockAttackTimedConditionRider,
  StatBlockAttackTimedConditions,
  StatBlockAttackTurnConditionRider,
} from "../battle-action-options.ts";
import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";
import type {
  BattleProcedureExecutionRef,
  BattleStatBlockProcedureExecutionRef,
  CombatantId,
} from "../identity.ts";
import { optionalProperty } from "../optional-property.ts";
import { battleCreatureStateWithKnockOutPreservedConditions } from "./creature-hit-point-state.ts";
import { conditionIsKeptFromCreature } from "./spell-condition-effects-helpers.ts";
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
    ({ condition }) =>
      !conditionIsKeptFromCreature(
        hit.state,
        hit.attackerId,
        target,
        condition,
      ),
  );
  return riders.length === 0
    ? hit.state
    : {
        ...hit.state,
        combatants: new Map(hit.state.combatants).set(
          hit.targetId,
          riders.reduce(
            (creature, rider) =>
              isLastingConditionRider(rider)
                ? withLastingCondition(creature, rider)
                : withTurnCondition(hit, creature, rider),
            target,
          ),
        ),
      };
}

function isLastingConditionRider(
  rider: StatBlockAttackTimedConditionRider,
): rider is StatBlockAttackLastingConditionRider {
  return rider.expiresAt === "after_battle";
}

/**
 * The creature with a condition that nothing in the battle times: what removes
 * the condition ends it, and another hit adds nothing (ASSUMPTIONS A131).
 */
function withLastingCondition(
  creature: BattleCreatureState,
  { condition }: StatBlockAttackLastingConditionRider,
): BattleCreatureState {
  return battleCreatureStateWithKnockOutPreservedConditions(
    creature,
    applyCondition(creature.standaloneConditions, condition),
  );
}

function withTurnCondition(
  hit: TimedConditionHit,
  creature: BattleCreatureState,
  rider: StatBlockAttackTurnConditionRider,
): BattleCreatureState {
  return withHitCondition(
    {
      procedureRef: hit.timedConditions.procedureRef,
      attackerId: hit.attackerId,
    },
    creature,
    {
      conditions: [rider.condition],
      end: { kind: "expiry" },
      ...optionalProperty(
        "preventsHitPointRegain",
        rider.preventsHitPointRegain,
      ),
      expiresAt: timedConditionExpiration(hit, rider),
    },
  );
}

type SavingThrowFailureHit = Omit<TimedConditionHit, "timedConditions"> & {
  readonly procedureRef: BattleStatBlockProcedureExecutionRef;
  readonly rider: StatBlockAttackSavingThrowRider;
  readonly failure:
    | Exclude<StatBlockAttackSavingThrowFailure, { readonly kind: "wound" }>
    | StatBlockAttackConditionForDuration;
};

/**
 * The battle once the target's failed saving throw against the hit has given
 * it what that failure gives, less what something keeps from it (ASSUMPTIONS
 * A112, A120).
 */
export function battleWithStatBlockAttackSavingThrowFailure(
  hit: SavingThrowFailureHit,
): BattleState {
  const { failure } = hit;
  if (failure.kind === "timedCondition") {
    return battleWithStatBlockAttackTimedConditions({
      ...hit,
      timedConditions: {
        procedureRef: hit.procedureRef,
        riders: [failure.timedCondition],
      },
    });
  }
  const target = hit.state.combatants.get(hit.targetId);
  return target === undefined ||
    conditionIsKeptFromCreature(
      hit.state,
      hit.attackerId,
      target,
      failure.condition,
    )
    ? hit.state
    : {
        ...hit.state,
        combatants: new Map(hit.state.combatants).set(
          hit.targetId,
          withHitCondition(
            { procedureRef: hit.procedureRef, attackerId: hit.attackerId },
            target,
            Match.value(failure).pipe(
              Match.discriminatorsExhaustive("kind")({
                conditionUntilRepeatedSave: (untilSave) =>
                  conditionUntilRepeatedSave(hit, untilSave),
                conditionUntilEndTurnSave: (untilSave) =>
                  conditionUntilEndTurnSave(hit, untilSave),
                conditionForDuration: (lasting) =>
                  conditionForDuration(hit, target, lasting),
              }),
            ),
          ),
        ),
      };
}

/**
 * The first failure's condition, until the save the target repeats at the end
 * of its next turn. The duration is the second failure's: the effect never
 * outlasts that save with its first condition.
 */
function conditionUntilRepeatedSave(
  hit: SavingThrowFailureHit,
  { condition, secondFailure }: StatBlockAttackConditionUntilRepeatedSave,
): HitCondition {
  return {
    conditions: [condition],
    end: {
      kind: "followUpSave",
      followUpSave: {
        at: endOfNextTurnExpiration(
          hit.state,
          hit.targetId,
          END_OF_NEXT_TURN_DURING_TURN,
        ),
        save: {
          ability: hit.rider.ability,
          dc: { kind: "fixed", dc: hit.rider.dc },
        },
        failedSaveConditions: [secondFailure.condition],
      },
      failedSaveDurationTicks: secondFailure.durationTicks,
    },
    expiresAt: { kind: "duration", durationTicks: secondFailure.durationTicks },
  };
}

/**
 * The failure's condition, which the target saves against at the end of each
 * of its turns. Its duration is when the target "succeeds automatically".
 */
function conditionUntilEndTurnSave(
  { rider }: SavingThrowFailureHit,
  {
    condition,
    durationTicks,
    preventsHitPointRegain,
    turnStartDamage,
  }: StatBlockAttackConditionUntilEndTurnSave,
): HitCondition {
  return {
    conditions: [condition],
    end: {
      kind: "endTurnSave",
      save: { ability: rider.ability, dc: { kind: "fixed", dc: rider.dc } },
      heightenedSpellTargetDisadvantage: null,
      damageSave: null,
    },
    expiresAt: { kind: "duration", durationTicks },
    preventsHitPointRegain,
    turnStartDamage: { ...turnStartDamage, castOn: null },
  };
}

function conditionForDuration(
  hit: SavingThrowFailureHit,
  target: BattleCreatureState,
  {
    condition,
    conditionUntilDamage,
    durationTicks,
  }: StatBlockAttackConditionForDuration,
): HitCondition {
  const expiresAt = { kind: "duration" as const, durationTicks };
  return conditionIsKeptFromCreature(
    hit.state,
    hit.attackerId,
    target,
    conditionUntilDamage,
  )
    ? { conditions: [condition], end: { kind: "expiry" }, expiresAt }
    : {
        conditions: [condition, conditionUntilDamage],
        end: { kind: "dependentConditionEndsOnDamage" },
        expiresAt,
      };
}

type HitConditionSource = {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly attackerId: CombatantId;
};

type HitConditionEnd =
  | "expiry"
  | "followUpSave"
  | "endTurnSave"
  | "dependentConditionEndsOnDamage";

/** What a hit's condition effect says besides its source. */
type HitCondition = {
  [End in HitConditionEnd]: Pick<
    ConditionActiveEffectEndingBy<End>,
    "conditions" | "end" | "expiresAt"
  > &
    Partial<
      Pick<
        ConditionActiveEffectEndingBy<End>,
        "preventsHitPointRegain" | "turnStartDamage"
      >
    >;
}[HitConditionEnd];

/** The creature with the condition, in place of an earlier hit's. */
function withHitCondition(
  source: HitConditionSource,
  creature: BattleCreatureState,
  condition: HitCondition,
): BattleCreatureState {
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: creature,
    effect: {
      kind: "condition",
      sourceProcedureRef: source.procedureRef,
      sourceCombatantId: source.attackerId,
      turnStartDamage: null,
      turnRestriction: null,
      speed: null,
      ...condition,
    },
  });
  return battleCreatureWithActiveEffects(allocation.owner, [
    ...allocation.owner.activeEffects.filter(
      (effect) => !isSameHitCondition(source, condition, effect),
    ),
    allocation.effect,
  ]);
}

// An attack can give the same condition for two lengths of time (the
// Homunculus's Bite). The shorter doesn't take the longer's place.
function isSameHitCondition(
  source: HitConditionSource,
  { conditions: [condition], expiresAt }: HitCondition,
  effect: BattleActiveEffect,
): boolean {
  return (
    isConditionActiveEffect(effect) &&
    effect.sourceProcedureRef === source.procedureRef &&
    effect.sourceCombatantId === source.attackerId &&
    effect.expiresAt.kind === expiresAt.kind &&
    givesCondition(effect, condition)
  );
}

function timedConditionExpiration(
  hit: TimedConditionHit,
  rider: StatBlockAttackTurnConditionRider,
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
