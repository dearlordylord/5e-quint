// KERNEL-COVERAGE: runtime-owner BATTLE.D20_TEST.FAILED_D20_TEST_ADDED_DIE
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.bardic-inspiration-failed-d20-test
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.d20-test-feature-die
// The dice added to a D20 Test once its rerolls are decided (ASSUMPTIONS.md
// A68): a Bardic Inspiration die on any D20 Test (an ability check, a saving
// throw, a rolled Death Saving Throw or an attack roll), and the roller's D20
// Test feature die on an ability check or a saving throw its feature names. A
// Death Saving Throw is a saving throw. Each source is offered while the test
// as it stands is in its offer window, in the order the roller chooses: a
// Bardic Inspiration die while the test fails, a feature die while it fails
// or, for a feature offered on any roll, whatever the roll (A78). Every added
// die counts before the test is judged. An
// ability check's added die adds to its total, which the engine compares with
// the DC; a saving throw's carries the table's ruling; a Death Saving Throw's
// adds to the d20, and the engine judges it (A69); an attack roll's adds to
// its total, and the engine judges the hit.

import type { DifficultyClass, ReadonlyNonEmptyArray } from "@dnd/shared/types";
import {
  deathSavingThrowRollFails,
  deathSavingThrowRollWithAddedDie,
  type DeathSavingThrowRoll,
} from "@dnd/shared-algebras/death-saves-algebra";
import { Match } from "effect";

import {
  BARDIC_INSPIRATION_DIE_EFFECT_KIND,
  D20_TEST_FEATURE_DIE_EFFECT_KIND,
  type BattleAbilityCheckAddedDieDecision,
  type BattleAttackRollAddedDieDecision,
  type BattleAttackRollResult,
  type BattleBardicInspirationDieOption,
  type BattleCheckOrSaveAddedDieHoleOptions,
  type BattleD20TestAddedDieHoleOptions,
  type BattleD20TestOutcome,
  type BattleD20TestRollKey,
  type BattleDeathSavingThrowAddedDieDecision,
  type BattleD20TestFeatureDieOption,
  type BattleRolledOutcomeAddedDieDecision,
  type BattleState,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef } from "../identity.ts";
import type { D20TestFeatureDieTest } from "../unit-feature-execution-constants.ts";
import {
  battleStateAfterBardicInspirationDie,
  bardicInspirationDieDecisionIssue,
  bardicInspirationDieForRoll,
  bardicInspirationDieOption,
  bardicInspirationDieUseForRoll,
  NO_BARDIC_INSPIRATION_DIE_USE,
  type BardicInspirationDieUse,
} from "./bardic-inspiration-failed-d20-test.ts";
import { d20TestAddedDieOffered } from "./d20-test-added-die.ts";
import {
  totalAfterAddedDie,
  d20TestAddedDieDecisionTakesDie,
  rolledOutcomeAfterAddedDie,
} from "./d20-test-added-die-roll.ts";
import {
  d20TestDecisions,
  type D20TestAddedDieSource,
} from "./d20-test-decision-sequence.ts";
import type { D20TestSpendScope } from "./d20-test-source-spend.ts";
import type { D20TestAbilityCheckValue } from "./d20-test-rolls-that-stand.ts";
import {
  battleStateAfterD20TestFeatureDie,
  d20TestFeatureDieDecisionIssue,
  d20TestFeatureDiceForRoll,
  d20TestFeatureDieOption,
  d20TestFeatureDieUseForRoll,
  d20TestFeatureDieUsesArePayable,
  D20_TEST_FEATURE_DIE_MESSAGES,
  type D20TestFeatureDieUse,
} from "./d20-test-feature-die.ts";

const D20_TEST_ADDED_DIE_HOLE_REQUIRED_MESSAGE =
  "Dice added to an ability check need the discovered hole that states its DC.";

