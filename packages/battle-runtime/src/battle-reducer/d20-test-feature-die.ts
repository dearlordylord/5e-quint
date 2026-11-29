// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.d20-test-feature-die
// KERNEL-COVERAGE: runtime-owner BATTLE.D20_TEST.FAILED_D20_TEST_ADDED_DIE
// A die the roller's own feature adds to an ability check or a saving throw,
// paid with a use of a resource. SRD 5.2.1 classes.md:
// - Fighter, Tactical Mind: "When you fail an ability check, you can expend a
//   use of your Second Wind to push yourself toward success. Rather than
//   regaining Hit Points, you roll 1d10 and add the number rolled to the
//   ability check, potentially turning it into a success. If the check still
//   fails, this use of Second Wind isn't expended."
// - Warlock, Dark One's Own Luck: "When you make an ability check or a saving
//   throw, you can use this feature to add 1d10 to your roll. You can do so
//   after seeing the roll but before any of the roll's effects occur. ... you
//   can use it no more than once per roll."
// Each feature says which rolls it is offered on: Tactical Mind only a check
// that fails, Dark One's Own Luck any check or save once it is seen. The
// test's added-die fold (d20-test-added-dice.ts) offers it on such a roll as
// it stands while the roller has a feature for that test with a use left. The
// use is spent when the die is added, but a feature that refunds a test that
// still fails spends it only when the test succeeds once every added die is in
// (ASSUMPTIONS.md A68). A Death Saving Throw is a saving throw.
// Support limit, not a reading of the SRD: a roll takes one feature die, so a
// roller with two such features (a Fighter who is also a Fiend Warlock) adds
// one of them to a roll, the first offered on the roll as it stands.

import type { DamageDieSize } from "@dnd/shared/types";
import { Brand } from "effect";

import {
  resourceHasUsesRemaining,
  spendCharacterResourceUse,
} from "../character-battle-resource-execution.ts";
import type { UnitFeatureProcedureExecution } from "../character-execution-vocabulary.ts";
import { characterUnitProcedureBindings } from "../character-execution-queries.ts";
import {
  D20_TEST_FEATURE_DIE_EFFECT_KIND,
  type BattleCreatureState,
  type BattleD20TestRollKey,
  type BattleD20TestFeatureDieOption,
  type BattleState,
  type BattleTakenD20TestFeatureDie,
} from "../battle-state-execution.ts";
import type { BattleResourcePoolExecutionRef } from "../identity.ts";
import type {
  D20TestAddedDieOfferWindow,
  D20TestFeatureDieTest,
} from "../unit-feature-execution-constants.ts";
import {
  d20TestAddedDieDecisionIssue,
  inOfferWindow,
  type D20TestAddedDieMessages,
  type D20TestAddedDieSourceForRoll,
} from "./d20-test-added-die.ts";
import {
  battleStateWithD20TestSourceTaken,
  d20TestSourceTakenOnRoll,
  d20TestSourceTakeOnRoll,
  d20TestSpendUnavailability,
  type D20TestSpendRecord,
  type D20TestSpendScope,
} from "./d20-test-source-spend.ts";

const D20_TEST_FEATURE_DIE_SPEND_RECORD =
  "acceptedD20TestFeatureDice" as const satisfies D20TestSpendRecord;

export const D20_TEST_FEATURE_DIE_MESSAGES = {
  unavailable:
    "D20 Test feature die needs a roller with a feature for this test and a use of its resource left.",
  notFailed:
    "D20 Test feature die decides only on a roll in its feature's offer window.",
  dieRoll: "D20 Test feature die roll must be a face of the feature's die.",
} as const satisfies D20TestAddedDieMessages;

type D20TestFeatureDieExecution = Extract<
  UnitFeatureProcedureExecution,
  { readonly kind: "d20TestFeatureDie" }
>;

/** The roller's D20 Test feature dice for this test, in binding order. */
function rollerD20TestFeatureDice(
  actor: BattleCreatureState | undefined,
  test: D20TestFeatureDieTest,
): readonly D20TestFeatureDieExecution[] {
  if (actor?.origin.kind !== "character") return [];
  return characterUnitProcedureBindings(actor.origin.execution).flatMap(
    ({ procedure }) =>
      procedure.kind === "unitFeature" &&
      procedure.execution.kind === "d20TestFeatureDie" &&
      procedure.execution.d20Test.tests.includes(test)
        ? [procedure.execution]
        : [],
  );
}

