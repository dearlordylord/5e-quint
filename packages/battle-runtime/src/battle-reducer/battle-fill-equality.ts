import type {
  BattleAbilityCheckAddedDieDecision,
  BattleAttackRollResult,
  BattleCunningStrikeOptionChoice,
  BattleD20RollModifierDiceRoll,
  BattleD20TestDieRerollDecision,
  BattleD20TestOutcome,
  BattleD20TestOutcomeRerollDecision,
  BattleD20TestRollRerollDecision,
  BattleFill,
  BattleMovementFillValueCommon,
  BattleOpportunityAttackThreatReport,
  BattleRolledDiceFill,
  BattleRolledOutcomeAddedDieDecision,
  BattleRolledOutcomeD20TestRerollDecision,
  BattleSavingThrowOutcome,
} from "../battle-state-execution.ts";
import { FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND } from "../battle-state-execution.ts";
import { canonicalStructuralKey } from "@dnd/shared/structural-value";
import { Match } from "effect";
import { sameMultisetBy } from "../mechanical-equality.ts";
import { d20TestRollsEqual } from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  d20TestOutcomeThatStands,
  isD20TestOutcome,
} from "./d20-test-rolls-that-stand.ts";
import { opportunityAttackThreatEqual } from "./opportunity-attack-equality.ts";

/**
 * The fill kinds with an equality of their own
 * ({@link battleContinuationFillEquals}), such as a list whose order doesn't
 * matter. A completed start-turn prefix may hold only these.
 */
export const BATTLE_CONTINUATION_COMPARABLE_FILL_KINDS = [
  "targetChoice",
  "targetSpatialFacts",
  "frightenedSourceSight",
  "attackRoll",
  "rolledDice",
  "heroicInspirationDamageDieDecision",
  "heroicInspirationDamageDieReplacement",
  "attackDamageDisposition",
  "concentrationSavingThrow",
  "savingThrowOutcome",
  "movement",
  "persistentAreaSourceTurnTranslation",
  "endTurnOccurrenceOrder",
  "selfRestorationChoice",
  "startTurnOccurrenceOrder",
  "consumableRecipient",
  "cantripDamageTemporaryHitPointsRecipient",
  "temporaryHitPointChoice",
  "turnStartHeroicInspirationChoice",
  "toolPossessionFacts",
  "cunningStrikeOption",
  "cunningStrikeEndTurnCoverFacts",
  "deathSavingThrow",
  "statBlockRechargeRoll",
  "simultaneousEffectOrder",
  "triggeredUseDecision",
  "unitFeatureDecision",
  "grappleOutcome",
] as const satisfies ReadonlyArray<BattleFill["kind"]>;

export type BattleContinuationComparableFill = Extract<
  BattleFill,
  {
    readonly kind: (typeof BATTLE_CONTINUATION_COMPARABLE_FILL_KINDS)[number];
  }
>;

export function isBattleContinuationComparableFill(
  fill: BattleFill,
): fill is BattleContinuationComparableFill {
  return BATTLE_CONTINUATION_COMPARABLE_FILL_KINDS.some(
    (kind) => kind === fill.kind,
  );
}

