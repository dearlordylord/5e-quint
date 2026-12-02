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
// A roller with both features may decide on each separately. Each procedure
// contributes at most one die to the roll.

import type { DamageDieSize } from "@dnd/shared/types";
import { Brand } from "effect";

import {
  characterBattleResourceIsUnlimited,
  characterBattleResourceIsUseCount,
  resourceHasUsesRemaining,
  spendCharacterResourceUse,
} from "../character-battle-resource-execution.ts";
import type { UnitFeatureProcedureExecution } from "../character-execution-vocabulary.ts";
import { characterUnitProcedureBindings } from "../character-execution-queries.ts";
import {
  D20_TEST_FEATURE_DIE_EFFECT_KIND,
  type BattleCreatureState,
  type CharacterBattleCreatureState,
  type BattleD20TestRollKey,
  type BattleD20TestFeatureDieOption,
  type BattleState,
  type BattleTakenD20TestFeatureDie,
} from "../battle-state-execution.ts";
import type {
  BattleProcedureExecutionRef,
  BattleResourcePoolExecutionRef,
} from "../identity.ts";
import type {
  D20TestAddedDieOfferWindow,
  D20TestFeatureDieTest,
} from "../unit-feature-execution-constants.ts";
import {
  d20TestAddedDieDecisionIssue,
  type D20TestAddedDieMessages,
  type D20TestAddedDieSourceForRoll,
} from "./d20-test-added-die.ts";
import {
  battleStateWithD20TestSourceTaken,
  d20TestSourceTakesOnRoll,
  d20TestSpendPaidByRoller,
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

type D20TestFeatureDieCandidate = {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly execution: D20TestFeatureDieExecution;
};

function rollerD20TestFeatureDice(
  execution: CharacterBattleCreatureState["origin"]["execution"],
): readonly D20TestFeatureDieCandidate[] {
  return characterUnitProcedureBindings(execution).flatMap(
    ({ procedure, procedureRef }) =>
      procedure.kind === "unitFeature" &&
      procedure.execution.kind === "d20TestFeatureDie"
        ? [{ procedureRef, execution: procedure.execution }]
        : [],
  );
}

type AvailableD20TestFeatureDie = Extract<
  D20TestAddedDieSourceForRoll,
  { readonly availability: "available" }
> & {
  readonly refundSpendOnStillFailed: boolean;
  readonly payment:
    | { readonly tag: "settledOnReplay" }
    | {
        readonly tag: "payable";
        readonly resourcePoolRef: BattleResourcePoolExecutionRef;
      };
};

export type D20TestFeatureDieForRoll = {
  readonly procedureRef: BattleProcedureExecutionRef;
} & (
  | AvailableD20TestFeatureDie
  | Exclude<
      D20TestAddedDieSourceForRoll,
      { readonly availability: "available" }
    >
);

export function d20TestFeatureDiceForRoll(input: {
  readonly state: BattleState;
  readonly scope: D20TestSpendScope;
  readonly roll: BattleD20TestRollKey;
  readonly test: D20TestFeatureDieTest;
}): readonly D20TestFeatureDieForRoll[] {
  const { state, scope, roll } = input;
  const spend = {
    state,
    scope,
    record: D20_TEST_FEATURE_DIE_SPEND_RECORD,
    roll,
  };
  const taken = d20TestSourceTakesOnRoll(spend);
  const paid = d20TestSpendPaidByRoller(spend);
  const actor = state.combatants.get(roll.rollerId);
  if (actor?.origin.kind !== "character") return [];
  const resources = actor.origin.resources;
  const features = rollerD20TestFeatureDice(actor.origin.execution);
  const paidProcedures = new Set(paid.map((record) => record.procedureRef));
  const paidPools = new Set(
    features
      .filter(({ procedureRef }) => paidProcedures.has(procedureRef))
      .map(({ execution }) => execution.d20Test.spends.resourcePoolRef),
  );
  return features
    .filter(({ execution }) => execution.d20Test.tests.includes(input.test))
    .map(({ procedureRef, execution }): D20TestFeatureDieForRoll => {
      const replay = taken.find(
        (record) => record.procedureRef === procedureRef,
      );
      if (replay !== undefined)
        return {
          procedureRef,
          availability: "available",
          dieSize: execution.d20Test.bonus.dieSize,
          offeredOn: execution.d20Test.offeredOn,
          refundSpendOnStillFailed: execution.d20Test.refundSpendOnStillFailed,
          payment: { tag: "settledOnReplay" },
        };
      const test = execution.d20Test;
      const resourcePoolRef = test.spends.resourcePoolRef;
      if (
        resources.some(
          (resource) =>
            resource.resourcePoolRef === resourcePoolRef &&
            resourceHasUsesRemaining(resource),
        )
      )
        return {
          procedureRef,
          availability: "available",
          dieSize: test.bonus.dieSize,
          offeredOn: test.offeredOn,
          refundSpendOnStillFailed: test.refundSpendOnStillFailed,
          payment: { tag: "payable", resourcePoolRef },
        };
      return {
        procedureRef,
        availability: paidPools.has(resourcePoolRef)
          ? "spentOnAnotherRoll"
          : "unavailable",
        offeredOn: test.offeredOn,
      };
    });
}

export function d20TestFeatureDieOption(
  featureDie: Extract<
    D20TestFeatureDieForRoll,
    { readonly availability: "available" }
  >,
  roll: BattleD20TestRollKey,
): BattleD20TestFeatureDieOption {
  return {
    effectKind: D20_TEST_FEATURE_DIE_EFFECT_KIND,
    label:
      featureDie.offeredOn === "failedD20Test"
        ? "D20 Test feature die on a failed roll"
        : "D20 Test feature die on any roll",
    rollerId: roll.rollerId,
    dieSize: featureDie.dieSize,
    procedureRef: featureDie.procedureRef,
    refundSpendOnStillFailed: featureDie.refundSpendOnStillFailed,
  };
}

/** The issue with a feature die decision on a test as it stands, if any. */
export function d20TestFeatureDieDecisionIssue(input: {
  readonly featureDie: D20TestFeatureDieForRoll | undefined;
  readonly standsFailed: boolean;
  readonly decision:
    | { readonly kind: "decline" }
    | { readonly kind: "addDie"; readonly dieRoll: number };
}): string | null {
  if (input.featureDie === undefined)
    return D20_TEST_FEATURE_DIE_MESSAGES.unavailable;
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
      procedureRef: featureDie.procedureRef,
      useSpent: input.succeeded || !featureDie.refundSpendOnStillFailed,
    },
    resourcePoolRef: featureDie.payment.resourcePoolRef,
  });
}

