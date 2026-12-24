// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.GRADED_SAVING_THROW_ON_HIT
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.CONDITION_UNTIL_END_TURN_SAVE_ON_HIT
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SAVING_THROW_ON_HIT
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.WOUND_ON_HIT
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Ghoul, "Claw": "If the target is
// a creature that isn't an Undead or elf, it is subjected to the following
// effect. Constitution Saving Throw: DC 10. Failure: The target has the
// Paralyzed condition until the end of its next turn." Homunculus, "Bite":
// "Failure by 5 or More: The target has the Poisoned condition for 1 minute."
// Cockatrice, "Petrifying Bite": "Second Failure: The target has the Petrified
// condition, instead of the Restrained condition, for 24 hours." Pit Fiend,
// "Bite": "While Poisoned, the target can't regain Hit Points and takes 21
// (6d6) Poison damage at the start of each of its turns". Bearded Devil,
// "Infernal Glaive": "Failure: The target receives an infernal wound." Death
// Dog, "Bite": "First Failure: The target has the Poisoned condition. While
// Poisoned, [...] it repeats the save every 24 hours that elapse".
import {
  elapsedTimeTicksFromTimeSpanDuration,
  timeSpanDuration,
  type ElapsedTimeTicks,
  type SurfaceTimeSpanDurationValue,
} from "@dnd/shared/elapsed-time";
import { difficultyClass, PositiveInteger } from "@dnd/shared/types";
import type { CreatureAttackRollMechanics } from "@dnd/surface/surface/types";
import { Match, Result } from "effect";
import type {
  StatBlockAttackConditionForDuration,
  StatBlockAttackConditionForDurationEffect,
  StatBlockAttackConditionUntilEndTurnSaveEffect,
  StatBlockAttackConditionUntilRepeatedSaveEffect,
  StatBlockAttackSavingThrowEffect,
  StatBlockAttackSavingThrowFailure,
  StatBlockAttackSavingThrowRider,
  StatBlockAttackWoundEffect,
  SupportedCreatureAttackRollMechanics,
} from "./battle-action-options.ts";
import { optionalProperty } from "./optional-property.ts";
import { lastHitRiderAfterBaseDamage } from "./statblock-attack-last-hit-rider-support.ts";
import {
  statBlockAttackEffectIsTurnCondition,
  statBlockAttackTimedConditionRider,
} from "./statblock-attack-timed-condition-support.ts";

type CreatureAttackHitEffect = CreatureAttackRollMechanics["onHit"][number];
type TargetSavingThrowEffect = Extract<
  CreatureAttackHitEffect,
  { readonly kind: "target_saving_throw" }
>;
type CreatureAttackHitEffects = Pick<CreatureAttackRollMechanics, "onHit">;

export function statBlockAttackHitEffectIsSavingThrow(
  effect: CreatureAttackHitEffect,
): effect is StatBlockAttackSavingThrowEffect {
  return (
    effect.kind === "target_saving_throw" &&
    failureIsSupported(effect.onFail) &&
    failureByFiveOrMoreIsSupported(effect.onFailByFiveOrMore)
  );
}

function failureIsSupported(
  failure: TargetSavingThrowEffect["onFail"],
): failure is StatBlockAttackSavingThrowEffect["onFail"] {
  return Match.value(failure).pipe(
    Match.discriminatorsExhaustive("kind")({
      apply_condition: statBlockAttackEffectIsTurnCondition,
      apply_condition_until_repeated_save: ({ condition, onSecondFailure }) =>
        condition === "restrained" &&
        onSecondFailure.condition === "petrified" &&
        durationIsSupported(onSecondFailure.duration),
      apply_condition_until_end_turn_save: ({ condition, duration }) =>
        condition === "poisoned" && durationIsSupported(duration),
      apply_condition_until_timed_save: ({ condition, repeatsSaveEvery }) =>
        condition === "poisoned" && durationIsSupported(repeatsSaveEvery),
      receive_wound: ({ duration }) => durationIsSupported(duration),
    }),
  );
}

function failureByFiveOrMoreIsSupported(
  failure: TargetSavingThrowEffect["onFailByFiveOrMore"],
): failure is StatBlockAttackConditionForDurationEffect | undefined {
  return (
    failure === undefined ||
    (failure.condition === "poisoned" &&
      failure.whileAffected.condition === "unconscious" &&
      durationIsSupported(failure.duration))
  );
}

/**
 * A positive whole amount of a time unit. The Surface schema admits no other,
 * but a saved battle can hold one.
 */
function durationIsSupported(duration: SurfaceTimeSpanDurationValue): boolean {
  return Result.isSuccess(timeSpanDuration(duration));
}

/**
 * The saving throw a hit calls for: its last effect, after base damage alone.
 * An empty list is a hit without one; `null` is one the battle can't place.
 */