export function battleContinuationFillEquals(
  a: BattleContinuationComparableFill,
  b: BattleContinuationComparableFill,
): boolean {
  return Match.value(a).pipe(
    Match.discriminatorsExhaustive("kind")({
      targetChoice: (left) =>
        b.kind === "targetChoice" &&
        left.holeId === b.holeId &&
        left.value === b.value,
      targetSpatialFacts: (left) =>
        b.kind === "targetSpatialFacts" &&
        left.holeId === b.holeId &&
        sameMultisetBy(
          left.spatialFacts,
          b.spatialFacts,
          (leftFact, rightFact) =>
            canonicalStructuralKey(leftFact) ===
            canonicalStructuralKey(rightFact),
        ),
      frightenedSourceSight: (left) =>
        b.kind === "frightenedSourceSight" &&
        left.holeId === b.holeId &&
        sameMultisetBy(
          left.value.sourceFacts,
          b.value.sourceFacts,
          (leftFact, rightFact) =>
            canonicalStructuralKey(leftFact) ===
            canonicalStructuralKey(rightFact),
        ),
      attackRoll: (left) =>
        b.kind === "attackRoll" &&
        left.holeId === b.holeId &&
        attackRollResultsEqual(left.value, b.value),
      rolledDice: (left) =>
        b.kind === "rolledDice" &&
        left.holeId === b.holeId &&
        rolledDiceGroupsEqual(left.value, b.value) &&
        spellDamageRerollDecisionsEqual(
          left.spellDamageReroll,
          b.spellDamageReroll,
        ) &&
        spellDamageRollAbilityModifiersEqual(
          left.spellDamageRollAbilityModifiers,
          b.spellDamageRollAbilityModifiers,
        ),
      heroicInspirationDamageDieDecision: (left) =>
        b.kind === "heroicInspirationDamageDieDecision" &&
        left.holeId === b.holeId &&
        canonicalStructuralKey(left.value) === canonicalStructuralKey(b.value),
      heroicInspirationDamageDieReplacement: (left) =>
        b.kind === "heroicInspirationDamageDieReplacement" &&
        left.holeId === b.holeId &&
        left.value === b.value,
      attackDamageDisposition: (left) =>
        b.kind === "attackDamageDisposition" &&
        left.holeId === b.holeId &&
        left.value.kind === b.value.kind &&
        (left.value.kind !== "zeroHitPointReplacement" ||
          (b.value.kind === "zeroHitPointReplacement" &&
            left.value.procedureRef === b.value.procedureRef)),
      concentrationSavingThrow: (left) =>
        b.kind === "concentrationSavingThrow" &&
        left.holeId === b.holeId &&
        savingThrowRollsAndDecisionsEqual(left.value, b.value),
      savingThrowOutcome: (left) =>
        b.kind === "savingThrowOutcome" &&
        left.holeId === b.holeId &&
        savingThrowOutcomeValuesEqual(left.value, b.value),
      movement: (left) =>
        b.kind === "movement" &&
        left.holeId === b.holeId &&
        movementFillValuesEqual(left.value, b.value),
      persistentAreaSourceTurnTranslation: (left) =>
        b.kind === "persistentAreaSourceTurnTranslation" &&
        left.holeId === b.holeId &&
        arrayValuesEqual(
          left.value.affectedCombatantIdsInResolutionOrder,
          b.value.affectedCombatantIdsInResolutionOrder,
        ) &&
        sameSpellAreaMembershipKey(left.value.sameSpellAreaMembership) ===
          sameSpellAreaMembershipKey(b.value.sameSpellAreaMembership),
      endTurnOccurrenceOrder: (left) =>
        b.kind === "endTurnOccurrenceOrder" &&
        left.holeId === b.holeId &&
        arrayValuesEqual(left.value.occurrenceIds, b.value.occurrenceIds),
      selfRestorationChoice: (left) =>
        b.kind === "selfRestorationChoice" &&
        left.holeId === b.holeId &&
        (left.value.kind === "decline"
          ? b.value.kind === "decline"
          : b.value.kind === "remove" &&
            left.value.condition === b.value.condition),
      startTurnOccurrenceOrder: (left) =>
        b.kind === "startTurnOccurrenceOrder" &&
        left.holeId === b.holeId &&
        arrayValuesEqual(left.value.occurrenceIds, b.value.occurrenceIds),
      consumableRecipient: (left) =>
        b.kind === "consumableRecipient" &&
        left.holeId === b.holeId &&
        canonicalStructuralKey(left.value) === canonicalStructuralKey(b.value),
      cantripDamageTemporaryHitPointsRecipient: (left) =>
        b.kind === "cantripDamageTemporaryHitPointsRecipient" &&
        left.holeId === b.holeId &&
        canonicalStructuralKey(left.value) === canonicalStructuralKey(b.value),
      temporaryHitPointChoice: (left) =>
        b.kind === "temporaryHitPointChoice" &&
        left.holeId === b.holeId &&
        left.value === b.value,
      turnStartHeroicInspirationChoice: (left) =>
        b.kind === "turnStartHeroicInspirationChoice" &&
        left.holeId === b.holeId &&
        left.value === b.value,
      toolPossessionFacts: (left) =>
        b.kind === "toolPossessionFacts" &&
        left.holeId === b.holeId &&
        arrayValuesEqual(left.value.toolIdsOnPerson, b.value.toolIdsOnPerson),
      cunningStrikeOption: (left) =>
        b.kind === "cunningStrikeOption" &&
        left.holeId === b.holeId &&
        cunningStrikeOptionChoicesEqual(left.value, b.value),
      cunningStrikeEndTurnCoverFacts: (left) =>
        b.kind === "cunningStrikeEndTurnCoverFacts" &&
        left.holeId === b.holeId &&
        left.value.cover === b.value.cover,
      deathSavingThrow: (left) =>
        b.kind === "deathSavingThrow" &&
        left.holeId === b.holeId &&
        left.value === b.value &&
        d20RollModifierDiceEqual(
          left.d20RollModifierDice,
          b.d20RollModifierDice,
        ) &&
        rerollDecisionListsEqual(
          left.d20TestRerolls,
          b.d20TestRerolls,
          d20TestDieRerollDecisionsEqual,
        ) &&
        rerollDecisionListsEqual(
          left.d20TestAddedDice,
          b.d20TestAddedDice,
          d20TestAddedDieDecisionsEqual,
        ),
      simultaneousEffectOrder: (left) =>
        b.kind === "simultaneousEffectOrder" &&
        left.holeId === b.holeId &&
        canonicalStructuralKey(left.value) === canonicalStructuralKey(b.value),
      triggeredUseDecision: (left) =>
        b.kind === "triggeredUseDecision" &&
        left.holeId === b.holeId &&
        left.value === b.value,
      unitFeatureDecision: (left) =>
        b.kind === "unitFeatureDecision" &&
        left.holeId === b.holeId &&
        canonicalStructuralKey(left.value) === canonicalStructuralKey(b.value),
      grappleOutcome: (left) =>
        b.kind === "grappleOutcome" &&
        left.holeId === b.holeId &&
        canonicalStructuralKey(left.value) ===
          canonicalStructuralKey(b.value) &&
        sameMultisetBy(
          left.relationshipFacts ?? [],
          b.relationshipFacts ?? [],
          (leftFact, rightFact) =>
            canonicalStructuralKey(leftFact) ===
            canonicalStructuralKey(rightFact),
        ),
      statBlockRechargeRoll: (left) =>
        b.kind === "statBlockRechargeRoll" &&
        left.holeId === b.holeId &&
        sameMultisetBy(
          left.value,
          b.value,
          (leftResult, rightResult) =>
            leftResult.target === rightResult.target &&
            leftResult.roll === rightResult.roll,
        ),
    }),
  );
}