function featureDieSource(
  procedureRef: BattleProcedureExecutionRef,
): `feature:${BattleProcedureExecutionRef}` {
  return `feature:${procedureRef}`;
}

/** The sources that may add a die to an attack roll. */
const ATTACK_ROLL_ADDED_DIE_SOURCES = [
  "bardicInspiration",
] as const satisfies readonly D20TestAddedDieSource[];

/** The dice an attack roll hole is asked again with. */
export type D20TestAddedDieOptions = {
  readonly bardicInspirationDie?: BattleBardicInspirationDieOption;
};

/** The dice an ability check or a saving throw hole is asked again with. */
export type CheckOrSaveAddedDieOptions = D20TestAddedDieOptions & {
  readonly d20TestFeatureDice?: ReadonlyNonEmptyArray<BattleD20TestFeatureDieOption>;
};

/** What the dice an admitted attack roll took cost its roller. */
export type D20TestAddedDieUses = {
  readonly bardicInspiration: BardicInspirationDieUse;
};

/** What the dice an admitted ability check or saving throw took cost its roller. */
export type CheckOrSaveAddedDieUses = D20TestAddedDieUses & {
  readonly d20TestFeatureDice: readonly D20TestFeatureDieUse[];
};

const NO_CHECK_OR_SAVE_ADDED_DIE_USES: CheckOrSaveAddedDieUses = {
  bardicInspiration: NO_BARDIC_INSPIRATION_DIE_USE,
  d20TestFeatureDice: [],
};

/** Spends what each admitted attack roll's added dice cost, in order. */
export function battleStateAfterD20TestAddedDieUses(
  state: BattleState,
  uses: readonly D20TestAddedDieUses[],
): BattleState {
  return uses.reduce(
    (current, use) =>
      battleStateAfterBardicInspirationDie(current, use.bardicInspiration),
    state,
  );
}

/** Spends what each admitted ability check's or saving throw's added dice cost, in order. */
export function battleStateAfterCheckOrSaveAddedDieUses(
  state: BattleState,
  uses: readonly CheckOrSaveAddedDieUses[],
): BattleState {
  return uses.reduce(
    (current, use) =>
      use.d20TestFeatureDice.reduce(
        battleStateAfterD20TestFeatureDie,
        battleStateAfterD20TestAddedDieUses(current, [use]),
      ),
    state,
  );
}

/** Where one roll's added dice stand. */
export type D20TestAddedDice<Roll, Options, Uses> =
  | { readonly tag: "decisionsRequired"; readonly options: Options }
  | { readonly tag: "invalid"; readonly issue: string }
  | {
      readonly tag: "resolved";
      /** The roll that stands with every added die. */
      readonly roll: Roll;
      readonly uses: Uses;
    };

/** The roll being checked: where it belongs, and who rolled it for which hole. */
type D20TestAddedDieContext = {
  readonly state: BattleState;
  readonly scope: D20TestSpendScope;
  readonly roll: BattleD20TestRollKey;
};

/**
 * A rolled saving throw's added dice, on the roll its rerolls leave: whether
 * it succeeds, by the table's ruling with every added die.
 */
export function rolledOutcomeAddedDice<T extends BattleD20TestOutcome>(
  input: D20TestAddedDieContext & { readonly outcome: T },
): D20TestAddedDice<T, CheckOrSaveAddedDieOptions, CheckOrSaveAddedDieUses> {
  // A saving throw failed without a roll has nothing to add a die to.
  if (input.outcome.withoutRoll === true)
    return {
      tag: "resolved",
      roll: input.outcome,
      uses: NO_CHECK_OR_SAVE_ADDED_DIE_USES,
    };
  return checkOrSaveAddedDice({
    context: input,
    test: "savingThrow",
    roll: input.outcome,
    decisions: input.outcome.d20TestAddedDice ?? [],
    standsFailed: (outcome) => !outcome.succeeded,
    rollAfter: rolledOutcomeAfterAddedDie,
  });
}

