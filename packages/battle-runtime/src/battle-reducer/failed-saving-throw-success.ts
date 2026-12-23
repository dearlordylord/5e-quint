// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.FAILED_SAVING_THROW_SUCCESS
// A trait that lets a creature succeed on a saving throw it failed.
// SRD 5.2.1 monsters, Legendary Resistance: "If the [monster] fails a saving
// throw, it can choose to succeed instead." The trait's uses are a pool on the
// Stat Block's execution state, full when the battle starts. The choice comes
// after the save's rerolls and added dice, on the outcome they leave, and a
// save failed without a roll has it too (ASSUMPTIONS.md A141).

import { Match } from "effect";

import {
  FAILED_SAVING_THROW_SUCCESS_EFFECT_KIND,
  type BattleCreatureState,
  type BattleD20TestOutcome,
  type BattleD20TestRollKey,
  type BattleFailedSavingThrowSuccessHoleOptions,
  type BattleFailedSavingThrowSuccessOption,
  type BattleState,
} from "../battle-state-execution.ts";
import {
  spendStatBlockFailedSavingThrowSuccess,
  statBlockFailedSavingThrowSuccessAvailable,
} from "../stat-block-execution-state.ts";
import { outcomeAfterFailedSavingThrowSuccess } from "./d20-test-rolls-that-stand.ts";
import {
  battleStateWithD20TestSourceTaken,
  d20TestSourceTakenOnRoll,
  d20TestSpendAvailability,
  d20TestSpendGate,
  type D20TestSpendRecord,
  type D20TestSpendScope,
} from "./d20-test-source-spend.ts";

const FAILED_SAVING_THROW_SUCCESS_SPEND_RECORD =
  "acceptedFailedSavingThrowSuccesses" satisfies D20TestSpendRecord;

export const FAILED_SAVING_THROW_SUCCESS_UNAVAILABLE_MESSAGE =
  "Choosing to succeed on a failed saving throw needs a creature with a use of such a trait left.";
export const FAILED_SAVING_THROW_SUCCESS_NOT_FAILED_MESSAGE =
  "Choosing to succeed on a failed saving throw decides only on a saving throw that stands failed.";

/** The saving throw being decided on: where it belongs, and who made it. */
type FailedSavingThrowSuccessContext = {
  readonly state: BattleState;
  readonly scope: D20TestSpendScope;
  readonly roll: BattleD20TestRollKey;
};

/** The use an admitted saving throw spends, if its creature chose to succeed. */
export type FailedSavingThrowSuccessUse =
  | { readonly spends: false }
  | {
      readonly spends: true;
      readonly scope: D20TestSpendScope;
      readonly roll: BattleD20TestRollKey;
    };

/** A saving throw that spends no use. */
export const NO_FAILED_SAVING_THROW_SUCCESS_USE: FailedSavingThrowSuccessUse = {
  spends: false,
};

/** Where the choice to succeed stands on one saving throw. */
type FailedSavingThrowSuccess<Outcome> =
  | {
      readonly tag: "decisionsRequired";
      readonly option: BattleFailedSavingThrowSuccessOption;
    }
  | { readonly tag: "invalid"; readonly issue: string }
  | {
      readonly tag: "resolved";
      readonly roll: Outcome;
      readonly use: FailedSavingThrowSuccessUse;
    };

function creatureHasUseLeft(creature: BattleCreatureState | undefined) {
  return (
    creature?.origin.kind === "statBlock" &&
    statBlockFailedSavingThrowSuccessAvailable(creature.origin.execution)
  );
}

/**
 * The creature's choice to succeed on a saving throw as its rerolls and added
 * dice leave it.
 */
export function failedSavingThrowSuccess<Outcome extends BattleD20TestOutcome>(
  input: FailedSavingThrowSuccessContext & { readonly outcome: Outcome },
): FailedSavingThrowSuccess<Outcome> {
  const { state, scope, roll, outcome } = input;
  const decision = outcome.failedSavingThrowSuccess;
  if (outcome.succeeded)
    return decision === undefined
      ? {
          tag: "resolved",
          roll: outcome,
          use: NO_FAILED_SAVING_THROW_SUCCESS_USE,
        }
      : {
          tag: "invalid",
          issue: FAILED_SAVING_THROW_SUCCESS_NOT_FAILED_MESSAGE,
        };
  const availability = d20TestSpendAvailability({
    state,
    scope,
    record: FAILED_SAVING_THROW_SUCCESS_SPEND_RECORD,
    roll,
    rollerCanPay: creatureHasUseLeft(state.combatants.get(roll.rollerId)),
  });
  if (decision === undefined)
    return availability === "available"
      ? {
          tag: "decisionsRequired",
          option: {
            effectKind: FAILED_SAVING_THROW_SUCCESS_EFFECT_KIND,
            label: "Succeed on the failed saving throw",
            rollerId: roll.rollerId,
          },
        }
      : {
          tag: "resolved",
          roll: outcome,
          use: NO_FAILED_SAVING_THROW_SUCCESS_USE,
        };
  const gate = d20TestSpendGate({
    availability,
    decision,
    unavailableMessage: FAILED_SAVING_THROW_SUCCESS_UNAVAILABLE_MESSAGE,
  });
  if (gate.tag === "finished" && gate.issue !== null)
    return { tag: "invalid", issue: gate.issue };
  return {
    tag: "resolved",
    roll: outcomeAfterFailedSavingThrowSuccess(outcome),
    use: Match.value(decision).pipe(
      Match.discriminatorsExhaustive("kind")({
        decline: () => NO_FAILED_SAVING_THROW_SUCCESS_USE,
        succeed: (): FailedSavingThrowSuccessUse => ({
          spends: true,
          scope,
          roll,
        }),
      }),
    ),
  };
}

/**
 * Spends the use of an admitted saving throw, and records the save for the
 * rest of the subject. A replay of the subject finds it already paid and
 * changes nothing.
 */
export function battleStateAfterFailedSavingThrowSuccess(
  state: BattleState,
  use: FailedSavingThrowSuccessUse,
): BattleState {
  if (
    !use.spends ||
    d20TestSourceTakenOnRoll({
      state,
      scope: use.scope,
      record: FAILED_SAVING_THROW_SUCCESS_SPEND_RECORD,
      roll: use.roll,
    })
  )
    return state;
  const creature = state.combatants.get(use.roll.rollerId);
  /* v8 ignore next -- @preserve -- An admitted choice to succeed belongs to a Stat Block creature. */
  if (creature?.origin.kind !== "statBlock") return state;
  return battleStateWithD20TestSourceTaken({
    state: {
      ...state,
      combatants: new Map(state.combatants).set(use.roll.rollerId, {
        ...creature,
        origin: {
          ...creature.origin,
          execution: spendStatBlockFailedSavingThrowSuccess(
            creature.origin.execution,
          ),
        },
      }),
    },
    scope: use.scope,
    record: FAILED_SAVING_THROW_SUCCESS_SPEND_RECORD,
    taken: use.roll,
  });
}

/** The saving throw hole, asked again with the choice to succeed. */
export function savingThrowHoleWithFailedSavingThrowSuccessOption<
  T extends BattleFailedSavingThrowSuccessHoleOptions,
>(hole: T, option: BattleFailedSavingThrowSuccessOption): T {
  return { ...hole, failedSavingThrowSuccesses: [option] };
}