/**
 * Whether two death saves give the same dice for their roll modifier terms:
 * both give none, or both give the same rolls in the same order. Order counts,
 * as it does when a resubmitted fill is compared with the accepted one.
 */
function d20RollModifierDiceEqual(
  left: readonly BattleD20RollModifierDiceRoll[] | undefined,
  right: readonly BattleD20RollModifierDiceRoll[] | undefined,
): boolean {
  return left === undefined || right === undefined
    ? left === right
    : left.length === right.length &&
        left.every((leftRoll, index) => {
          const rightRoll = right[index];
          return (
            rightRoll !== undefined &&
            leftRoll.sourceCombatantId === rightRoll.sourceCombatantId &&
            leftRoll.sourceProcedureRef === rightRoll.sourceProcedureRef &&
            arrayValuesEqual(leftRoll.results, rightRoll.results)
          );
        });
}

export function battleFillPrefixAccumulated(
  prefix: readonly BattleContinuationComparableFill[],
  fills: readonly BattleContinuationComparableFill[],
): boolean {
  return (
    fills.length >= prefix.length &&
    prefix.every((fill, index) =>
      battleContinuationFillEquals(fill, fills[index]!),
    )
  );
}

/**
 * Fill kinds whose holes the pending frontier asks again for an after-roll
 * decision: each D20 Test roll's ordered reroll decisions, and an ability
 * check's or a saving throw's ordered added dice.
 */
const BATTLE_REROLL_DECISION_FILL_KINDS = [
  "attackRoll",
  "abilityCheck",
  "concentrationSavingThrow",
  "savingThrowOutcome",
  "deathSavingThrow",
  "grappleOutcome",
  "shoveOutcome",
  "targetingSaveInterdictionOutcome",
] as const satisfies ReadonlyArray<BattleFill["kind"]>;

export type BattleRerollDecisionFill = Extract<
  BattleFill,
  { readonly kind: (typeof BATTLE_REROLL_DECISION_FILL_KINDS)[number] }
>;

/** Whether the fill is a D20 Test roll, which may carry after-roll decisions. */
export function isBattleRerollDecisionFill(
  fill: BattleFill,
): fill is BattleRerollDecisionFill {
  return BATTLE_REROLL_DECISION_FILL_KINDS.some((kind) => kind === fill.kind);
}

/**
 * Whether a fill submitted again for a hole the pending frontier asks again
 * keeps the accepted fill: it is the same fill, except that it may add
 * after-roll decisions after the accepted ones. With them, an ability check may
 * add the table's range facts for the reactors who could lower it, and a saving
 * throw may bring its margin and what its failure does up to date with the roll
 * that then stands.
 */
export function battleResubmittedFillKeepsAcceptedFill(
  accepted: BattleFill,
  resubmitted: BattleFill,
): boolean {
  if (
    accepted.kind === "frightenedSourceSight" &&
    resubmitted.kind === "frightenedSourceSight"
  ) {
    return battleContinuationFillEquals(accepted, resubmitted);
  }
  const atAcceptedDecisions = isBattleRerollDecisionFill(resubmitted)
    ? resubmittedFillAtAcceptedDecisions(accepted, resubmitted)
    : resubmitted;
  return (
    atAcceptedDecisions !== null &&
    canonicalStructuralKey(accepted) ===
      canonicalStructuralKey(atAcceptedDecisions)
  );
}

