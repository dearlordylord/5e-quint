// KERNEL-COVERAGE: runtime-owner BATTLE.D20_TEST.FAILED_D20_TEST_ADDED_DIE
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.FAILED_SAVING_THROW_SUCCESS
// Every decision a D20 Test takes after its roll: its rerolls
// (d20-test-outcome-rerolls.ts), then the dice added to the roll the rerolls
// leave (d20-test-added-dice.ts, ASSUMPTIONS.md A68), then on a saving throw
// that still stands failed, its creature's choice to succeed instead
// (failed-saving-throw-success.ts, ASSUMPTIONS.md A141). A roller with a reroll
// source to decide on is asked for that first; the hole asks for the added
// dice only once every reroll is decided. Each owner that checks a saving
// throw, a Death Saving Throw or an ability check before it resolves goes
// through here, and attack-roll-after-roll-decisions.ts runs every attack roll
// through afterRollDecisions, so the two stages can't be taken out of order.

import type { D20TestDieMinimumFace } from "./d20-test-die-minimum.ts";
import type { AttackRollMode } from "@dnd/shared-algebras/runtime-hole-algebra";
import type { DifficultyClass, ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { DeathSavingThrowRoll } from "@dnd/shared-algebras/death-saves-algebra";
import { d20RollModifierTermsTotal } from "./d20-roll-modifier-terms.ts";

import type {
  BattleCheckOrSaveAddedDieHoleOptions,
  BattleD20RollModifierTerm,
  BattleFill,
  BattleD20TestOutcome,
  BattleD20TestRerollHoleOptions,
  BattleD20TestRollKey,
  BattleFailedSavingThrowSuccessOption,
  BattleHole,
  BattleSavingThrowAfterRollHoleOptions,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import {
  abilityCheckAddedDice,
  checkOrSaveHoleWithAddedDieOptions,
  battleStateAfterCheckOrSaveAddedDieUses,
  deathSavingThrowAddedDice,
  rolledOutcomeAddedDice,
  type CheckOrSaveAddedDieOptions,
  type CheckOrSaveAddedDieUses,
  type D20TestAddedDice,
} from "./d20-test-added-dice.ts";
import {
  battleStateAfterD20TestRerollUses,
  battleStateAfterSavingThrowRerollUses,
  d20TestAbilityCheckRerolls,
  d20TestDeathSavingThrowRerolls,
  d20TestHoleWithRerollOptions,
  d20TestOutcomeRerolls,
  savingThrowHoleWithRerollOptions,
  type D20TestOutcomeRerollOptions,
  type D20TestOutcomeRerolls,
  type D20TestRerollUses,
  type SavingThrowRerollOptions,
  type SavingThrowRerollUses,
} from "./d20-test-outcome-rerolls.ts";
import {
  battleStateAfterFailedSavingThrowSuccess,
  failedSavingThrowSuccess,
  NO_FAILED_SAVING_THROW_SUCCESS_USE,
  savingThrowHoleWithFailedSavingThrowSuccessOption,
  type FailedSavingThrowSuccessUse,
} from "./failed-saving-throw-success.ts";
import type { D20TestSpendScope } from "./d20-test-source-spend.ts";
import type { FailedSavingThrowReactionRerollContext } from "./failed-saving-throw-reaction-reroll.ts";
import type { D20TestAbilityCheckValue } from "./d20-test-rolls-that-stand.ts";

/** What a Death Saving Throw hole is asked again with: its rerolls, or once they are decided, its added dice. */
type DeathSavingThrowAfterRollAsk =
  | { readonly stage: "rerolls"; readonly options: SavingThrowRerollOptions }
  | {
      readonly stage: "addedDice";
      readonly options: CheckOrSaveAddedDieOptions;
    };

/** What a saving throw hole is asked again with: also, once the rest is decided, the choice to succeed on a failure. */
export type SavingThrowAfterRollAsk =
  | DeathSavingThrowAfterRollAsk
  | {
      readonly stage: "failedSavingThrowSuccess";
      readonly option: BattleFailedSavingThrowSuccessOption;
    };

/** What an ability check hole is asked again with: its rerolls, or once they are decided, its added dice. */
export type AbilityCheckAfterRollAsk =
  | {
      readonly stage: "rerolls";
      readonly options: D20TestOutcomeRerollOptions;
    }
  | {
      readonly stage: "addedDice";
      readonly options: CheckOrSaveAddedDieOptions;
    };

/** What an admitted saving throw's after-roll decisions cost its roller. */
export type SavingThrowAfterRollUses = {
  readonly rerolls: SavingThrowRerollUses;
  readonly addedDice: CheckOrSaveAddedDieUses;
  /** Absent on a Death Saving Throw, which has no choice to succeed. */
  readonly failedSavingThrowSuccess?: FailedSavingThrowSuccessUse;
};

/** What an admitted ability check's after-roll decisions cost its roller. */
export type AbilityCheckAfterRollUses = {
  readonly rerolls: D20TestRerollUses;
  readonly addedDice: CheckOrSaveAddedDieUses;
};

/** Why added dice on a roll whose rerolls are still undecided are refused. */
export const D20_TEST_ADDED_DIE_BEFORE_REROLLS_MESSAGE =
  "Dice are added to a D20 Test only once its rerolls are decided.";
/** Why a choice to succeed on a save with undecided rerolls or added dice is refused. */
export const FAILED_SAVING_THROW_SUCCESS_BEFORE_ROLL_DECISIONS_MESSAGE =
  "A creature chooses to succeed on a failed saving throw only once its rerolls and added dice are decided.";

/** Where one roll's after-roll decisions stand. */
export type D20TestAfterRoll<Roll, Ask, Uses> =
  | { readonly tag: "decisionsRequired"; readonly ask: Ask }
  | { readonly tag: "invalid"; readonly issue: string }
  | {
      readonly tag: "resolved";
      /** The roll that stands after every reroll and added die. */
      readonly roll: Roll;
      readonly uses: Uses;
    };

/** The roll being checked: where it belongs, and who rolled it for which hole. */
type D20TestAfterRollContext = {
  readonly state: BattleState;
  readonly scope: D20TestSpendScope;
  readonly roll: BattleD20TestRollKey;
};

/**
 * One roll's after-roll decisions: its rerolls, then once they are decided,
 * the dice added to the roll they leave.
 */
export function afterRollDecisions<
  Roll,
  RerollOptions extends D20TestOutcomeRerollOptions,
  RerollUses extends D20TestRerollUses,
  AddedDieOptions,
  AddedDieUses,
>(
  rerolls: D20TestOutcomeRerolls<Roll, RerollOptions, RerollUses>,
  /** Whether the fill already carries added-die decisions for this roll. */
  addedDieDecisionsMade: boolean,
  addedDice: (
    roll: Roll,
  ) => D20TestAddedDice<Roll, AddedDieOptions, AddedDieUses>,
): D20TestAfterRoll<
  Roll,
  | { readonly stage: "rerolls"; readonly options: RerollOptions }
  | { readonly stage: "addedDice"; readonly options: AddedDieOptions },
  { readonly rerolls: RerollUses; readonly addedDice: AddedDieUses }
> {
  if (rerolls.tag === "invalid") return rerolls;
  if (rerolls.tag === "decisionsRequired")
    // An added die answers an offer made on the roll the rerolls leave, so
    // it cannot be decided before that roll stands.
    return addedDieDecisionsMade
      ? { tag: "invalid", issue: D20_TEST_ADDED_DIE_BEFORE_REROLLS_MESSAGE }
      : {
          tag: "decisionsRequired",
          ask: { stage: "rerolls", options: rerolls.options },
        };
  const added = addedDice(rerolls.roll);
  if (added.tag === "invalid") return added;
  if (added.tag === "decisionsRequired")
    return {
      tag: "decisionsRequired",
      ask: { stage: "addedDice", options: added.options },
    };
  return {
    tag: "resolved",
    roll: added.roll,
    uses: { rerolls: rerolls.uses, addedDice: added.uses },
  };
}

/**
 * A saving throw's outcome after its after-roll decisions: whether it
 * succeeds, by the table's ruling on the roll that stands.
 */
export function savingThrowAfterRollDecisions<T extends BattleD20TestOutcome>(
  input: D20TestAfterRollContext & {
    readonly outcome: T;
    /** What the save's hole says for a reactor's Reaction reroll, if it offers one. */
    readonly failedSavingThrowReactionReroll?: FailedSavingThrowReactionRerollContext;
  },
): D20TestAfterRoll<T, SavingThrowAfterRollAsk, SavingThrowAfterRollUses> {
  const rolled = afterRollDecisions(
    d20TestOutcomeRerolls(input),
    input.outcome.d20TestAddedDice !== undefined,
    (outcome) => rolledOutcomeAddedDice({ ...input, outcome }),
  );
  if (rolled.tag === "invalid") return rolled;
  if (rolled.tag === "decisionsRequired")
    return input.outcome.failedSavingThrowSuccess === undefined
      ? rolled
      : {
          tag: "invalid",
          issue: FAILED_SAVING_THROW_SUCCESS_BEFORE_ROLL_DECISIONS_MESSAGE,
        };
  const success = failedSavingThrowSuccess({ ...input, outcome: rolled.roll });
  if (success.tag === "invalid") return success;
  if (success.tag === "decisionsRequired")
    return {
      tag: "decisionsRequired",
      ask: { stage: "failedSavingThrowSuccess", option: success.option },
    };
  return {
    tag: "resolved",
    roll: success.roll,
    uses: { ...rolled.uses, failedSavingThrowSuccess: success.use },
  };
}

/**
 * A rolled Death Saving Throw after its after-roll decisions: the roll that
 * stands, which the engine judges. The roll modifier terms that reach it
 * (Bless's d4) add the dice the fill gives for them from the start.
 */
export function deathSavingThrowAfterRollDecisions(
  input: D20TestAfterRollContext & {
    readonly fill: Extract<BattleFill, { readonly kind: "deathSavingThrow" }>;
    /** The roll modifier terms the Death Saving Throw hole lists. */
    readonly rollModifiers: readonly BattleD20RollModifierTerm[];
  },
): D20TestAfterRoll<
  DeathSavingThrowRoll,
  DeathSavingThrowAfterRollAsk,
  SavingThrowAfterRollUses
> {
  const rollModifiers = d20RollModifierTermsTotal(
    input.rollModifiers,
    input.fill.d20RollModifierDice ?? [],
  );
  if (rollModifiers.tag === "invalid") return rollModifiers;
  return afterRollDecisions(
    d20TestDeathSavingThrowRerolls({
      ...input,
      rollModifierBonus: rollModifiers.total,
    }),
    input.fill.d20TestAddedDice !== undefined,
    (deathSavingThrowRoll) =>
      deathSavingThrowAddedDice({
        ...input,
        deathSavingThrowRoll,
        decisions: input.fill.d20TestAddedDice ?? [],
      }),
  );
}

/** An ability check's value after its after-roll decisions: the total that stands. */
export function abilityCheckAfterRollDecisions(
  input: D20TestAfterRollContext & {
    readonly value: D20TestAbilityCheckValue;
    readonly requiredRollMode: AttackRollMode | undefined;
    readonly dieMinimum: D20TestDieMinimumFace | undefined;
    /** The DC the discovered hole states; undefined without one. */
    readonly dc: DifficultyClass | undefined;
  },
): D20TestAfterRoll<
  D20TestAbilityCheckValue,
  AbilityCheckAfterRollAsk,
  AbilityCheckAfterRollUses
> {
  return afterRollDecisions(
    d20TestAbilityCheckRerolls(input),
    input.value.d20TestAddedDice !== undefined,
    (value) => abilityCheckAddedDice({ ...input, value }),
  );
}

/** Spends what each admitted saving throw's after-roll decisions cost, in order. */
export function battleStateAfterSavingThrowAfterRollUses(
  state: BattleState,
  uses: readonly SavingThrowAfterRollUses[],
): BattleState {
  return uses.reduce(
    (current, use) =>
      battleStateAfterFailedSavingThrowSuccess(
        battleStateAfterCheckOrSaveAddedDieUses(
          battleStateAfterSavingThrowRerollUses(current, [use.rerolls]),
          [use.addedDice],
        ),
        use.failedSavingThrowSuccess ?? NO_FAILED_SAVING_THROW_SUCCESS_USE,
      ),
    state,
  );
}

/** Spends what each admitted ability check's after-roll decisions cost, in order. */
export function battleStateAfterAbilityCheckAfterRollUses(
  state: BattleState,
  uses: readonly AbilityCheckAfterRollUses[],
): BattleState {
  return uses.reduce(
    (current, use) =>
      battleStateAfterCheckOrSaveAddedDieUses(
        battleStateAfterD20TestRerollUses(current, [use.rerolls]),
        [use.addedDice],
      ),
    state,
  );
}

/** The saving throw hole asked again with what its roller has to decide next. */
export function savingThrowHoleAskedAfterRoll<
  T extends BattleSavingThrowAfterRollHoleOptions,
>(hole: T, ask: SavingThrowAfterRollAsk): T {
  if (ask.stage === "failedSavingThrowSuccess")
    return savingThrowHoleWithFailedSavingThrowSuccessOption(hole, ask.option);
  return ask.stage === "rerolls"
    ? savingThrowHoleWithRerollOptions(hole, ask.options)
    : checkOrSaveHoleWithAddedDieOptions(hole, ask.options);
}

/**
 * The question of several creatures' saving throws asked again: what the first
 * undecided roller has to decide next, and everyone who still has a decision.
 */
export function savingThrowOutcomeHoleAskedAfterRoll<
  T extends Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
>(
  hole: T,
  ask: SavingThrowAfterRollAsk,
  undecidedRollerIds: ReadonlyNonEmptyArray<CombatantId>,
): T {
  return { ...savingThrowHoleAskedAfterRoll(hole, ask), undecidedRollerIds };
}

/** The ability check hole asked again with what its roller has to decide next. */
export function abilityCheckHoleAskedAfterRoll<
  T extends BattleD20TestRerollHoleOptions &
    BattleCheckOrSaveAddedDieHoleOptions,
>(hole: T, ask: AbilityCheckAfterRollAsk): T {
  return ask.stage === "rerolls"
    ? d20TestHoleWithRerollOptions(hole, ask.options)
    : checkOrSaveHoleWithAddedDieOptions(hole, ask.options);
}