export function supportedStatBlockAttackSavingThrowRiders(
  attack: SupportedCreatureAttackRollMechanics,
): readonly StatBlockAttackSavingThrowRider[];
export function supportedStatBlockAttackSavingThrowRiders(
  attack: CreatureAttackHitEffects,
): readonly StatBlockAttackSavingThrowRider[] | null;
export function supportedStatBlockAttackSavingThrowRiders(
  attack: CreatureAttackHitEffects,
): readonly StatBlockAttackSavingThrowRider[] | null {
  return (
    lastHitRiderAfterBaseDamage(
      attack.onHit,
      "target_saving_throw",
      statBlockAttackHitEffectIsSavingThrow,
    )?.map(statBlockAttackSavingThrowRider) ?? null
  );
}

function statBlockAttackSavingThrowRider(
  effect: StatBlockAttackSavingThrowEffect,
): StatBlockAttackSavingThrowRider {
  return {
    ability: effect.ability,
    dc: difficultyClass(effect.dc),
    ...optionalProperty(
      "unaffectedCreatureTypes",
      effect.unaffectedCreatureTypes,
    ),
    ...optionalProperty("elvesAreUnaffected", effect.elvesAreUnaffected),
    onFailure: savingThrowFailure(effect),
    ...(effect.onFailByFiveOrMore === undefined
      ? {}
      : {
          onFailureByFiveOrMore: conditionForDuration(
            effect.onFailByFiveOrMore,
          ),
        }),
  };
}

function savingThrowFailure({
  ability,
  dc,
  onFail,
}: StatBlockAttackSavingThrowEffect): StatBlockAttackSavingThrowFailure {
  return Match.value(onFail).pipe(
    Match.discriminatorsExhaustive("kind")({
      apply_condition: (effect) => ({
        kind: "timedCondition" as const,
        timedCondition: statBlockAttackTimedConditionRider(effect),
      }),
      // "It repeats the save every 24 hours that elapse": the hit's own save.
      apply_condition_until_timed_save: ({
        condition,
        repeatsSaveEvery: { amount, unit },
        onSubsequentFailure,
      }) => ({
        kind: "timedCondition" as const,
        timedCondition: {
          condition,
          expiresAt: "after_battle" as const,
          laterSave: {
            ability,
            dc: difficultyClass(dc),
            comes: {
              kind: "every" as const,
              amount: PositiveInteger(amount),
              unit,
            },
            failureHitPointMaximumDecrease:
              onSubsequentFailure.hitPointMaximumDecrease.expr,
          },
        },
      }),
      apply_condition_until_repeated_save: conditionUntilRepeatedSave,
      apply_condition_until_end_turn_save: conditionUntilEndTurnSave,
      receive_wound: woundLeftByHit,
    }),
  );
}

function conditionUntilEndTurnSave({
  condition,
  duration,
  whileAffected: { preventsHitPointRegain, turnStartDamage },
}: StatBlockAttackConditionUntilEndTurnSaveEffect): StatBlockAttackSavingThrowFailure {
  return {
    kind: "conditionUntilEndTurnSave",
    condition,
    durationTicks: authoredDurationTicks(duration),
    preventsHitPointRegain,
    turnStartDamage: {
      expr: turnStartDamage.amount.expr,
      damageType: turnStartDamage.damageType,
    },
  };
}

function woundLeftByHit({
  wound,
  duration,
  turnStartHitPointLoss,
  stanch: { ability, skill, dc },
}: StatBlockAttackWoundEffect): StatBlockAttackSavingThrowFailure {
  return {
    kind: "wound",
    woundKind: wound,
    durationTicks: authoredDurationTicks(duration),
    turnStartHitPointLoss: turnStartHitPointLoss.expr,
    stanchCheck: { ability, skill, dc: difficultyClass(dc) },
  };
}

function conditionUntilRepeatedSave({
  condition,
  onSecondFailure,
}: StatBlockAttackConditionUntilRepeatedSaveEffect): StatBlockAttackSavingThrowFailure {
  return {
    kind: "conditionUntilRepeatedSave",
    condition,
    secondFailure: {
      condition: onSecondFailure.condition,
      durationTicks: authoredDurationTicks(onSecondFailure.duration),
    },
  };
}

function conditionForDuration({
  condition,
  duration,
  whileAffected,
}: StatBlockAttackConditionForDurationEffect): StatBlockAttackConditionForDuration {
  return {
    kind: "conditionForDuration",
    condition,
    durationTicks: authoredDurationTicks(duration),
    conditionUntilDamage: whileAffected.condition,
  };
}

/** The ticks of a duration that `durationIsSupported` admitted. */
function authoredDurationTicks(
  duration: SurfaceTimeSpanDurationValue,
): ElapsedTimeTicks {
  return Result.getOrThrow(elapsedTimeTicksFromTimeSpanDuration(duration));
}
