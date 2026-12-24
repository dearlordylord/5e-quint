import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  DieRollResult,
  NonNegativeInteger,
  movementFeet,
} from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import {
  battleContinuationFillEquals,
  battleFillPrefixAccumulated,
  type BattleContinuationComparableFill,
} from "./battle-reducer/battle-fill-equality.ts";
import { ordinaryMovementPath } from "./battle-reducer/movement-path.ts";
import { reconstructReplayContinuationFills } from "./battle-reducer/replay-continuation.ts";
import {
  battleAttackExecutionScopeRef,
  battleAttackProcedureExecutionRef,
  battleExecutionScopeOrdinal,
  battleId,
  combatantId,
} from "./identity.ts";
import {
  FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND,
  type BattleOpportunityAttackThreat,
  type BattleFill,
} from "./battle-state-execution.ts";

const reactorId = combatantId("equality-reactor");
const targetId = combatantId("equality-target");
const procedureRef = battleAttackProcedureExecutionRef(
  battleAttackExecutionScopeRef(
    battleId("battle-fill-equality-focused"),
    reactorId,
    battleExecutionScopeOrdinal(0),
  ),
  NonNegativeInteger(0),
);
const selection = {
  procedureRef,
  attackAbility: "str",
  attackDamageType: "slashing",
} as const;

function movementFill(
  hole: string,
  threats: readonly BattleOpportunityAttackThreat[],
): Extract<BattleFill, { readonly kind: "movement" }> {
  return {
    kind: "movement",
    holeId: holeId(hole),
    value: {
      speedKind: "walk",
      path: ordinaryMovementPath(movementFeet(5)),
      provokedOpportunityAttacks: threats,
    },
  };
}

function targetChoiceFill(
  hole: string,
  target: typeof targetId,
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  return { kind: "targetChoice", holeId: holeId(hole), value: target };
}

describe("battle fill equality focused boundary", () => {
  test("compares movement threats by identity and trigger distance", () => {
    const near = {
      reactorId,
      distanceFeet: movementFeet(5),
      ...selection,
    } satisfies BattleOpportunityAttackThreat;
    const far = { ...near, distanceFeet: movementFeet(10) };
    const reordered = movementFill("movement", [far, near]);
    const original = movementFill("movement", [near, far]);

    expect(battleContinuationFillEquals(original, reordered)).toBe(true);
    expect(
      battleContinuationFillEquals(
        original,
        movementFill("movement", [{ ...near, distanceFeet: movementFeet(15) }]),
      ),
    ).toBe(false);
  });

  test("tells threats apart by cover and by the mover's sight facts", () => {
    const lit = { hasSightLine: true, illumination: "brightLight" } as const;
    const plain = {
      reactorId,
      distanceFeet: movementFeet(5),
      ...selection,
    } satisfies BattleOpportunityAttackThreat;
    const variants: readonly BattleOpportunityAttackThreat[] = [
      plain,
      { ...plain, cover: "half" },
      { ...plain, moverSightFacts: lit },
      { ...plain, moverSightFacts: { ...lit, hasSightLine: false } },
      { ...plain, moverSightFacts: { ...lit, illumination: "darkness" } },
      { ...plain, moverSightFacts: { ...lit, obscuredBy: "magicalDarkness" } },
    ];
    for (const [index, first] of variants.entries()) {
      for (const [otherIndex, second] of variants.entries()) {
        expect(
          battleContinuationFillEquals(
            movementFill("movement", [first]),
            movementFill("movement", [structuredClone(second)]),
          ),
        ).toBe(index === otherIndex);
      }
    }
  });

  test("preserves ordered hole prefixes for retries and rejection checks", () => {
    const first = targetChoiceFill("first", targetId);
    const second = targetChoiceFill("second", targetId);
    const ordered = [
      first,
      second,
    ] satisfies readonly BattleContinuationComparableFill[];
    const reversed = [
      second,
      first,
    ] satisfies readonly BattleContinuationComparableFill[];

    expect(battleContinuationFillEquals(first, { ...first })).toBe(true);
    expect(battleFillPrefixAccumulated([first], ordered)).toBe(true);
    expect(battleFillPrefixAccumulated(ordered, ordered)).toBe(true);
    expect(battleFillPrefixAccumulated(ordered, reversed)).toBe(false);
    expect(battleFillPrefixAccumulated(reversed, ordered)).toBe(false);
    expect(battleFillPrefixAccumulated(ordered, [first])).toBe(false);
  });

  // A host sends only its new answers after a Reaction window in a hit's
  // order; the replay holds the answers from before it (the order, the
  // decisions, a use's follow-ups) and keeps each one once.
  test("a replay keeps the answers a hit's order took before its window once", () => {
    const order: BattleFill = {
      kind: "simultaneousEffectOrder",
      holeId: holeId("order"),
      value: {
        effects: [
          { kind: "triggeredUse", useRef: procedureRef },
          { kind: "attackDamage" },
        ],
      },
    };
    const decision: BattleFill = {
      kind: "triggeredUseDecision",
      holeId: holeId("decision"),
      value: "use",
    };
    const featureDecision: BattleFill = {
      kind: "unitFeatureDecision",
      holeId: holeId("feature"),
      value: "use",
    };
    const grapple: BattleFill = {
      kind: "grappleOutcome",
      holeId: holeId("grapple"),
      value: { succeeded: false },
    };
    const recorded = [order, decision, featureDecision, grapple];
    const added = targetChoiceFill("added", targetId);

    expect(
      reconstructReplayContinuationFills(recorded, [
        ...structuredClone(recorded),
        added,
      ]),
    ).toEqual([...recorded, added]);
    expect(
      reconstructReplayContinuationFills(recorded, [
        { ...decision, value: "decline" },
      ]),
    ).toEqual([...recorded, { ...decision, value: "decline" }]);
    expect(
      reconstructReplayContinuationFills(recorded, [
        { ...grapple, value: { succeeded: true } },
      ]),
    ).toEqual([...recorded, { ...grapple, value: { succeeded: true } }]);

    // A grapple's relationship facts are kept as a set, in any order.
    const fact = (target: string, targetIsEnemy: boolean) =>
      ({
        kind: "savingThrowTargetIsEnemy",
        actorId: reactorId,
        targetId: combatantId(target),
        targetIsEnemy,
      }) as const;
    const withFacts: BattleContinuationComparableFill = {
      kind: "grappleOutcome",
      holeId: holeId("grapple"),
      value: { succeeded: false },
      relationshipFacts: [fact("first", true), fact("second", false)],
    };
    expect(
      battleContinuationFillEquals(withFacts, {
        ...withFacts,
        relationshipFacts: [fact("second", false), fact("first", true)],
      }),
    ).toBe(true);
    expect(
      battleContinuationFillEquals(withFacts, {
        ...withFacts,
        relationshipFacts: [fact("second", true), fact("first", true)],
      }),
    ).toBe(false);
  });
});

