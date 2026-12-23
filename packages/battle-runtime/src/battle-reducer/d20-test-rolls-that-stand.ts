// KERNEL-COVERAGE: runtime-owner BATTLE.D20_TEST.FAILED_D20_TEST_ADDED_DIE
// The rolls that stand: each D20 Test roll after the reroll decisions its
// fill reports (ASSUMPTIONS.md A55), then the dice added to it (A68). Every
// owner that reads a D20 Test reads it through one of these, after
// d20-test-after-roll-decisions.ts checked the decisions. A leaf, so that any
// owner can read a roll without importing the decision checks.

import type {
  BattleAbilityCheckAddedDieDecision,
  BattleAttackRollAddedDieDecision,
  BattleAttackRollD20TestRerollDecision,
  BattleAttackRollResult,
  BattleD20TestRoll,
  BattleD20TestOutcome,
  BattleFill,
  BattleGrappleOutcomeValue,
  BattleRolledOutcomeAddedDieDecision,
  BattleRolledOutcomeD20TestRerollDecision,
  BattleSavingThrowOutcome,
  BattleShoveFailedEffect,
  BattleShoveOutcomeValue,
  BattleTargetingSaveInterdictionFailedOutcome,
  BattleTargetingSaveInterdictionOutcome,
} from "../battle-state-execution.ts";
import {
  totalAfterAddedDie,
  rolledOutcomeAfterAddedDie,
} from "./d20-test-added-die-roll.ts";
import { d20TestRollAfterDecisions } from "./d20-test-decision-sequence.ts";
import {
  d20TestOutcomeAfterReroll,
  d20TestRollAfterReroll,
} from "./d20-test-roll-reroll.ts";

/** A rolled saving throw's success and its roll. */
export type D20TestRolledOutcome = {
  readonly succeeded: boolean;
  readonly d20TestRoll: BattleD20TestRoll;
};

/** An ability check's value: its total and, when reported, its d20. */
export type D20TestAbilityCheckValue = Extract<
  BattleFill,
  { readonly kind: "abilityCheck" }
>["value"];

/** A saving throw's outcome after its creature chose whether to succeed on a failure. */
export function outcomeAfterFailedSavingThrowSuccess<
  T extends BattleD20TestOutcome,
>(outcome: T): T {
  return outcome.failedSavingThrowSuccess?.kind === "succeed"
    ? { ...outcome, succeeded: true }
    : outcome;
}

/**
 * A saving throw's outcome after its reroll decisions, its added dice and its
 * creature's choice to succeed on a failure.
 */
export function d20TestOutcomeThatStands<T extends BattleD20TestOutcome>(
  outcome: T,
): T {
  return outcomeAfterFailedSavingThrowSuccess(rolledOutcomeThatStands(outcome));
}

function rolledOutcomeThatStands<T extends BattleD20TestOutcome>(
  outcome: T,
): T {
  if (outcome.withoutRoll === true) return outcome;
  const rerolled = d20TestRollAfterDecisions<
    D20TestRolledOutcome,
    BattleRolledOutcomeD20TestRerollDecision
  >(
    { succeeded: outcome.succeeded, d20TestRoll: outcome.d20TestRoll },
    outcome.d20TestRerolls ?? [],
    d20TestOutcomeAfterReroll,
  );
  const stands = d20TestRollAfterDecisions<
    D20TestRolledOutcome,
    BattleRolledOutcomeAddedDieDecision
  >(rerolled, outcome.d20TestAddedDice ?? [], rolledOutcomeAfterAddedDie);
  return {
    ...outcome,
    succeeded: stands.succeeded,
    d20TestRoll: stands.d20TestRoll,
  };
}

/** Every target's saving throw outcome after its reroll decisions and added dice. */
export function savingThrowOutcomesThatStand<
  T extends { readonly outcomes: readonly BattleSavingThrowOutcome[] },
>(value: T): T {
  return {
    ...value,
    outcomes: value.outcomes.map(d20TestOutcomeThatStands),
  };
}