/**
 * The roller's feature for this test that pays for the die on the roll as it
 * stands, if any. The roller adds one feature die to a roll: the first in
 * binding order whose offer window covers the roll and that has a use left,
 * so a feature that isn't offered on this roll never hides one that is.
 * Failing that, the first with a use left, whose window then refuses the
 * decision.
 */
function payableD20TestFeatureDie(
  actor: BattleCreatureState | undefined,
  features: readonly D20TestFeatureDieExecution[],
  standsFailed: boolean,
): D20TestFeatureDieExecution | undefined {
  if (actor?.origin.kind !== "character") return undefined;
  const resources = actor.origin.resources;
  const payable = features.filter((execution) =>
    resources.some(
      (resource) =>
        resource.resourcePoolRef === execution.d20Test.spends.resourcePoolRef &&
        resourceHasUsesRemaining(resource),
    ),
  );
  return (
    payable.find((execution) =>
      inOfferWindow(execution.d20Test.offeredOn, standsFailed),
    ) ?? payable[0]
  );
}

/**
 * The widest offer window among the roller's features for this test: any
 * roll when one of them is offered on any roll. A decline on a replay whose
 * use another roll spent is checked against it, since on the pass that
 * recorded it a feature in that window answered the offer.
 */
function widestD20TestFeatureDieOfferWindow(
  features: readonly D20TestFeatureDieExecution[],
): D20TestAddedDieOfferWindow {
  return features.some(
    (execution) => execution.d20Test.offeredOn === "anyD20Test",
  )
    ? "anyD20Test"
    : "failedD20Test";
}

/**
 * Where the roller's D20 Test feature die stands for one roll: the die
 * of the feature it can pay with, the rolls it is offered on, and what that
 * feature spends; or on a replay of the roll that took it, the die it added
 * then, already settled.
 */
export type D20TestFeatureDieForRoll =
  | {
      readonly availability: "available";
      readonly dieSize: DamageDieSize;
      readonly offeredOn: D20TestAddedDieOfferWindow;
      readonly payment:
        | { readonly tag: "settledOnReplay" }
        | {
            readonly tag: "payable";
            readonly resourcePoolRef: BattleResourcePoolExecutionRef;
            readonly refundSpendOnStillFailed: boolean;
          };
    }
  | Exclude<
      D20TestAddedDieSourceForRoll,
      { readonly availability: "available" }
    >;

/**
 * The roller's D20 Test feature die for this roll of this test, as the roll
 * stands: failed or not.
 */
export function d20TestFeatureDieForRoll(input: {
  readonly state: BattleState;
  readonly scope: D20TestSpendScope;
  readonly roll: BattleD20TestRollKey;
  readonly test: D20TestFeatureDieTest;
  readonly standsFailed: boolean;
}): D20TestFeatureDieForRoll {
  const { state, scope, roll } = input;
  const spend = {
    state,
    scope,
    record: D20_TEST_FEATURE_DIE_SPEND_RECORD,
    roll,
  };
  const taken = d20TestSourceTakeOnRoll(spend);
  if (taken !== undefined)
    return {
      availability: "available",
      dieSize: taken.dieSize,
      // An earlier pass of the subject checked this roll's decision in the
      // feature's window, and the replay carries that same decision.
      offeredOn: "anyD20Test",
      payment: { tag: "settledOnReplay" },
    };
  const actor = state.combatants.get(roll.rollerId);
  const features = rollerD20TestFeatureDice(actor, input.test);
  const execution = payableD20TestFeatureDie(
    actor,
    features,
    input.standsFailed,
  );
  return execution === undefined
    ? {
        availability: d20TestSpendUnavailability(spend),
        offeredOn: widestD20TestFeatureDieOfferWindow(features),
      }
    : {
        availability: "available",
        dieSize: execution.d20Test.bonus.dieSize,
        offeredOn: execution.d20Test.offeredOn,
        payment: {
          tag: "payable",
          resourcePoolRef: execution.d20Test.spends.resourcePoolRef,
          refundSpendOnStillFailed: execution.d20Test.refundSpendOnStillFailed,
        },
      };
}

/** The option a test's hole is asked again with for this roller's feature die. */
export function d20TestFeatureDieOption(
  featureDie: Extract<
    D20TestFeatureDieForRoll,
    { readonly availability: "available" }
  >,
  roll: BattleD20TestRollKey,
): BattleD20TestFeatureDieOption {
  return {
    effectKind: D20_TEST_FEATURE_DIE_EFFECT_KIND,
    label: "D20 Test feature die",
    rollerId: roll.rollerId,
    dieSize: featureDie.dieSize,
  };
}