describe("saving throw outcome equality", () => {
  const failedRoll = (
    failedByFiveOrMore: boolean,
  ): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> => ({
    kind: "savingThrowOutcome",
    holeId: holeId("equality-saving-throw"),
    value: {
      outcomes: [
        {
          targetId,
          succeeded: false,
          d20TestRoll: { tag: "single", naturalD20: DieRollResult(3) },
          failedByFiveOrMore,
        },
      ],
    },
  });

  test("tells a failure by 5 or more from a lesser one", () => {
    expect(
      battleContinuationFillEquals(failedRoll(true), failedRoll(true)),
    ).toBe(true);
    expect(
      battleContinuationFillEquals(failedRoll(true), failedRoll(false)),
    ).toBe(false);
  });

  test("tells apart who has a failed save rerolled, and what the new roll is", () => {
    const rerolledBy = (
      reactor: string,
      face: number,
    ): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> => ({
      kind: "savingThrowOutcome",
      holeId: holeId("equality-saving-throw"),
      value: {
        outcomes: [
          {
            targetId,
            succeeded: false,
            d20TestRoll: { tag: "single", naturalD20: DieRollResult(3) },
            d20TestRerolls: [
              {
                kind: "reroll",
                effectKind: FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND,
                reactorId: combatantId(reactor),
                reactorWithinRange: true,
                replacement: {
                  succeeded: true,
                  d20TestRoll: {
                    tag: "single",
                    naturalD20: DieRollResult(face),
                  },
                },
              },
            ],
          },
        ],
      },
    });
    const first = rerolledBy("first-reactor", 17);
    expect(
      battleContinuationFillEquals(first, rerolledBy("first-reactor", 17)),
    ).toBe(true);
    expect(
      battleContinuationFillEquals(first, rerolledBy("second-reactor", 17)),
    ).toBe(false);
    expect(
      battleContinuationFillEquals(first, rerolledBy("first-reactor", 18)),
    ).toBe(false);
  });
});