/** A saving throw fill whose every outcome is the one that stands. */
export function savingThrowOutcomeFillThatStands<
  T extends Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>,
>(fill: T): T {
  return { ...fill, value: savingThrowOutcomesThatStand(fill.value) };
}

/** A Concentration saving throw fill whose outcome is the one that stands. */
export function concentrationSavingThrowFillThatStands<
  T extends Extract<BattleFill, { readonly kind: "concentrationSavingThrow" }>,
>(fill: T): T {
  return { ...fill, value: d20TestOutcomeThatStands(fill.value) };
}

/**
 * Whether a grapple outcome is the target's saving throw, which says what it
 * rolled or that it didn't, rather than a check to escape.
 */
export function isGrappleSavingThrowOutcome(
  value: BattleGrappleOutcomeValue,
): value is BattleD20TestOutcome {
  return value.d20TestRoll !== undefined || value.withoutRoll === true;
}

/**
 * What follows from a saving throw that carries what its failure does: it
 * succeeds, or it fails with that consequence, or it stands failed and the
 * table hasn't said what follows.
 */
export type SavingThrowConsequence<Failure> =
  | { readonly tag: "succeeded" }
  | { readonly tag: "failed"; readonly failure: Failure }
  | { readonly tag: "failureMissing" };

function savingThrowConsequenceThatStands<Failure>(
  outcome: BattleD20TestOutcome,
  failure: Failure | undefined,
): SavingThrowConsequence<Failure> {
  if (d20TestOutcomeThatStands(outcome).succeeded) return { tag: "succeeded" };
  return failure === undefined
    ? { tag: "failureMissing" }
    : { tag: "failed", failure };
}

/** What a Shove's saving throw comes to, on the roll that stands. */
export function shoveConsequenceThatStands(
  value: BattleShoveOutcomeValue,
): SavingThrowConsequence<BattleShoveFailedEffect> {
  return savingThrowConsequenceThatStands(value, value.failedEffect);
}

/** What the save a ward asks for comes to, on the roll that stands. */
export function targetingSaveInterdictionConsequenceThatStands(
  value: BattleTargetingSaveInterdictionOutcome,
): SavingThrowConsequence<BattleTargetingSaveInterdictionFailedOutcome> {
  return savingThrowConsequenceThatStands(value, value.failedOutcome);
}

/** The target a ward's failed save moves the attack or spell to, if it does. */
export function targetingSaveInterdictionNewTarget(
  value: BattleTargetingSaveInterdictionOutcome,
):
  | Extract<
      BattleTargetingSaveInterdictionFailedOutcome,
      { readonly kind: "newTarget" }
    >
  | undefined {
  const consequence = targetingSaveInterdictionConsequenceThatStands(value);
  return consequence.tag === "failed" &&
    consequence.failure.kind === "newTarget"
    ? consequence.failure
    : undefined;
}

/**
 * An ability check's value after its reroll decisions and added dice: the
 * total that stands.
 */
export function abilityCheckValueThatStands<T extends D20TestAbilityCheckValue>(
  value: T,
): T {
  return d20TestRollAfterDecisions<T, BattleAbilityCheckAddedDieDecision>(
    d20TestRollAfterDecisions(
      value,
      value.d20TestRerolls ?? [],
      d20TestRollAfterReroll,
    ),
    value.d20TestAddedDice ?? [],
    totalAfterAddedDie,
  );
}

/**
 * An attack roll after its reroll decisions and added dice: the roll that
 * hits or misses.
 */
export function attackRollThatStands(
  attackRoll: BattleAttackRollResult,
): BattleAttackRollResult {
  return d20TestRollAfterDecisions<
    BattleAttackRollResult,
    BattleAttackRollAddedDieDecision
  >(
    d20TestRollAfterDecisions<
      BattleAttackRollResult,
      BattleAttackRollD20TestRerollDecision
    >(attackRoll, attackRoll.d20TestRerolls ?? [], d20TestRollAfterReroll),
    attackRoll.d20TestAddedDice ?? [],
    totalAfterAddedDie,
  );
}