/**
 * The answers suspended work kept, with the submitted ones: a kept roll asked
 * again is answered by its resubmission, a repeated answer adds nothing, and
 * the rest are new.
 */
export function battleKeptAnswersWithSubmitted(
  kept: readonly BattleFill[],
  submitted: readonly BattleFill[],
): readonly BattleFill[] {
  return [
    ...kept.map(
      (answer) =>
        submitted.find((fill) =>
          battleResubmittedFillKeepsAcceptedFill(answer, fill),
        ) ?? answer,
    ),
    ...submitted.filter(
      (fill) =>
        !kept.some((answer) =>
          battleResubmittedFillKeepsAcceptedFill(answer, fill),
        ),
    ),
  ];
}

/**
 * The resubmitted fill with only the after-roll decisions the accepted fill
 * made, or null when its decisions don't extend the accepted ones. The result
 * is compared by structure only.
 */
function resubmittedFillAtAcceptedDecisions(
  accepted: BattleFill,
  resubmitted: BattleRerollDecisionFill,
): object | null {
  return Match.value(resubmitted).pipe(
    Match.discriminatorsExhaustive("kind")({
      attackRoll: (fill) => {
        const value = valueAtAcceptedAddedDice(
          valueAtAcceptedRerolls(
            fill.value,
            accepted.kind === "attackRoll"
              ? accepted.value.d20TestRerolls
              : undefined,
            d20TestRollRerollDecisionsEqual,
          ),
          accepted.kind === "attackRoll"
            ? accepted.value.d20TestAddedDice
            : undefined,
          d20TestAddedDieDecisionsEqual,
        );
        return value === null ? null : { ...fill, value };
      },
      abilityCheck: (fill) => {
        const value = valueAtAcceptedAddedDice(
          valueAtAcceptedRerolls(
            fill.value,
            accepted.kind === "abilityCheck"
              ? accepted.value.d20TestRerolls
              : undefined,
            d20TestRollRerollDecisionsEqual,
          ),
          accepted.kind === "abilityCheck"
            ? accepted.value.d20TestAddedDice
            : undefined,
          d20TestAddedDieDecisionsEqual,
        );
        if (value === null) return null;
        // A check that stands successful is asked again for the range of
        // the reactors who could lower it, so the facts may be added too.
        const { reactionReductionRangeFacts: _addedRangeFacts, ...unplaced } =
          fill;
        return accepted.kind === "abilityCheck" &&
          accepted.reactionReductionRangeFacts === undefined
          ? { ...unplaced, value }
          : { ...fill, value };
      },
      concentrationSavingThrow: (fill) => {
        const value = savingThrowOutcomeAtAcceptedDecisions(
          fill.value,
          accepted.kind === "concentrationSavingThrow"
            ? accepted.value
            : undefined,
        );
        return value === null ? null : { ...fill, value };
      },
      savingThrowOutcome: (fill) => {
        const acceptedOutcomes =
          accepted.kind === "savingThrowOutcome"
            ? accepted.value.outcomes
            : undefined;
        const outcomes = fill.value.outcomes.map((outcome, index) =>
          savingThrowWithMarginAtAcceptedDecisions(
            outcome,
            acceptedOutcomes?.[index],
          ),
        );
        return outcomes.includes(null)
          ? null
          : { ...fill, value: { ...fill.value, outcomes } };
      },
      deathSavingThrow: (fill) =>
        valueAtAcceptedAddedDice(
          valueAtAcceptedRerolls(
            fill,
            accepted.kind === "deathSavingThrow"
              ? accepted.d20TestRerolls
              : undefined,
            d20TestDieRerollDecisionsEqual,
          ),
          accepted.kind === "deathSavingThrow"
            ? accepted.d20TestAddedDice
            : undefined,
          d20TestAddedDieDecisionsEqual,
        ),
      grappleOutcome: (fill) => {
        // A check to escape brings no decisions.
        if (!isD20TestOutcome(fill.value)) return fill;
        const value = savingThrowOutcomeAtAcceptedDecisions(
          fill.value,
          accepted.kind === "grappleOutcome" && isD20TestOutcome(accepted.value)
            ? accepted.value
            : undefined,
        );
        return value === null ? null : { ...fill, value };
      },
      shoveOutcome: (fill) => {
        const { failedEffect, ...savingThrow } = fill.value;
        const acceptedValue =
          accepted.kind === "shoveOutcome" ? accepted.value : undefined;
        const value = savingThrowWithFailureAtAcceptedDecisions({
          failureKey: "failedEffect",
          savingThrow,
          failure: failedEffect,
          accepted: acceptedValue,
          acceptedFailure: acceptedValue?.failedEffect,
        });
        return value === null ? null : { ...fill, value };
      },
      targetingSaveInterdictionOutcome: (fill) => {
        const { failedOutcome, ...savingThrow } = fill.value;
        const acceptedValue =
          accepted.kind === "targetingSaveInterdictionOutcome"
            ? accepted.value
            : undefined;
        const value = savingThrowWithFailureAtAcceptedDecisions({
          failureKey: "failedOutcome",
          savingThrow,
          failure: failedOutcome,
          accepted: acceptedValue,
          acceptedFailure: acceptedValue?.failedOutcome,
        });
        return value === null ? null : { ...fill, value };
      },
    }),
  );
}