/**
 * A rolled Death Saving Throw's added dice, on the roll its rerolls leave.
 * The engine judges it: each die adds to the d20 toward 10, and a 1 or a 20
 * on the d20 decides first (ASSUMPTIONS.md A69).
 */
export function deathSavingThrowAddedDice(
  input: D20TestAddedDieContext & {
    readonly deathSavingThrowRoll: DeathSavingThrowRoll;
    readonly decisions: readonly BattleDeathSavingThrowAddedDieDecision[];
  },
): D20TestAddedDice<
  DeathSavingThrowRoll,
  CheckOrSaveAddedDieOptions,
  CheckOrSaveAddedDieUses
> {
  return checkOrSaveAddedDice({
    context: input,
    test: "savingThrow",
    roll: input.deathSavingThrowRoll,
    decisions: input.decisions,
    standsFailed: deathSavingThrowRollFails,
    rollAfter: (roll, decision) =>
      decision.kind === "addDie"
        ? deathSavingThrowRollWithAddedDie(roll, Number(decision.dieRoll))
        : roll,
  });
}

/**
 * An ability check's added dice, on the total its rerolls leave: the total
 * with every added die, which the engine compares with the DC.
 */
export function abilityCheckAddedDice<T extends D20TestAbilityCheckValue>(
  input: D20TestAddedDieContext & {
    readonly value: T;
    /** The DC the discovered hole states; undefined without one. */
    readonly dc: DifficultyClass | undefined;
  },
): D20TestAddedDice<T, CheckOrSaveAddedDieOptions, CheckOrSaveAddedDieUses> {
  const dc = input.dc;
  if (dc === undefined) {
    /* v8 ignore start -- @preserve -- Malformed resolution input: added dice on an ability check the subject never asked for. */
    return input.value.d20TestAddedDice === undefined
      ? {
          tag: "resolved",
          roll: input.value,
          uses: NO_CHECK_OR_SAVE_ADDED_DIE_USES,
        }
      : { tag: "invalid", issue: D20_TEST_ADDED_DIE_HOLE_REQUIRED_MESSAGE };
    /* v8 ignore stop -- @preserve */
  }
  return checkOrSaveAddedDice({
    context: input,
    test: "abilityCheck",
    roll: input.value,
    decisions: input.value.d20TestAddedDice ?? [],
    standsFailed: (check) => check.total < Number(dc),
    rollAfter: totalAfterAddedDie,
  });
}

/**
 * A decision on a die an ability check or a saving throw may take: on an
 * ability check, a rolled saving throw or a Death Saving Throw.
 */
type CheckOrSaveAddedDieDecision =
  | BattleAbilityCheckAddedDieDecision
  | BattleRolledOutcomeAddedDieDecision
  | BattleDeathSavingThrowAddedDieDecision;

/**
 * The added-die fold of an ability check or a saving throw: a Bardic
 * Inspiration die and the roller's feature die for this test, each offered
 * while the test as it stands is in its offer window. Each test says what
 * fails and what a die does to its roll. A feature die that refunds a test
 * that still fails spends its use only when the test succeeds with every
 * added die.
 */
function checkOrSaveAddedDice<
  Roll,
  Decision extends CheckOrSaveAddedDieDecision,
>(input: {
  readonly context: D20TestAddedDieContext;
  readonly test: D20TestFeatureDieTest;
  readonly roll: Roll;
  readonly decisions: readonly Decision[];
  readonly standsFailed: (roll: Roll) => boolean;
  readonly rollAfter: (roll: Roll, decision: Decision) => Roll;
}): D20TestAddedDice<
  Roll,
  CheckOrSaveAddedDieOptions,
  CheckOrSaveAddedDieUses
