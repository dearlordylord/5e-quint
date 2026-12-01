// KERNEL-COVERAGE: runtime-owner BATTLE.D20_TEST.FAILED_D20_TEST_ADDED_DIE
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.bardic-inspiration-failed-d20-test
// Reaction reductions are subject-owned evidence. Raw accepted fills stay
// unchanged; every owner of an attack roll or an ability check derives its
// effective roll through this projection.

import { Match } from "effect";
import { map as mapArray } from "effect/Array";

import type {
  BattleAbilityCheckD20TestRerollDecision,
  BattleAttackRollD20TestRerollDecision,
  BattleAttackRollResult,
  BattleD20TestRolledDieRollReplacement,
  BattleD20TestRollReplacement,
  BattleFill,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import { subjectContinuationPhaseFor } from "./subject-continuation-phase.ts";
import { optionalProperty } from "../optional-property.ts";
import type { D20TestAbilityCheckValue } from "./d20-test-rolls-that-stand.ts";
import {
  battleResubmittedFillKeepsAcceptedFill,
  isBattleRerollDecisionFill,
  type BattleRerollDecisionFill,
} from "./battle-fill-equality.ts";

/**
 * The attack roll lowered by a Reaction's reduction. Every total is lowered,
 * its rerolls' replacements too, so the roll that stands after its reroll
 * decisions and added dice is lowered by exactly the reduction.
 */
function attackRollLoweredBy(
  attackRoll: BattleAttackRollResult,
  reduction: number,
): BattleAttackRollResult {
  const rerolls = attackRoll.d20TestRerolls;
  return {
    ...attackRoll,
    total: attackRoll.total - reduction,
    ...optionalProperty(
      "d20TestRerolls",
      rerolls === undefined
        ? undefined
        : mapArray(rerolls, (decision) =>
            attackRollRerollDecisionLoweredBy(decision, reduction),
          ),
    ),
  };
}

function attackRollRerollDecisionLoweredBy(
  decision: BattleAttackRollD20TestRerollDecision,
  reduction: number,
): BattleAttackRollD20TestRerollDecision {
  return Match.value(decision).pipe(
    Match.discriminatorsExhaustive("kind")({
      decline: (declined) => declined,
      reroll: (rerolled) => rerollLoweredBy(rerolled, reduction),
      rerollRolledDie: (rerolled) =>
        rolledDieRerollLoweredBy(rerolled, reduction),
    }),
  );
}

function abilityCheckRerollDecisionLoweredBy(
  decision: BattleAbilityCheckD20TestRerollDecision,
  reduction: number,
): BattleAbilityCheckD20TestRerollDecision {
  return Match.value(decision).pipe(
    Match.discriminatorsExhaustive("kind")({
      decline: (declined) => declined,
      reroll: (rerolled) => rerollLoweredBy(rerolled, reduction),
      rerollRolledDie: (rerolled) =>
        rolledDieRerollLoweredBy(rerolled, reduction),
    }),
  );
}

function rerollLoweredBy<
  Decision extends {
    readonly kind: "reroll";
    readonly replacement: BattleD20TestRollReplacement;
  },
>(decision: Decision, reduction: number): Decision {
  return {
    ...decision,
    replacement: {
      ...decision.replacement,
      total: decision.replacement.total - reduction,
    },
  };
}

function rolledDieRerollLoweredBy<
  Decision extends {
    readonly kind: "rerollRolledDie";
    readonly replacement: BattleD20TestRolledDieRollReplacement;
  },
>(decision: Decision, reduction: number): Decision {
  return {
    ...decision,
    replacement: {
      ...decision.replacement,
      result: {
        ...decision.replacement.result,
        total: decision.replacement.result.total - reduction,
      },
    },
  };
}

/**
 * The ability check lowered by a Reaction's reduction, every total its
 * rerolls report too, so the check that stands after its reroll decisions and
 * added dice is lowered by exactly the reduction.
 */
function abilityCheckValueLoweredBy<T extends D20TestAbilityCheckValue>(
  value: T,
  reduction: number,
): T {
  const rerolls = value.d20TestRerolls;
  return {
    ...value,
    total: value.total - reduction,
    ...optionalProperty(
      "d20TestRerolls",
      rerolls === undefined
        ? undefined
        : mapArray(rerolls, (decision) =>
            abilityCheckRerollDecisionLoweredBy(decision, reduction),
          ),
    ),
  };
}

/** The sum of the Reaction reductions a subject accepted on one roll. */
function acceptedReactionReductionAmount(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly holeId: BattleFill["holeId"];
}): number {
  const reductions =
    subjectContinuationPhaseFor(input.state, input.subject)
      .acceptedReactionRollReductions ?? [];
  return reductions.reduce(
    (total, reduction) =>
      reduction.holeId === input.holeId ? total + reduction.amount : total,
    0,
  );
}

/**
 * The fill a replay meets for a recorded roll that it asked again: the
 * submitted raw fill when it keeps the recorded fill and only adds later after-roll decisions; null for any other
 * fill. Reaction reductions belong to subject evidence, not these raw fills.
 */
export function recordedRollAnsweredAgain(
  recorded: BattleFill,
  submitted: BattleFill,
): BattleRerollDecisionFill | null {
  if (
    !isBattleRerollDecisionFill(submitted) ||
    submitted.holeId !== recorded.holeId
  ) {
    return null;
  }
  return battleResubmittedFillKeepsAcceptedFill(recorded, submitted)
    ? submitted
    : null;
}

/** The effective input to a roll's after-roll fold, derived from its subject's reductions. */
export function attackRollAfterAcceptedReductions(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly holeId: BattleFill["holeId"];
  readonly attackRoll: BattleAttackRollResult;
}): BattleAttackRollResult {
  const amount = acceptedReactionReductionAmount(input);
  return amount === 0
    ? input.attackRoll
    : attackRollLoweredBy(input.attackRoll, amount);
}

/**
 * An ability check's value lowered by the Reaction reductions its subject
 * accepted on it: the input to its after-roll fold, and through the fold the
 * value its owner judges.
 */
export function abilityCheckValueAfterAcceptedReductions<
  T extends D20TestAbilityCheckValue,
>(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly holeId: BattleFill["holeId"];
  readonly value: T;
}): T {
  const amount = acceptedReactionReductionAmount(input);
  return amount === 0
    ? input.value
    : abilityCheckValueLoweredBy(input.value, amount);
}