/**
 * A saving throw's outcome with only the accepted after-roll decisions, when
 * the resubmitted ones extend them. An accepted choice to succeed stays as it
 * is; without one, the resubmission may add it.
 */
function savingThrowOutcomeAtAcceptedDecisions(
  outcome: BattleD20TestOutcome,
  accepted: BattleD20TestOutcome | undefined,
): object | null {
  const { failedSavingThrowSuccess, ...undecided } = outcome;
  return valueAtAcceptedAddedDice(
    valueAtAcceptedRerolls(
      accepted?.failedSavingThrowSuccess === undefined
        ? undecided
        : { ...undecided, failedSavingThrowSuccess },
      accepted?.d20TestRerolls,
      rolledOutcomeRerollDecisionsEqual,
    ),
    accepted?.d20TestAddedDice,
    d20TestAddedDieDecisionsEqual,
  );
}

function decisionsAfterAccepted<Decision>(
  resubmitted: readonly Decision[] = [],
  accepted: readonly Decision[] = [],
): readonly Decision[] {
  return resubmitted.slice(accepted.length);
}

/** The decisions a resubmission adds to a saving throw's accepted ones. */
function savingThrowDecisionsAdded(
  outcome: BattleD20TestOutcome,
  accepted: BattleD20TestOutcome | undefined,
) {
  const choiceToSucceed =
    accepted?.failedSavingThrowSuccess === undefined
      ? outcome.failedSavingThrowSuccess
      : undefined;
  return [
    ...decisionsAfterAccepted(outcome.d20TestRerolls, accepted?.d20TestRerolls),
    ...decisionsAfterAccepted(
      outcome.d20TestAddedDice,
      accepted?.d20TestAddedDice,
    ),
    ...(choiceToSucceed === undefined ? [] : [choiceToSucceed]),
  ];
}

/** The outcome with one fact as the accepted outcome has it, or without it. */
function outcomeWithAcceptedFact(
  outcome: object,
  key: "failedByFiveOrMore" | "failedEffect" | "failedOutcome",
  acceptedFact: unknown,
): object {
  return {
    ...Object.fromEntries(
      Object.entries(outcome).filter(([name]) => name !== key),
    ),
    ...(acceptedFact === undefined ? {} : { [key]: acceptedFact }),
  };
}

/**
 * A saving throw's outcome with only the accepted after-roll decisions. Its
 * margin describes the roll that stands, so a reroll or an added die may
 * change it; the check of the outcome judges the new one.
 */
function savingThrowWithMarginAtAcceptedDecisions(
  outcome: BattleSavingThrowOutcome,
  accepted: BattleSavingThrowOutcome | undefined,
): object | null {
  const value = savingThrowOutcomeAtAcceptedDecisions(outcome, accepted);
  const rollChanged = savingThrowDecisionsAdded(outcome, accepted).some(
    ({ kind }) => kind !== "decline" && kind !== "succeed",
  );
  return value === null || !rollChanged
    ? value
    : outcomeWithAcceptedFact(
        value,
        "failedByFiveOrMore",
        accepted?.failedByFiveOrMore,
      );
}

/**
 * A saving throw's outcome with only the accepted after-roll decisions, and
 * with what its failure does as the accepted outcome has it. That is needed
 * only once the save stands failed, so the resubmission may add it, may correct
 * it while it adds a decision, and may leave it out once the save stands
 * successful.
 */
function savingThrowWithFailureAtAcceptedDecisions<Failure>(input: {
  readonly failureKey: "failedEffect" | "failedOutcome";
  readonly savingThrow: BattleD20TestOutcome;
  readonly failure: Failure | undefined;
  readonly accepted: BattleD20TestOutcome | undefined;
  readonly acceptedFailure: Failure | undefined;
}): object | null {
  const value = savingThrowOutcomeAtAcceptedDecisions(
    input.savingThrow,
    input.accepted,
  );
  if (value === null || input.acceptedFailure === undefined) return value;
  const mayDiffer =
    input.failure === undefined
      ? d20TestOutcomeThatStands(input.savingThrow).succeeded
      : savingThrowDecisionsAdded(input.savingThrow, input.accepted).length > 0;
  return outcomeWithAcceptedFact(
    value,
    input.failureKey,
    mayDiffer ? input.acceptedFailure : input.failure,
  );
}