/** The issue with a feature die decision on a test as it stands, if any. */
export function d20TestFeatureDieDecisionIssue(input: {
  readonly featureDie: D20TestFeatureDieForRoll;
  readonly standsFailed: boolean;
  readonly decision:
    | { readonly kind: "decline" }
    | { readonly kind: "addDie"; readonly dieRoll: number };
}): string | null {
  return d20TestAddedDieDecisionIssue({
    source: input.featureDie,
    standsFailed: input.standsFailed,
    decision: input.decision,
    messages: D20_TEST_FEATURE_DIE_MESSAGES,
  });
}

/**
 * What an admitted test's D20 Test feature die leaves to record:
 * nothing, or the roll that took the die, its die, and whether it spends a
 * use, from which resource. Only {@link d20TestFeatureDieUseForRoll}
 * makes one, so the record follows a checked decision.
 */
export type D20TestFeatureDieUse = Brand.Branded<
  | { readonly taken: false }
  | {
      readonly taken: true;
      readonly scope: D20TestSpendScope;
      readonly roll: BattleTakenD20TestFeatureDie;
      readonly resourcePoolRef: BattleResourcePoolExecutionRef;
    },
  "D20TestFeatureDieUse"
>;
const D20TestFeatureDieUse = Brand.nominal<D20TestFeatureDieUse>();

/** A test that doesn't take a D20 Test feature die. */
export const NO_D20_TEST_FEATURE_DIE_USE: D20TestFeatureDieUse =
  D20TestFeatureDieUse({ taken: false });

/**
 * The feature die's use of a test whose added-die decisions were checked:
 * when the feature added its die, the roll is recorded with that die, and it
 * spends a use, unless the feature refunds a test that still fails with every
 * added die. An earlier pass of the subject that recorded the roll already
 * settled it.
 */
export function d20TestFeatureDieUseForRoll(input: {
  readonly scope: D20TestSpendScope;
  readonly roll: BattleD20TestRollKey;
  readonly featureDie: D20TestFeatureDieForRoll;
  readonly added: boolean;
  readonly succeeded: boolean;
}): D20TestFeatureDieUse {
  const featureDie = input.featureDie;
  if (
    !input.added ||
    featureDie.availability !== "available" ||
    featureDie.payment.tag !== "payable"
  )
    return NO_D20_TEST_FEATURE_DIE_USE;
  return D20TestFeatureDieUse({
    taken: true,
    scope: input.scope,
    roll: {
      ...input.roll,
      dieSize: featureDie.dieSize,
      useSpent: input.succeeded || !featureDie.payment.refundSpendOnStillFailed,
    },
    resourcePoolRef: featureDie.payment.resourcePoolRef,
  });
}

/**
 * Records the roll that took the roller's D20 Test feature die for the
 * rest of the subject, and spends one use when the roll says so. On a replay
 * of the subject the same test finds it recorded and changes nothing.
 */
export function battleStateAfterD20TestFeatureDie(
  state: BattleState,
  use: D20TestFeatureDieUse,
): BattleState {
  if (
    !use.taken ||
    d20TestSourceTakenOnRoll({
      state,
      scope: use.scope,
      record: D20_TEST_FEATURE_DIE_SPEND_RECORD,
      roll: use.roll,
    })
  )
    return state;
  return battleStateWithD20TestSourceTaken({
    state: use.roll.useSpent
      ? battleStateWithFeatureDieUseSpent(
          state,
          use.roll.rollerId,
          use.resourcePoolRef,
        )
      : state,
    scope: use.scope,
    record: D20_TEST_FEATURE_DIE_SPEND_RECORD,
    taken: use.roll,
  });
}

/** The state with one use of the roller's resource spent. */
function battleStateWithFeatureDieUseSpent(
  state: BattleState,
  rollerId: BattleD20TestRollKey["rollerId"],
  resourcePoolRef: BattleResourcePoolExecutionRef,
): BattleState {
  const actor = state.combatants.get(rollerId);
  /* v8 ignore next -- @preserve -- A feature die the roller could pay for belongs to a character. */
  if (actor?.origin.kind !== "character") return state;
  return {
    ...state,
    combatants: new Map(state.combatants).set(rollerId, {
      ...actor,
      origin: {
        ...actor.origin,
        resources: actor.origin.resources.map((resource) =>
          resource.resourcePoolRef === resourcePoolRef &&
          resourceHasUsesRemaining(resource)
            ? spendCharacterResourceUse(resource)
            : resource,
        ),
      },
    }),
  };
}