> {
  const { context, standsFailed } = input;
  const die = bardicInspirationDieForRoll(
    context.state,
    context.scope,
    context.roll,
  );
  const featureDice = d20TestFeatureDiceForRoll({
    ...context,
    test: input.test,
  });
  const sources: readonly D20TestAddedDieSource[] = [
    "bardicInspiration",
    ...featureDice.map(({ procedureRef }) => featureDieSource(procedureRef)),
  ];
  const decisions = d20TestDecisions<Roll, Decision, D20TestAddedDieSource>({
    roll: input.roll,
    decisions: input.decisions,
    rules: {
      sources,
      step: (roll, decision) =>
        Match.value<CheckOrSaveAddedDieDecision>(decision).pipe(
          Match.discriminatorsExhaustive("effectKind")({
            [BARDIC_INSPIRATION_DIE_EFFECT_KIND]: (bardicInspiration) => ({
              source: "bardicInspiration" as const,
              issue: bardicInspirationDieDecisionIssue({
                die,
                standsFailed: standsFailed(roll),
                decision: bardicInspiration,
              }),
            }),
            [D20_TEST_FEATURE_DIE_EFFECT_KIND]: (featureDieDecision) => ({
              source: featureDieSource(featureDieDecision.procedureRef),
              issue: d20TestFeatureDieDecisionIssue({
                featureDie: featureDice.find(
                  ({ procedureRef }) =>
                    procedureRef === featureDieDecision.procedureRef,
                ),
                standsFailed: standsFailed(roll),
                decision: featureDieDecision,
              }),
            }),
          }),
        ),
      takes: d20TestAddedDieDecisionTakesDie,
      rollAfter: input.rollAfter,
      offered: {
        bardicInspiration: (roll) =>
          d20TestAddedDieOffered({
            source: die,
            standsFailed: standsFailed(roll),
          }),
        ...Object.fromEntries(
          featureDice.map((featureDie) => [
            featureDieSource(featureDie.procedureRef),
            (roll: Roll) =>
              d20TestAddedDieOffered({
                source: featureDie,
                standsFailed: standsFailed(roll),
              }),
          ]),
        ),
      },
    },
  });
  return Match.value(decisions).pipe(
    Match.discriminatorsExhaustive("tag")({
      invalid: (invalid) => invalid,
      decisionsRequired: ({ options }) => {
        const bardicInspirationDie =
          options.bardicInspiration && die.availability === "available"
            ? bardicInspirationDieOption(die, context.roll)
            : undefined;
        const [firstFeature, ...restFeatures] = featureDice.flatMap(
          (featureDie) =>
            options[featureDieSource(featureDie.procedureRef)] &&
            featureDie.availability === "available"
              ? [d20TestFeatureDieOption(featureDie, context.roll)]
              : [],
        );
        return {
          tag: "decisionsRequired" as const,
          options: {
            ...(bardicInspirationDie === undefined
              ? {}
              : { bardicInspirationDie }),
            ...(firstFeature === undefined
              ? {}
              : {
                  d20TestFeatureDice: [firstFeature, ...restFeatures] as const,
                }),
          },
        };
      },
      resolved: (resolved) => {
        const succeeded = !standsFailed(resolved.roll);
        const featureDieUses = featureDice.flatMap((featureDie) =>
          resolved.taken[featureDieSource(featureDie.procedureRef)]
            ? [
                d20TestFeatureDieUseForRoll({
                  ...context,
                  featureDie,
                  added: true,
                  succeeded,
                }),
              ]
            : [],
        );
        if (
          !d20TestFeatureDieUsesArePayable({
            state: context.state,
            rollerId: context.roll.rollerId,
            uses: featureDieUses,
          })
        )
          return {
            tag: "invalid" as const,
            issue: D20_TEST_FEATURE_DIE_MESSAGES.unavailable,
          };

        return {
          tag: "resolved" as const,
          roll: resolved.roll,
          uses: {
            bardicInspiration: bardicInspirationDieUseForRoll({
              ...context,
              added: resolved.taken.bardicInspiration,
            }),
            d20TestFeatureDice: featureDieUses,
          },
        };
      },
    }),
  );
}