/**
 * Whether the resubmitted decisions start with the accepted ones; a
 * resubmission may add decisions after the accepted ones.
 */
function decisionsExtendAccepted<Decision>(
  resubmitted: readonly Decision[] | undefined,
  accepted: readonly Decision[] | undefined,
  decisionsEqual: (a: Decision, b: Decision) => boolean,
): boolean {
  return (
    accepted === undefined ||
    (resubmitted !== undefined &&
      accepted.length <= resubmitted.length &&
      accepted.every((decision, index) =>
        decisionsEqual(decision, resubmitted[index]!),
      ))
  );
}

/** A roll with only the accepted reroll decisions, when the resubmitted ones extend them. */
function valueAtAcceptedRerolls<
  Decision,
  Value extends { readonly d20TestRerolls?: readonly Decision[] },
>(
  value: Value,
  accepted: readonly Decision[] | undefined,
  decisionsEqual: (a: Decision, b: Decision) => boolean,
): Omit<Value, "d20TestRerolls"> | null {
  if (!decisionsExtendAccepted(value.d20TestRerolls, accepted, decisionsEqual))
    return null;
  const { d20TestRerolls: _resubmitted, ...withoutRerolls } = value;
  return accepted === undefined
    ? withoutRerolls
    : { ...withoutRerolls, d20TestRerolls: accepted };
}

/** A roll with only the accepted added dice, when the resubmitted ones extend them. */
function valueAtAcceptedAddedDice<
  Decision,
  Value extends { readonly d20TestAddedDice?: readonly Decision[] },
>(
  value: Value | null,
  accepted: readonly Decision[] | undefined,
  decisionsEqual: (a: Decision, b: Decision) => boolean,
): object | null {
  if (
    value === null ||
    !decisionsExtendAccepted(value.d20TestAddedDice, accepted, decisionsEqual)
  )
    return null;
  const { d20TestAddedDice: _resubmitted, ...withoutAddedDice } = value;
  return accepted === undefined
    ? withoutAddedDice
    : { ...withoutAddedDice, d20TestAddedDice: accepted };
}

type ComparableAttackRollResult = Pick<
  BattleAttackRollResult,
  "total" | "d20TestRoll"
> &
  Partial<
    Pick<
      BattleAttackRollResult,
      | "activatedOngoingFeatureProcedureRef"
      | "missToHitReplacementProcedureRef"
      | "d20TestRerolls"
      | "d20TestAddedDice"
    >
  >;

function attackRollResultsEqual(
  a: ComparableAttackRollResult,
  b: ComparableAttackRollResult,
): boolean {
  return (
    a.total === b.total &&
    d20TestRollsEqual(a.d20TestRoll, b.d20TestRoll) &&
    a.activatedOngoingFeatureProcedureRef ===
      b.activatedOngoingFeatureProcedureRef &&
    a.missToHitReplacementProcedureRef === b.missToHitReplacementProcedureRef &&
    rerollDecisionListsEqual(
      a.d20TestRerolls,
      b.d20TestRerolls,
      d20TestRollRerollDecisionsEqual,
    ) &&
    rerollDecisionListsEqual(
      a.d20TestAddedDice,
      b.d20TestAddedDice,
      d20TestAddedDieDecisionsEqual,
    )
  );
}

function rerollDecisionListsEqual<Decision>(
  a: readonly Decision[] | undefined,
  b: readonly Decision[] | undefined,
  decisionsEqual: (a: Decision, b: Decision) => boolean,
): boolean {
  if (a === undefined || b === undefined) {
    return a === b;
  }
  return (
    a.length === b.length &&
    a.every((decision, index) => decisionsEqual(decision, b[index]!))
  );
}

function d20TestRollRerollDecisionsEqual<EffectKind extends string>(
  a: BattleD20TestRollRerollDecision<EffectKind>,
  b: BattleD20TestRollRerollDecision<EffectKind>,
): boolean {
  return Match.value(a).pipe(
    Match.discriminatorsExhaustive("kind")({
      decline: (left) =>
        b.kind === "decline" && left.effectKind === b.effectKind,
      reroll: (left) =>
        b.kind === "reroll" &&
        left.effectKind === b.effectKind &&
        attackRollResultsEqual(left.replacement, b.replacement),
      rerollRolledDie: (left) =>
        b.kind === "rerollRolledDie" &&
        left.effectKind === b.effectKind &&
        left.replacement.die === b.replacement.die &&
        attackRollResultsEqual(left.replacement.result, b.replacement.result),
    }),
  );
}