/** Validate all charges on one roll together when features use the same pool. */
export function d20TestFeatureDieUsesArePayable(input: {
  readonly state: BattleState;
  readonly rollerId: BattleD20TestRollKey["rollerId"];
  readonly uses: readonly D20TestFeatureDieUse[];
}): boolean {
  const charges = new Map<BattleResourcePoolExecutionRef, number>();
  for (const use of input.uses) {
    if (!use.taken || !use.roll.useSpent) continue;
    const pool = use.resourcePoolRef;
    charges.set(pool, (charges.get(pool) ?? 0) + 1);
  }
  const origin = input.state.combatants.get(input.rollerId)?.origin;
  if (origin?.kind !== "character") return charges.size === 0;
  return [...charges].every(([pool, count]) => {
    const resource = origin.resources.find(
      (candidate) => candidate.resourcePoolRef === pool,
    );
    return (
      resource !== undefined &&
      characterBattleResourceIsUseCount(resource) &&
      (characterBattleResourceIsUnlimited(resource) ||
        resource.usesRemaining >= count)
    );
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
    d20TestSourceTakesOnRoll({
      state,
      scope: use.scope,
      record: D20_TEST_FEATURE_DIE_SPEND_RECORD,
      roll: use.roll,
    }).some((taken) => taken.procedureRef === use.roll.procedureRef)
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