/**
 * An attack roll's added dice, on the roll its rerolls leave. The engine
 * judges the hit: each die adds to the total, and the d20 stays, so a die
 * can't turn a 1 into a hit or make a Critical Hit. Only a Bardic
 * Inspiration die is added to one.
 */
export function attackRollAddedDice(
  input: D20TestAddedDieContext & {
    readonly attackRoll: BattleAttackRollResult;
    /** Whether a roll misses the target, with its Armor Class as it stands. */
    readonly misses: (attackRoll: BattleAttackRollResult) => boolean;
  },
): D20TestAddedDice<
  BattleAttackRollResult,
  D20TestAddedDieOptions,
  D20TestAddedDieUses
> {
  const { misses } = input;
  const die = bardicInspirationDieForRoll(input.state, input.scope, input.roll);
  const decisions = d20TestDecisions<
    BattleAttackRollResult,
    BattleAttackRollAddedDieDecision,
    (typeof ATTACK_ROLL_ADDED_DIE_SOURCES)[number]
  >({
    roll: input.attackRoll,
    decisions: input.attackRoll.d20TestAddedDice ?? [],
    rules: {
      sources: ATTACK_ROLL_ADDED_DIE_SOURCES,
      step: (attackRoll, decision) =>
        Match.value(decision).pipe(
          Match.discriminatorsExhaustive("effectKind")({
            [BARDIC_INSPIRATION_DIE_EFFECT_KIND]: (bardicInspiration) => ({
              source: "bardicInspiration" as const,
              issue: bardicInspirationDieDecisionIssue({
                die,
                standsFailed: misses(attackRoll),
                decision: bardicInspiration,
              }),
            }),
          }),
        ),
      takes: d20TestAddedDieDecisionTakesDie,
      rollAfter: totalAfterAddedDie,
      offered: {
        bardicInspiration: (attackRoll) =>
          d20TestAddedDieOffered({
            source: die,
            standsFailed: misses(attackRoll),
          }),
      },
    },
  });
  return Match.value(decisions).pipe(
    Match.discriminatorsExhaustive("tag")({
      invalid: (invalid) => invalid,
      decisionsRequired: ({ options }) => {
        const bardicInspirationDie =
          options.bardicInspiration && die.availability === "available"
            ? bardicInspirationDieOption(die, input.roll)
            : undefined;
        return {
          tag: "decisionsRequired" as const,
          options:
            bardicInspirationDie === undefined ? {} : { bardicInspirationDie },
        };
      },
      resolved: (resolved) => ({
        tag: "resolved" as const,
        roll: resolved.roll,
        uses: {
          bardicInspiration: bardicInspirationDieUseForRoll({
            ...input,
            added: resolved.taken.bardicInspiration,
          }),
        },
      }),
    }),
  );
}

/** An attack roll hole asked again with the Bardic Inspiration die its roller has not decided on yet. */
export function d20TestHoleWithAddedDieOptions<
  T extends BattleD20TestAddedDieHoleOptions,
>(hole: T, options: D20TestAddedDieOptions): T {
  return options.bardicInspirationDie === undefined
    ? hole
    : { ...hole, bardicInspirationDice: [options.bardicInspirationDie] };
}

/** An ability check or saving throw hole asked again with the dice its roller has not decided on yet. */
export function checkOrSaveHoleWithAddedDieOptions<
  T extends BattleCheckOrSaveAddedDieHoleOptions,
>(hole: T, options: CheckOrSaveAddedDieOptions): T {
  const withBardicInspiration = d20TestHoleWithAddedDieOptions(hole, options);
  return options.d20TestFeatureDice === undefined
    ? withBardicInspiration
    : {
        ...withBardicInspiration,
        d20TestFeatureDice: options.d20TestFeatureDice,
      };
}