function d20TestOutcomeRerollDecisionsEqual<EffectKind extends string>(
  a: BattleD20TestOutcomeRerollDecision<EffectKind>,
  b: BattleD20TestOutcomeRerollDecision<EffectKind>,
): boolean {
  return Match.value(a).pipe(
    Match.discriminatorsExhaustive("kind")({
      decline: (left) =>
        b.kind === "decline" && left.effectKind === b.effectKind,
      reroll: (left) =>
        b.kind === "reroll" &&
        left.effectKind === b.effectKind &&
        left.replacement.succeeded === b.replacement.succeeded &&
        d20TestRollsEqual(
          left.replacement.d20TestRoll,
          b.replacement.d20TestRoll,
        ),
      rerollRolledDie: (left) =>
        b.kind === "rerollRolledDie" &&
        left.effectKind === b.effectKind &&
        left.replacement.die === b.replacement.die &&
        left.replacement.result.succeeded === b.replacement.result.succeeded &&
        d20TestRollsEqual(
          left.replacement.result.d20TestRoll,
          b.replacement.result.d20TestRoll,
        ),
    }),
  );
}

function rolledOutcomeRerollDecisionsEqual(
  a: BattleRolledOutcomeD20TestRerollDecision,
  b: BattleRolledOutcomeD20TestRerollDecision,
): boolean {
  if (
    a.effectKind === FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND ||
    b.effectKind === FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND
  ) {
    return canonicalStructuralKey(a) === canonicalStructuralKey(b);
  }
  return d20TestOutcomeRerollDecisionsEqual(a, b);
}

type ComparableAddedDieDecision =
  | BattleAbilityCheckAddedDieDecision
  | BattleRolledOutcomeAddedDieDecision;

function d20TestAddedDieDecisionsEqual(
  a: ComparableAddedDieDecision,
  b: ComparableAddedDieDecision,
): boolean {
  return canonicalStructuralKey(a) === canonicalStructuralKey(b);
}

function d20TestDieRerollDecisionsEqual<EffectKind extends string>(
  a: BattleD20TestDieRerollDecision<EffectKind>,
  b: BattleD20TestDieRerollDecision<EffectKind>,
): boolean {
  return Match.value(a).pipe(
    Match.discriminatorsExhaustive("kind")({
      decline: (left) =>
        b.kind === "decline" && left.effectKind === b.effectKind,
      reroll: (left) =>
        b.kind === "reroll" &&
        left.effectKind === b.effectKind &&
        left.replacement === b.replacement,
    }),
  );
}

function savingThrowOutcomeValuesEqual(
  a: Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>["value"],
  b: Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>["value"],
): boolean {
  return (
    a.outcomes.length === b.outcomes.length &&
    a.outcomes.every((outcome, index) =>
      savingThrowOutcomesEqual(outcome, b.outcomes[index]),
    )
  );
}

function savingThrowOutcomesEqual(
  a: BattleSavingThrowOutcome,
  b: BattleSavingThrowOutcome | undefined,
): boolean {
  return (
    b !== undefined &&
    a.targetId === b.targetId &&
    a.failedByFiveOrMore === b.failedByFiveOrMore &&
    savingThrowRollsAndDecisionsEqual(a, b)
  );
}

/** Whether two answers give a saving throw the same roll, ruling and after-roll decisions. */
function savingThrowRollsAndDecisionsEqual(
  a: BattleD20TestOutcome,
  b: BattleD20TestOutcome,
): boolean {
  return (
    a.succeeded === b.succeeded &&
    d20TestRollsEqual(a.d20TestRoll, b.d20TestRoll) &&
    a.withoutRoll === b.withoutRoll &&
    a.failedSavingThrowSuccess?.kind === b.failedSavingThrowSuccess?.kind &&
    rerollDecisionListsEqual(
      a.d20TestRerolls,
      b.d20TestRerolls,
      rolledOutcomeRerollDecisionsEqual,
    ) &&
    rerollDecisionListsEqual(
      a.d20TestAddedDice,
      b.d20TestAddedDice,
      d20TestAddedDieDecisionsEqual,
    )
  );
}

// The membership facts' key, independent of the order the table lists
// creatures and castings in: neither order means anything.
function sameSpellAreaMembershipKey(
  membership: Extract<
    BattleFill,
    { readonly kind: "persistentAreaSourceTurnTranslation" }
  >["value"]["sameSpellAreaMembership"],
): string {
  return canonicalStructuralKey(
    (membership ?? [])
      .map(({ combatantId, areas }) => ({
        combatantId,
        areas: [...areas].sort((left, right) =>
          left.effectRef.localeCompare(right.effectRef),
        ),
      }))
      .sort((left, right) => left.combatantId.localeCompare(right.combatantId)),
  );
}

