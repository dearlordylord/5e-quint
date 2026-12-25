import type {
  BattleD20TestOutcome,
  BattleFill,
  BattleSavingThrowOutcome,
} from "../battle-state-execution.ts";
import { canonicalStructuralKey } from "@dnd/shared/structural-value";
import { Match } from "effect";
import {
  d20TestOutcomeThatStands,
  isD20TestOutcome,
} from "./d20-test-rolls-that-stand.ts";

/**
 * Whether two answers say the same: they differ at most in the order of the
 * lists that {@link fillWithListsInOneOrder} names.
 */
export function battleContinuationFillEquals(
  a: BattleFill,
  b: BattleFill,
): boolean {
  return (
    a.holeId === b.holeId &&
    canonicalStructuralKey(fillWithListsInOneOrder(a)) ===
      canonicalStructuralKey(fillWithListsInOneOrder(b))
  );
}

/**
 * The answer with each list whose order says nothing in one order. The result
 * is compared by structure only.
 */
function fillWithListsInOneOrder(fill: BattleFill): object {
  return {
    ...Match.value(fill).pipe(
      Match.discriminators("kind")({
        // Each fact names its source of fear.
        frightenedSourceSight: (sight) => ({
          ...sight,
          value: {
            ...sight.value,
            sourceFacts: inOneOrder(sight.value.sourceFacts),
          },
        }),
        // Each reroll and each modifier names its die or group.
        rolledDice: (roll) => ({
          ...roll,
          ...(roll.spellDamageReroll === undefined
            ? {}
            : {
                spellDamageReroll: {
                  ...roll.spellDamageReroll,
                  dice: inOneOrder(roll.spellDamageReroll.dice),
                },
              }),
          ...(roll.spellDamageRollAbilityModifiers === undefined
            ? {}
            : {
                spellDamageRollAbilityModifiers: inOneOrder(
                  roll.spellDamageRollAbilityModifiers,
                ),
              }),
        }),
        // Each threat names its reactor, each approach its source of fear.
        movement: (movement) => ({
          ...movement,
          value: {
            ...movement.value,
            provokedOpportunityAttacks: inOneOrder(
              movement.value.provokedOpportunityAttacks,
            ),
            frightenedSourceApproaches: inOneOrder(
              movement.value.frightenedSourceApproaches ?? [],
            ),
          },
        }),
        // Each membership names its creature, each area its effect.
        persistentAreaSourceTurnTranslation: (translation) => ({
          ...translation,
          value: {
            ...translation.value,
            sameSpellAreaMembership: inOneOrder(
              (translation.value.sameSpellAreaMembership ?? []).map(
                (membership) => ({
                  ...membership,
                  areas: inOneOrder(membership.areas),
                }),
              ),
            ),
          },
        }),
        // Each roll names its resource.
        statBlockRechargeRoll: (recharge) => ({
          ...recharge,
          value: inOneOrder(recharge.value),
        }),
      }),
      Match.orElse((other) => other),
    ),
    // Each of the table's facts names what it is about.
    ...("spatialFacts" in fill && fill.spatialFacts !== undefined
      ? { spatialFacts: inOneOrder(fill.spatialFacts) }
      : {}),
    ...("relationshipFacts" in fill && fill.relationshipFacts !== undefined
      ? { relationshipFacts: inOneOrder(fill.relationshipFacts) }
      : {}),
  };
}

function inOneOrder(list: readonly unknown[]): readonly string[] {
  return list.map(canonicalStructuralKey).sort();
}

export function battleFillPrefixAccumulated(
  prefix: readonly BattleFill[],
  fills: readonly BattleFill[],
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
          ),
          accepted.kind === "attackRoll"
            ? accepted.value.d20TestAddedDice
            : undefined,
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
          ),
          accepted.kind === "abilityCheck"
            ? accepted.value.d20TestAddedDice
            : undefined,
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
          ),
          accepted.kind === "deathSavingThrow"
            ? accepted.d20TestAddedDice
            : undefined,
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
    ),
    accepted?.d20TestAddedDice,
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
): boolean {
  return (
    accepted === undefined ||
    (resubmitted !== undefined &&
      accepted.length <= resubmitted.length &&
      accepted.every(
        (decision, index) =>
          canonicalStructuralKey(decision) ===
          canonicalStructuralKey(resubmitted[index]),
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
): Omit<Value, "d20TestRerolls"> | null {
  if (!decisionsExtendAccepted(value.d20TestRerolls, accepted)) return null;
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
): object | null {
  if (
    value === null ||
    !decisionsExtendAccepted(value.d20TestAddedDice, accepted)
  )
    return null;
  const { d20TestAddedDice: _resubmitted, ...withoutAddedDice } = value;
  return accepted === undefined
    ? withoutAddedDice
    : { ...withoutAddedDice, d20TestAddedDice: accepted };
}