function movementFillValuesEqual(
  a: Extract<BattleFill, { readonly kind: "movement" }>["value"],
  b: Extract<BattleFill, { readonly kind: "movement" }>["value"],
): boolean {
  return (
    a.speedKind === b.speedKind &&
    movementPathsEqual(a.path, b.path) &&
    acrobaticMovementFactsEqual(a.acrobaticMovement, b.acrobaticMovement) &&
    frightenedSourceApproachesEqual(
      a.frightenedSourceApproaches,
      b.frightenedSourceApproaches,
    ) &&
    opportunityAttackThreatListsEqual(
      a.provokedOpportunityAttacks,
      b.provokedOpportunityAttacks,
    )
  );
}

function frightenedSourceApproachesEqual(
  a: BattleMovementFillValueCommon["frightenedSourceApproaches"] = [],
  b: BattleMovementFillValueCommon["frightenedSourceApproaches"] = [],
): boolean {
  return sameMultisetBy(
    a,
    b,
    (left, right) =>
      left.sourceId === right.sourceId &&
      left.movesCloser === right.movesCloser,
  );
}

function movementPathsEqual(
  a: Extract<BattleFill, { readonly kind: "movement" }>["value"]["path"],
  b: Extract<BattleFill, { readonly kind: "movement" }>["value"]["path"],
): boolean {
  return (
    a.length === b.length &&
    a.every((segment, index) => {
      const other = b[index];
      return (
        other !== undefined &&
        segment.distanceFeet === other.distanceFeet &&
        segment.activity === other.activity &&
        segment.difficultTerrain === other.difficultTerrain &&
        segment.movesCloserThroughDirectionalArea ===
          other.movesCloserThroughDirectionalArea &&
        arrayValuesEqual(
          segment.draggedGrappledTargetIds,
          other.draggedGrappledTargetIds,
        )
      );
    })
  );
}

function acrobaticMovementFactsEqual(
  a: Extract<
    BattleFill,
    { readonly kind: "movement" }
  >["value"]["acrobaticMovement"],
  b: Extract<
    BattleFill,
    { readonly kind: "movement" }
  >["value"]["acrobaticMovement"],
): boolean {
  if (a === undefined || b === undefined) {
    return a === b;
  }
  return (
    a.kind === b.kind &&
    a.withoutFallingDuringMovement === b.withoutFallingDuringMovement &&
    arrayValuesEqual(a.paths, b.paths)
  );
}

function opportunityAttackThreatListsEqual(
  a: readonly BattleOpportunityAttackThreatReport[],
  b: readonly BattleOpportunityAttackThreatReport[],
): boolean {
  if (a.length !== b.length) return false;
  const unmatched = [...b];
  return a.every((threat) => {
    const matchingIndex = unmatched.findIndex((other) =>
      opportunityAttackThreatEqual(threat, other),
    );
    if (matchingIndex === -1) return false;
    unmatched.splice(matchingIndex, 1);
    return true;
  });
}

function arrayValuesEqual<T>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

function rolledDiceGroupsEqual(
  a: BattleRolledDiceFill["value"],
  b: BattleRolledDiceFill["value"],
): boolean {
  return (
    a.length === b.length &&
    a.every(
      (group, index) =>
        group.results.length === b[index]?.results.length &&
        group.results.every(
          (result, resultIndex) => result === b[index]?.results[resultIndex],
        ),
    )
  );
}

function spellDamageRerollDecisionsEqual(
  a: BattleRolledDiceFill["spellDamageReroll"],
  b: BattleRolledDiceFill["spellDamageReroll"],
): boolean {
  if (a === undefined || b === undefined) {
    return a === b;
  }
  if (a.kind !== b.kind || a.effectKind !== b.effectKind) {
    return false;
  }
  return sameMultisetBy(
    a.dice,
    b.dice,
    (left, right) =>
      left.original === right.original &&
      left.replacement === right.replacement,
  );
}

function spellDamageRollAbilityModifiersEqual(
  a: BattleRolledDiceFill["spellDamageRollAbilityModifiers"],
  b: BattleRolledDiceFill["spellDamageRollAbilityModifiers"],
): boolean {
  if (a === undefined || b === undefined) {
    return a === b;
  }
  return sameMultisetBy(
    a,
    b,
    (left, right) =>
      left.procedureRef === right.procedureRef &&
      left.groupIndex === right.groupIndex &&
      // A rider casting's choice isn't the attacking spell's own.
      left.riderSourceProcedureRef === right.riderSourceProcedureRef,
  );
}

function cunningStrikeOptionChoicesEqual(
  left: BattleCunningStrikeOptionChoice,
  right: BattleCunningStrikeOptionChoice,
): boolean {
  return Match.value(left).pipe(
    Match.discriminatorsExhaustive("kind")({
      decline: () => right.kind === "decline",
      use: ({ option }) =>
        right.kind === "use" &&
        option.procedureRef === right.option.procedureRef &&
        option.optionId === right.option.optionId,
    }),
  );
}
