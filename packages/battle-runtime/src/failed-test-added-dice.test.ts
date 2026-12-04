import { Result } from "effect";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.bardic-inspiration-failed-d20-test unit-feature.d20-test-feature-die
// KERNEL-COVERAGE: parity-witness BATTLE.D20_TEST.FAILED_D20_TEST_ADDED_DIE
// Dice added to a D20 Test through the battle: a Bardic Inspiration die on
// ability checks and saving throws that fail, and the roller's D20 Test
// feature die on the tests its feature names: Tactical Mind on ability checks
// that fail, whose use is spent only when the check then succeeds, and Dark
// One's Own Luck on any ability check or saving throw, one that succeeds too,
// whose use is spent when the die is added. The dice come after the test's
// rerolls (ASSUMPTIONS.md A68, A78).
import { HEROIC_INSPIRATION_AVAILABLE } from "@dnd/shared/game-facts";
import {
  classLevel,
  d20Roll,
  DieRollResult,
  difficultyClass,
} from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import {
  abilityCheckFill,
  characterBattleFeatureInitForTest,
  characterResourceUses,
  characterSeed,
  combatantHasBardicInspirationDie,
  deathSavingThrowFill,
  endTurn,
  fighterId,
  goblinId,
  hidePrerequisites,
  holeId,
  requireResolved,
  resolveBattleSubject,
  resource,
  resourceCount,
  startBattleRight,
  startBattleSessionRight,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  unitLibrary,
  withBardicInspirationDie,
  type BattleState,
  type BattleSubject,
} from "./battle-runtime.test-support.ts";
import {
  BARDIC_INSPIRATION_DIE_EFFECT_KIND,
  D20_TEST_FEATURE_DIE_EFFECT_KIND,
  HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
  type BattleD20TestRoll,
  type BattleFill,
  type BattleTakenD20TestFeatureDie,
} from "./battle-state-execution.ts";
import { D20_TEST_ADDED_DIE_BEFORE_REROLLS_MESSAGE } from "./battle-reducer/d20-test-after-roll-decisions.ts";
import { D20_TEST_SOURCE_REPEATED_MESSAGE } from "./battle-reducer/d20-test-decision-sequence.ts";
import { BARDIC_INSPIRATION_DIE_MESSAGES } from "./battle-reducer/bardic-inspiration-failed-d20-test.ts";
import { D20_TEST_FEATURE_DIE_MESSAGES } from "./battle-reducer/d20-test-feature-die.ts";
import {
  exhaleOnConcentratingCaster,
  exhaleSaveFill,
} from "./dragons-breath-exhale.test-support.ts";
import { viciousMockeryUnitId } from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import type { BattleProcedureExecutionRef } from "./identity.ts";
import {
  battleId,
  spellCasterId,
  spellTargetId,
  type CombatantId,
} from "./unit-profile-admission.test-support.ts";

import {
  PENDING_FRONTIER_RESUBMISSION_CHANGED_MESSAGE,
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
} from "./battle-runtime-transaction.ts";

type AbilityCheckFill = Extract<BattleFill, { readonly kind: "abilityCheck" }>;
type AbilityCheckAddedDice = NonNullable<
  AbilityCheckFill["value"]["d20TestAddedDice"]
>;

describe("Tactical Mind's feature die on a Hide check", () => {
  test("a check that fails is asked again with the feature die", () => {
    const { state, subject, check } = hideCheck({ tacticalMindUses: 2 });

    expect(
      requireResultHole(
        resolveBattleSubject({
          state,
          subject,
          fills: [abilityCheckFill(check, 13)],
        }),
        "abilityCheck",
      ),
    ).toMatchObject({
      d20TestFeatureDice: [
        {
          effectKind: D20_TEST_FEATURE_DIE_EFFECT_KIND,
          rollerId: fighterId,
          dieSize: 10,
        },
      ],
    });
  });

  test("a feature die that turns the check spends one use and the new total stands", () => {
    const { state, subject, check } = hideCheck({ tacticalMindUses: 2 });

    const hidden = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          withAddedDice(abilityCheckFill(check, 13), [
            featureDie(featureDieRef(state, "tacticalMind"), 3),
          ]),
        ],
      }),
    ).state;

    expect(hidden.combatants.get(fighterId)?.hidden).toEqual({
      discoveryDc: difficultyClass(16),
    });
    expect(characterResourceUses(hidden, fighterId)).toEqual([
      resourceCount(1),
    ]);
  });

  test("a feature die on a check that still fails keeps its use", () => {
    const { state, subject, check } = hideCheck({ tacticalMindUses: 2 });

    const failed = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          withAddedDice(abilityCheckFill(check, 10), [
            featureDie(featureDieRef(state, "tacticalMind"), 4),
          ]),
        ],
      }),
    ).state;

    expect(failed.combatants.get(fighterId)?.hidden).toBeNull();
    expect(characterResourceUses(failed, fighterId)).toEqual([
      resourceCount(2),
    ]);
  });

  test("a check that succeeds is not offered the feature die, and a decision on it is refused", () => {
    const { state, subject, check } = hideCheck({ tacticalMindUses: 2 });

    const hidden = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [abilityCheckFill(check, 15)],
      }),
    ).state;
    expect(characterResourceUses(hidden, fighterId)).toEqual([
      resourceCount(2),
    ]);
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          withAddedDice(abilityCheckFill(check, 15), [
            declineFeatureDie(featureDieRef(state, "tacticalMind")),
          ]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: D20_TEST_FEATURE_DIE_MESSAGES.notFailed,
    });
  });

  test("a roller without a use left is not offered the feature die, and it is refused", () => {
    const { state, subject, check } = hideCheck({ tacticalMindUses: 0 });

    expect(
      requireResolved(
        resolveBattleSubject({
          state,
          subject,
          fills: [abilityCheckFill(check, 13)],
        }),
      ).state.combatants.get(fighterId)?.hidden,
    ).toBeNull();
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          withAddedDice(abilityCheckFill(check, 13), [
            featureDie(featureDieRef(state, "tacticalMind"), 3),
          ]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: D20_TEST_FEATURE_DIE_MESSAGES.unavailable,
    });
  });

  test("a feature die roll that is not a face of its die is refused", () => {
    const { state, subject, check } = hideCheck({ tacticalMindUses: 2 });

    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          withAddedDice(abilityCheckFill(check, 13), [
            featureDie(featureDieRef(state, "tacticalMind"), 11),
          ]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: D20_TEST_FEATURE_DIE_MESSAGES.dieRoll,
    });
  });

  test("a replay accepts a feature die the first pass took though the check still failed", () => {
    const { state, subject, check } = hideCheck({ tacticalMindUses: 0 });
    const fill = withAddedDice(abilityCheckFill(check, 10), [
      featureDie(featureDieRef(state, "tacticalMind"), 4),
    ]);
    const replaying = withTakenFeatureDie(state, subject, {
      holeId: check.holeId,
      useSpent: false,
      offeredOn: "failedD20Test",
    });

    const failed = requireResolved(
      resolveBattleSubject({ state: replaying, subject, fills: [fill] }),
    ).state;

    expect(failed.combatants.get(fighterId)?.hidden).toBeNull();
    expect(characterResourceUses(failed, fighterId)).toEqual([
      resourceCount(0),
    ]);
  });

  test("a replay accepts the feature die that turned the check without spending a second use", () => {
    const { state, subject, check } = hideCheck({ tacticalMindUses: 0 });
    const replaying = withTakenFeatureDie(state, subject, {
      holeId: check.holeId,
      useSpent: true,
      offeredOn: "failedD20Test",
    });

    const hidden = requireResolved(
      resolveBattleSubject({
        state: replaying,
        subject,
        fills: [
          withAddedDice(abilityCheckFill(check, 13), [
            featureDie(featureDieRef(state, "tacticalMind"), 3),
          ]),
        ],
      }),
    ).state;

    expect(hidden.combatants.get(fighterId)?.hidden).toEqual({
      discoveryDc: difficultyClass(16),
    });
    expect(characterResourceUses(hidden, fighterId)).toEqual([
      resourceCount(0),
    ]);
  });

  test("a use spent on another roll of the subject lets a decline stand and refuses the feature die", () => {
    const { state, subject, check } = hideCheck({ tacticalMindUses: 0 });
    const replaying = withTakenFeatureDie(state, subject, {
      holeId: holeId("another-ability-check"),
      useSpent: true,
      offeredOn: "failedD20Test",
    });

    expect(
      requireResolved(
        resolveBattleSubject({
          state: replaying,
          subject,
          fills: [
            withAddedDice(abilityCheckFill(check, 13), [
              declineFeatureDie(featureDieRef(state, "tacticalMind")),
            ]),
          ],
        }),
      ).state.combatants.get(fighterId)?.hidden,
    ).toBeNull();
    expect(
      resolveBattleSubject({
        state: replaying,
        subject,
        fills: [
          withAddedDice(abilityCheckFill(check, 13), [
            featureDie(featureDieRef(state, "tacticalMind"), 3),
          ]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: D20_TEST_FEATURE_DIE_MESSAGES.unavailable,
    });
  });

  test("a feature die taken on another roll without spending its use doesn't count as the spend", () => {
    const { state, subject, check } = hideCheck({ tacticalMindUses: 0 });
    const replaying = withTakenFeatureDie(state, subject, {
      holeId: holeId("another-ability-check"),
      useSpent: false,
      offeredOn: "failedD20Test",
    });

    expect(
      resolveBattleSubject({
        state: replaying,
        subject,
        fills: [
          withAddedDice(abilityCheckFill(check, 13), [
            declineFeatureDie(featureDieRef(state, "tacticalMind")),
          ]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: D20_TEST_FEATURE_DIE_MESSAGES.unavailable,
    });
  });
});

describe("Dark One's Own Luck on a Hide check", () => {
  test("a check that fails is asked again with the feature die", () => {
    const { state, subject, check } = hideCheck({ ownLuckUses: 1 });

    expect(
      requireResultHole(
        resolveBattleSubject({
          state,
          subject,
          fills: [abilityCheckFill(check, 13)],
        }),
        "abilityCheck",
      ),
    ).toMatchObject({
      d20TestFeatureDice: [
        {
          effectKind: D20_TEST_FEATURE_DIE_EFFECT_KIND,
          rollerId: fighterId,
          dieSize: 10,
        },
      ],
    });
  });

  test("a die that turns the check spends one use and the new total stands", () => {
    const { state, subject, check } = hideCheck({ ownLuckUses: 2 });

    const hidden = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          withAddedDice(abilityCheckFill(check, 13), [
            featureDie(featureDieRef(state, "ownLuck"), 3),
          ]),
        ],
      }),
    ).state;

    expect(hidden.combatants.get(fighterId)?.hidden).toEqual({
      discoveryDc: difficultyClass(16),
    });
    expect(characterResourceUses(hidden, fighterId)).toEqual([
      resourceCount(1),
    ]);
  });

  test("a die on a check that still fails spends its use too", () => {
    const { state, subject, check } = hideCheck({ ownLuckUses: 2 });

    const failed = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          withAddedDice(abilityCheckFill(check, 10), [
            featureDie(featureDieRef(state, "ownLuck"), 4),
          ]),
        ],
      }),
    ).state;

    expect(failed.combatants.get(fighterId)?.hidden).toBeNull();
    expect(characterResourceUses(failed, fighterId)).toEqual([
      resourceCount(1),
    ]);
  });

  test("a check that succeeds is asked again with the feature die", () => {
    const { state, subject, check } = hideCheck({ ownLuckUses: 1 });

    expect(
      requireResultHole(
        resolveBattleSubject({
          state,
          subject,
          fills: [abilityCheckFill(check, 15)],
        }),
        "abilityCheck",
      ),
    ).toMatchObject({
      d20TestFeatureDice: [
        {
          effectKind: D20_TEST_FEATURE_DIE_EFFECT_KIND,
          rollerId: fighterId,
          dieSize: 10,
        },
      ],
    });
  });

  test("a die on a check that succeeds raises the total and spends its use", () => {
    const { state, subject, check } = hideCheck({ ownLuckUses: 2 });

    const hidden = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          withAddedDice(abilityCheckFill(check, 15), [
            featureDie(featureDieRef(state, "ownLuck"), 5),
          ]),
        ],
      }),
    ).state;

    expect(hidden.combatants.get(fighterId)?.hidden).toEqual({
      discoveryDc: difficultyClass(20),
    });
    expect(characterResourceUses(hidden, fighterId)).toEqual([
      resourceCount(1),
    ]);
  });

  test("a die declined on a check that succeeds keeps its use and the total", () => {
    const { state, subject, check } = hideCheck({ ownLuckUses: 2 });

    const hidden = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          withAddedDice(abilityCheckFill(check, 15), [
            declineFeatureDie(featureDieRef(state, "ownLuck")),
          ]),
        ],
      }),
    ).state;

    expect(hidden.combatants.get(fighterId)?.hidden).toEqual({
      discoveryDc: difficultyClass(15),
    });
    expect(characterResourceUses(hidden, fighterId)).toEqual([
      resourceCount(2),
    ]);
  });

  test("a roller without a use left is not offered the die, and it is refused", () => {
    const { state, subject, check } = hideCheck({ ownLuckUses: 0 });

    expect(
      requireResolved(
        resolveBattleSubject({
          state,
          subject,
          fills: [abilityCheckFill(check, 13)],
        }),
      ).state.combatants.get(fighterId)?.hidden,
    ).toBeNull();
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          withAddedDice(abilityCheckFill(check, 13), [
            featureDie(featureDieRef(state, "ownLuck"), 3),
          ]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: D20_TEST_FEATURE_DIE_MESSAGES.unavailable,
    });
  });
  test("a use spent on another roll of the subject lets a decline on a check that succeeds stand", () => {
    const { state, subject, check } = hideCheck({ ownLuckUses: 0 });
    const replaying = withTakenFeatureDie(state, subject, {
      holeId: holeId("another-ability-check"),
      useSpent: true,
      offeredOn: "anyD20Test",
    });

    expect(
      requireResolved(
        resolveBattleSubject({
          state: replaying,
          subject,
          fills: [
            withAddedDice(abilityCheckFill(check, 15), [
              declineFeatureDie(featureDieRef(state, "ownLuck")),
            ]),
          ],
        }),
      ).state.combatants.get(fighterId)?.hidden,
    ).toEqual({ discoveryDc: difficultyClass(15) });
    expect(
      resolveBattleSubject({
        state: replaying,
        subject,
        fills: [
          withAddedDice(abilityCheckFill(check, 15), [
            featureDie(featureDieRef(state, "ownLuck"), 3),
          ]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: D20_TEST_FEATURE_DIE_MESSAGES.unavailable,
    });
  });

  test("a roller without a use left is refused the die on a check that succeeds", () => {
    const { state, subject, check } = hideCheck({ ownLuckUses: 0 });

    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          withAddedDice(abilityCheckFill(check, 15), [
            featureDie(featureDieRef(state, "ownLuck"), 3),
          ]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: D20_TEST_FEATURE_DIE_MESSAGES.unavailable,
    });
  });

  test("the die is added no more than once per roll", () => {
    const { state, subject, check } = hideCheck({ ownLuckUses: 2 });

    const repeated = (dice: AbilityCheckAddedDice) =>
      resolveBattleSubject({
        state,
        subject,
        fills: [withAddedDice(abilityCheckFill(check, 10), dice)],
      });

    expect(
      repeated([
        featureDie(featureDieRef(state, "ownLuck"), 3),
        featureDie(featureDieRef(state, "ownLuck"), 2),
      ]),
    ).toMatchObject({
      tag: "invalid",
      message: D20_TEST_SOURCE_REPEATED_MESSAGE,
    });
    expect(
      repeated([
        declineFeatureDie(featureDieRef(state, "ownLuck")),
        featureDie(featureDieRef(state, "ownLuck"), 2),
      ]),
    ).toMatchObject({
      tag: "invalid",
      message: D20_TEST_SOURCE_REPEATED_MESSAGE,
    });
  });
});

describe("Tactical Mind and Dark One's Own Luck on one Hide check", () => {
  test.each([
    { first: "tacticalMind", second: "ownLuck", ownLuckFirst: true },
    { first: "ownLuck", second: "tacticalMind", ownLuckFirst: false },
  ] as const)(
    "a failed check can take $first then $second",
    ({ first, second, ownLuckFirst }) => {
      const { state, subject, check } = hideCheck({
        tacticalMindUses: 2,
        ownLuckUses: 2,
        ownLuckFirst,
      });
      const firstRef = featureDieRef(state, first);
      const secondRef = featureDieRef(state, second);
      const failedCheck = abilityCheckFill(check, 10);
      const firstOffer = requireResultHole(
        resolveBattleSubject({ state, subject, fills: [failedCheck] }),
        "abilityCheck",
      );
      expect(
        new Map(
          firstOffer.d20TestFeatureDice?.map((die) => [
            die.procedureRef,
            die.refundSpendOnStillFailed,
          ]),
        ),
      ).toEqual(
        new Map([
          [featureDieRef(state, "tacticalMind"), true],
          [featureDieRef(state, "ownLuck"), false],
        ]),
      );

      const firstDie = featureDie(firstRef, 2);
      const secondOffer = requireResultHole(
        resolveBattleSubject({
          state,
          subject,
          fills: [withAddedDice(failedCheck, [firstDie])],
        }),
        "abilityCheck",
      );
      expect(
        secondOffer.d20TestFeatureDice?.map((die) => die.procedureRef),
      ).toEqual([secondRef]);

      const filled = withAddedDice(failedCheck, [
        firstDie,
        featureDie(secondRef, 3),
      ]);
      const resolved = requireResolved(
        resolveBattleSubject({ state, subject, fills: [filled] }),
      ).state;
      expect(resolved.combatants.get(fighterId)?.hidden).toEqual({
        discoveryDc: difficultyClass(15),
      });
      expect(characterResourceUses(resolved, fighterId)).toEqual([
        resourceCount(1),
        resourceCount(1),
      ]);

      const initialActor = requireCombatant(state, fighterId);
      const chargedActor = requireCombatant(resolved, fighterId);
      if (
        initialActor.origin.kind !== "character" ||
        chargedActor.origin.kind !== "character"
      )
        throw new Error("Expected the character that used both features.");
      const replaying: BattleState = {
        ...state,
        combatants: new Map(state.combatants).set(fighterId, {
          ...initialActor,
          origin: {
            ...initialActor.origin,
            resources: chargedActor.origin.resources,
          },
        }),
        subjectResolutionPhase: {
          kind: "subjectContinuation",
          subject,
          acceptedD20TestFeatureDice: [
            {
              rollerId: fighterId,
              holeId: check.holeId,
              procedureRef: featureDieRef(state, "tacticalMind"),
              useSpent: true,
            },
            {
              rollerId: fighterId,
              holeId: check.holeId,
              procedureRef: featureDieRef(state, "ownLuck"),
              useSpent: true,
            },
          ],
        },
      };
      const replayed = requireResolved(
        resolveBattleSubject({ state: replaying, subject, fills: [filled] }),
      ).state;
      expect(characterResourceUses(replayed, fighterId)).toEqual([
        resourceCount(1),
        resourceCount(1),
      ]);
    },
  );

  test("rejects two charges against one shared use and admits one charge when the other refunds", () => {
    const { state, subject, check } = hideCheck({
      tacticalMindUses: 1,
      ownLuckUses: 1,
    });
    const actor = requireCombatant(state, fighterId);
    const origin = actor.origin;
    if (origin.kind !== "character")
      throw new Error("Expected the character with both procedures.");
    const mindRef = featureDieRef(state, "tacticalMind");
    const luckRef = featureDieRef(state, "ownLuck");
    const mind = origin.execution.procedureBindings.find(
      ({ procedureRef }) => procedureRef === mindRef,
    )?.procedure;
    if (
      mind?.kind !== "unitFeature" ||
      mind.execution.kind !== "d20TestFeatureDie"
    )
      throw new Error("Expected the Tactical Mind procedure.");
    const spends = mind.execution.d20Test.spends;
    const sharedPool: BattleState = {
      ...state,
      combatants: new Map(state.combatants).set(fighterId, {
        ...actor,
        origin: {
          ...origin,
          execution: {
            ...origin.execution,
            procedureBindings: origin.execution.procedureBindings.map(
              (binding) => {
                const { procedure } = binding;
                return binding.procedureRef === luckRef &&
                  procedure.kind === "unitFeature" &&
                  procedure.execution.kind === "d20TestFeatureDie"
                  ? {
                      ...binding,
                      procedure: {
                        ...procedure,
                        execution: {
                          ...procedure.execution,
                          d20Test: { ...procedure.execution.d20Test, spends },
                        },
                      },
                    }
                  : binding;
              },
            ),
          },
        },
      }),
    };
    const resolve = (firstFace: number, secondFace: number) =>
      resolveBattleSubject({
        state: sharedPool,
        subject,
        fills: [
          withAddedDice(abilityCheckFill(check, 10), [
            featureDie(mindRef, firstFace),
            featureDie(luckRef, secondFace),
          ]),
        ],
      });
    expect(resolve(2, 3)).toMatchObject({
      tag: "invalid",
      message: D20_TEST_FEATURE_DIE_MESSAGES.unavailable,
    });
    expect(characterResourceUses(sharedPool, fighterId)).toEqual([
      resourceCount(1),
      resourceCount(1),
    ]);

    const failed = requireResolved(resolve(1, 1)).state;
    expect(failed.combatants.get(fighterId)?.hidden).toBeNull();
    expect(characterResourceUses(failed, fighterId)).toEqual([
      resourceCount(0),
      resourceCount(1),
    ]);
  });

  test("restored pending choices keep the accepted procedure and allow a further payable choice", () => {
    const { state, session, subject, check } = hideCheck({
      tacticalMindUses: 2,
      ownLuckUses: 2,
    });
    const failed = abilityCheckFill(check, 10);
    const mindRef = featureDieRef(state, "tacticalMind");
    const luckRef = featureDieRef(state, "ownLuck");
    const started = settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: { kind: "ordinarySubject", subject, fills: [] },
    });
    if (started.tag !== "needsHoles")
      throw new Error("Expected the check frontier.");
    const pending = settleBattleRuntimeTransaction({
      session: started.resolution.session,
      transaction: started.transaction,
      operation: {
        kind: "ordinarySubject",
        subject,
        fills: [withAddedDice(failed, [featureDie(mindRef, 2)])],
      },
    });
    if (pending.tag !== "needsHoles")
      throw new Error("Expected the second offered feature.");
    const retained = Result.getOrThrow(
      retainBattleRuntimeContinuation(
        pending.resolution.session,
        pending.transaction,
      ),
    );
    const restored = Result.getOrThrow(
      restoreBattleRuntimeContinuation(structuredClone(retained)),
    );
    const submit = (decisions: AbilityCheckAddedDice) =>
      settleBattleRuntimeTransaction({
        ...restored,
        operation: {
          kind: "ordinarySubject",
          subject,
          fills: [withAddedDice(failed, decisions)],
        },
      });

    expect(
      submit([featureDie(luckRef, 2), featureDie(mindRef, 3)]),
    ).toMatchObject({
      tag: "invalid",
      resolution: { message: PENDING_FRONTIER_RESUBMISSION_CHANGED_MESSAGE },
    });
    const accepted = submit([featureDie(mindRef, 2), featureDie(luckRef, 3)]);
    expect(accepted.tag).toBe("settled");
    expect(
      characterResourceUses(accepted.resolution.session.state, fighterId),
    ).toEqual([resourceCount(1), resourceCount(1)]);
  });

  test("a recorded procedure choice cannot pay for a different procedure", () => {
    const { state, subject, check } = hideCheck({
      tacticalMindUses: 0,
      ownLuckUses: 0,
    });
    const replaying = withTakenFeatureDie(state, subject, {
      holeId: check.holeId,
      useSpent: true,
      offeredOn: "failedD20Test",
    });
    expect(
      resolveBattleSubject({
        state: replaying,
        subject,
        fills: [
          withAddedDice(abilityCheckFill(check, 13), [
            featureDie(featureDieRef(state, "ownLuck"), 3),
          ]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: D20_TEST_FEATURE_DIE_MESSAGES.unavailable,
    });
  });

  test("only Tactical Mind refunds when both dice leave the check failed", () => {
    const { state, subject, check } = hideCheck({
      tacticalMindUses: 1,
      ownLuckUses: 1,
    });
    const result = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          withAddedDice(abilityCheckFill(check, 10), [
            featureDie(featureDieRef(state, "ownLuck"), 1),
            featureDie(featureDieRef(state, "tacticalMind"), 1),
          ]),
        ],
      }),
    ).state;
    expect(result.combatants.get(fighterId)?.hidden).toBeNull();
    expect(characterResourceUses(result, fighterId)).toEqual([
      resourceCount(1),
      resourceCount(0),
    ]);
  });

  test.each([false, true])(
    "a check that succeeds is offered Dark One's Own Luck, whichever feature is bound first (Dark One's Own Luck first: %s)",
    (ownLuckFirst) => {
      const { state, subject, check } = hideCheck({
        tacticalMindUses: 1,
        ownLuckUses: 1,
        ownLuckFirst,
      });

      expect(
        requireResultHole(
          resolveBattleSubject({
            state,
            subject,
            fills: [abilityCheckFill(check, 15)],
          }),
          "abilityCheck",
        ),
      ).toMatchObject({
        d20TestFeatureDice: [{ rollerId: fighterId, dieSize: 10 }],
      });
      const hidden = requireResolved(
        resolveBattleSubject({
          state,
          subject,
          fills: [
            withAddedDice(abilityCheckFill(check, 15), [
              featureDie(featureDieRef(state, "ownLuck"), 5),
            ]),
          ],
        }),
      ).state;

      expect(hidden.combatants.get(fighterId)?.hidden).toEqual({
        discoveryDc: difficultyClass(20),
      });
      expect(characterResourceUses(hidden, fighterId)).toEqual(
        ownLuckFirst
          ? [resourceCount(0), resourceCount(1)]
          : [resourceCount(1), resourceCount(0)],
      );
    },
  );

  test("a decline on a check that succeeds is refused when only Tactical Mind was spent on another roll", () => {
    const { state, subject, check } = hideCheck({
      tacticalMindUses: 0,
      ownLuckUses: 0,
    });
    const replaying = withTakenFeatureDie(state, subject, {
      holeId: holeId("another-ability-check"),
      useSpent: true,
      offeredOn: "failedD20Test",
    });

    expect(
      resolveBattleSubject({
        state: replaying,
        subject,
        fills: [
          withAddedDice(abilityCheckFill(check, 15), [
            declineFeatureDie(featureDieRef(state, "tacticalMind")),
          ]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: D20_TEST_FEATURE_DIE_MESSAGES.notFailed,
    });
  });

  test("a check that fails takes Tactical Mind when Dark One's Own Luck has no use left", () => {
    const { state, subject, check } = hideCheck({
      tacticalMindUses: 1,
      ownLuckUses: 0,
    });

    const hidden = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          withAddedDice(abilityCheckFill(check, 13), [
            featureDie(featureDieRef(state, "tacticalMind"), 3),
          ]),
        ],
      }),
    ).state;

    expect(hidden.combatants.get(fighterId)?.hidden).toEqual({
      discoveryDc: difficultyClass(16),
    });
    expect(characterResourceUses(hidden, fighterId)).toEqual([
      resourceCount(0),
      resourceCount(0),
    ]);
  });

  test("a check that fails takes Dark One's Own Luck when Tactical Mind has no use left", () => {
    const { state, subject, check } = hideCheck({
      tacticalMindUses: 0,
      ownLuckUses: 1,
    });

    const failed = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          withAddedDice(abilityCheckFill(check, 10), [
            featureDie(featureDieRef(state, "ownLuck"), 4),
          ]),
        ],
      }),
    ).state;

    expect(failed.combatants.get(fighterId)?.hidden).toBeNull();
    expect(characterResourceUses(failed, fighterId)).toEqual([
      resourceCount(0),
      resourceCount(0),
    ]);
  });
});

describe("Dark One's Own Luck on a Death Saving Throw", () => {
  test("a failed death save is asked again with the feature die", () => {
    const dying = dyingOwnLuckHolder(1);

    expect(
      requireResultHole(dying.attempt(6), "deathSavingThrow"),
    ).toMatchObject({
      d20TestFeatureDice: [
        {
          effectKind: D20_TEST_FEATURE_DIE_EFFECT_KIND,
          rollerId: fighterId,
          dieSize: 10,
        },
      ],
    });
  });

  test("a successful death save is asked again with the feature die", () => {
    const dying = dyingOwnLuckHolder(1);

    expect(
      requireResultHole(dying.attempt(12), "deathSavingThrow"),
    ).toMatchObject({
      d20TestFeatureDice: [
        {
          effectKind: D20_TEST_FEATURE_DIE_EFFECT_KIND,
          rollerId: fighterId,
          dieSize: 10,
        },
      ],
    });
  });

  test("the die counts toward 10 and spends its use", () => {
    const dying = dyingOwnLuckHolder(1);
    const saved = dying.resolve({
      roll: 6,
      d20TestAddedDice: [featureDie(dying.procedureRef, 4)],
    });

    expect(characterResourceUses(saved, fighterId)).toEqual([resourceCount(0)]);
    const lifecycle = saved.combatants.get(fighterId)?.zeroHpLifecycle;
    expect(lifecycle).toMatchObject({
      deathSaves: { deathSaves: { successes: 1, failures: 0 } },
    });
  });

  test("a 1 on the d20 is still two failures, and the die spends its use", () => {
    const dying = dyingOwnLuckHolder(1);
    const failed = dying.resolve({
      roll: 1,
      d20TestAddedDice: [featureDie(dying.procedureRef, 10)],
    });

    expect(characterResourceUses(failed, fighterId)).toEqual([
      resourceCount(0),
    ]);
    expect(failed.combatants.get(fighterId)?.zeroHpLifecycle).toMatchObject({
      deathSaves: { deathSaves: { successes: 0, failures: 2 } },
    });
  });

  test("a 20 on the d20 is offered the die and still regains 1 Hit Point", () => {
    const dying = dyingOwnLuckHolder(1);
    expect(
      requireResultHole(dying.attempt(20), "deathSavingThrow"),
    ).toMatchObject({ d20TestFeatureDice: [{ rollerId: fighterId }] });

    const revived = dying.resolve({
      roll: 20,
      d20TestAddedDice: [featureDie(dying.procedureRef, 2)],
    });

    expect(hp(revived, fighterId)).toBe(1);
    expect(characterResourceUses(revived, fighterId)).toEqual([
      resourceCount(0),
    ]);
  });
});

describe("Dark One's Own Luck on a saving throw", () => {
  test("a save that succeeds is asked again with the die, which spends its use", () => {
    const { state, subject, targetSelection, savingThrow } = viciousMockerySave(
      { ownLuckUses: 1 },
    );
    const succeededSave = savingThrowOutcomeFill(savingThrow, [
      { targetId: spellTargetId, succeeded: true, naturalD20: 15 },
    ]);

    expect(
      requireResultHole(
        resolveBattleSubject({
          state,
          subject,
          fills: [targetSelection, succeededSave],
        }),
        "savingThrowOutcome",
      ),
    ).toMatchObject({
      d20TestFeatureDice: [
        {
          effectKind: D20_TEST_FEATURE_DIE_EFFECT_KIND,
          rollerId: spellTargetId,
          dieSize: 10,
        },
      ],
    });
    const saved = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          targetSelection,
          withOutcomeAddedDice(succeededSave, [
            savingThrowFeatureDie({
              procedureRef: featureDieRef(state, "ownLuck", spellTargetId),
              dieRoll: 2,
              succeeded: true,
            }),
          ]),
        ],
      }),
    ).state;

    expect(hp(saved, spellTargetId)).toBe(hp(state, spellTargetId));
    expect(characterResourceUses(saved, spellTargetId)).toEqual([
      resourceCount(0),
    ]);
  });

  test("a failed save the die turns takes no damage", () => {
    const { state, subject, targetSelection, savingThrow } = viciousMockerySave(
      { ownLuckUses: 1 },
    );

    const saved = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          targetSelection,
          withOutcomeAddedDice(
            savingThrowOutcomeFill(savingThrow, [
              { targetId: spellTargetId, succeeded: false, naturalD20: 5 },
            ]),
            [
              declineBardic(),
              savingThrowFeatureDie({
                procedureRef: featureDieRef(state, "ownLuck", spellTargetId),
                dieRoll: 8,
                succeeded: true,
              }),
            ],
          ),
        ],
      }),
    ).state;

    expect(hp(saved, spellTargetId)).toBe(hp(state, spellTargetId));
    expect(characterResourceUses(saved, spellTargetId)).toEqual([
      resourceCount(0),
    ]);
    expect(combatantHasBardicInspirationDie(saved, spellTargetId)).toBe(true);
  });
});

describe("Dark One's Own Luck on a Concentration save", () => {
  test("a Concentration save that succeeds is asked again with the die", () => {
    const ownLuckUnit = unitLibrary.requireUnit("warlock_dark_ones_own_luck");
    const exhale = exhaleOnConcentratingCaster({
      casterClassLevels: [
        { className: "wizard", level: 1 },
        { className: "warlock", level: 6 },
      ],
      casterSpellcastingSourceClassName: "wizard",
      casterResources: [{ unit: ownLuckUnit, usesRemaining: 1 }],
      casterUnitRefs: [supportedBattleUnitRef(ownLuckUnit)],
    });
    // The caster declines the die on its save against the exhale.
    const save = exhaleSaveFill(exhale.saveHole, {
      succeeded: true,
      d20TestRoll: single(15),
      d20TestAddedDice: [
        declineFeatureDie(
          featureDieRef(exhale.state, "ownLuck", spellCasterId),
        ),
      ],
    });
    const damage = damageRollFillWithGroups(
      requireResultHole(
        resolveBattleSubject({
          state: exhale.state,
          subject: exhale.subject,
          fills: [save],
        }),
        "rolledDice",
      ),
      [[3, 3, 3]],
    );
    const fills = [save, damage];
    const concentration = requireResultHole(
      resolveBattleSubject({
        state: exhale.state,
        subject: exhale.subject,
        fills,
      }),
      "concentrationSavingThrow",
    );
    const concentrationFill = (
      value: ConcentrationSaveFill["value"],
    ): ConcentrationSaveFill => ({
      kind: "concentrationSavingThrow",
      holeId: concentration.holeId,
      value,
    });

    expect(
      requireResultHole(
        resolveBattleSubject({
          state: exhale.state,
          subject: exhale.subject,
          fills: [
            ...fills,
            concentrationFill({ succeeded: true, d20TestRoll: single(14) }),
          ],
        }),
        "concentrationSavingThrow",
      ),
    ).toMatchObject({
      d20TestFeatureDice: [{ rollerId: spellCasterId, dieSize: 10 }],
    });
    const kept = requireResolved(
      resolveBattleSubject({
        state: exhale.state,
        subject: exhale.subject,
        fills: [
          ...fills,
          concentrationFill({
            succeeded: true,
            d20TestRoll: single(14),
            d20TestAddedDice: [
              savingThrowFeatureDie({
                procedureRef: featureDieRef(
                  exhale.state,
                  "ownLuck",
                  spellCasterId,
                ),
                dieRoll: 1,
                succeeded: true,
              }),
            ],
          }),
        ],
      }),
    ).state;

    expect(requireCombatant(kept, spellCasterId).concentration).not.toBeNull();
    expect(characterResourceUses(kept, spellCasterId)).toEqual([
      resourceCount(0),
    ]);
  });
});

describe("a Bardic Inspiration die on a Hide check", () => {
  test("a die that turns the check is expended and the new total stands", () => {
    const { state, subject, check } = hideCheck({ bardicInspiration: true });

    expect(
      requireResultHole(
        resolveBattleSubject({
          state,
          subject,
          fills: [abilityCheckFill(check, 13)],
        }),
        "abilityCheck",
      ),
    ).toMatchObject({
      bardicInspirationDice: [
        {
          effectKind: BARDIC_INSPIRATION_DIE_EFFECT_KIND,
          rollerId: fighterId,
          dieSize: 6,
        },
      ],
    });
    const hidden = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [withAddedDice(abilityCheckFill(check, 13), [bardicDie(2)])],
      }),
    ).state;

    expect(hidden.combatants.get(fighterId)?.hidden).toEqual({
      discoveryDc: difficultyClass(15),
    });
    expect(combatantHasBardicInspirationDie(hidden, fighterId)).toBe(false);
  });

  test("a die is expended even when the check still fails", () => {
    const { state, subject, check } = hideCheck({ bardicInspiration: true });

    const failed = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [withAddedDice(abilityCheckFill(check, 8), [bardicDie(6)])],
      }),
    ).state;

    expect(failed.combatants.get(fighterId)?.hidden).toBeNull();
    expect(combatantHasBardicInspirationDie(failed, fighterId)).toBe(false);
  });

  test("a declined die is kept", () => {
    const { state, subject, check } = hideCheck({ bardicInspiration: true });

    const failed = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [withAddedDice(abilityCheckFill(check, 13), [declineBardic()])],
      }),
    ).state;

    expect(failed.combatants.get(fighterId)?.hidden).toBeNull();
    expect(combatantHasBardicInspirationDie(failed, fighterId)).toBe(true);
  });

  test("a roll that is not a face of the held die is refused", () => {
    const { state, subject, check } = hideCheck({ bardicInspiration: true });

    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [withAddedDice(abilityCheckFill(check, 13), [bardicDie(7)])],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: BARDIC_INSPIRATION_DIE_MESSAGES.dieRoll,
    });
  });

  test("a roller without a die is refused", () => {
    const { state, subject, check } = hideCheck({});

    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [withAddedDice(abilityCheckFill(check, 13), [declineBardic()])],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: BARDIC_INSPIRATION_DIE_MESSAGES.unavailable,
    });
  });
});

describe("both dice on one Hide check", () => {
  test.each([
    ["the feature die first", true],
    ["the Bardic die first", false],
  ] as const)(
    "with %s, each falls short alone and the check succeeds with both, spending both",
    (_order, featureFirst) => {
      const { state, subject, check } = hideCheck({
        tacticalMindUses: 2,
        bardicInspiration: true,
      });

      const boost = featureDie(featureDieRef(state, "tacticalMind"), 1);
      const inspiration = bardicDie(4);
      const dice: AbilityCheckAddedDice = featureFirst
        ? [boost, inspiration]
        : [inspiration, boost];
      const hidden = requireResolved(
        resolveBattleSubject({
          state,
          subject,
          fills: [withAddedDice(abilityCheckFill(check, 10), dice)],
        }),
      ).state;

      expect(hidden.combatants.get(fighterId)?.hidden).toEqual({
        discoveryDc: difficultyClass(15),
      });
      expect(combatantHasBardicInspirationDie(hidden, fighterId)).toBe(false);
      expect(characterResourceUses(hidden, fighterId)).toEqual([
        resourceCount(1),
      ]);
    },
  );

  test("a die the first one already made succeed is refused", () => {
    const { state, subject, check } = hideCheck({
      tacticalMindUses: 2,
      bardicInspiration: true,
    });

    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          withAddedDice(abilityCheckFill(check, 13), [
            featureDie(featureDieRef(state, "tacticalMind"), 5),
            bardicDie(1),
          ]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: BARDIC_INSPIRATION_DIE_MESSAGES.notFailed,
    });
  });

  test("a die declined before the other fell short is asked again", () => {
    const { state, subject, check } = hideCheck({
      tacticalMindUses: 2,
      bardicInspiration: true,
    });

    const asked = requireResultHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          withAddedDice(abilityCheckFill(check, 10), [
            declineBardic(),
            featureDie(featureDieRef(state, "tacticalMind"), 1),
          ]),
        ],
      }),
      "abilityCheck",
    );

    expect(asked).toMatchObject({
      bardicInspirationDice: [
        { effectKind: BARDIC_INSPIRATION_DIE_EFFECT_KIND },
      ],
    });
    expect(asked).not.toHaveProperty("d20TestFeatureDice");
  });
});

describe("added dice come after the check's rerolls", () => {
  test("the die is offered only once the reroll is decided, on the roll it leaves", () => {
    const { state, subject, check } = hideCheck({
      bardicInspiration: true,
      heroicInspiration: true,
    });

    const askedReroll = requireResultHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [abilityCheckFill(check, { total: 7, naturalD20: 3 })],
      }),
      "abilityCheck",
    );
    expect(askedReroll).toMatchObject({
      heroicInspirationRerolls: [
        { effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND },
      ],
    });
    expect(askedReroll).not.toHaveProperty("bardicInspirationDice");

    const rerolled = abilityCheckFill(check, {
      total: 7,
      naturalD20: 3,
      d20TestRerolls: [
        {
          kind: "reroll",
          effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
          replacement: {
            total: 13,
            d20TestRoll: { tag: "single", naturalD20: DieRollResult(9) },
          },
        },
      ],
    });
    expect(
      requireResultHole(
        resolveBattleSubject({ state, subject, fills: [rerolled] }),
        "abilityCheck",
      ),
    ).toMatchObject({
      bardicInspirationDice: [
        { effectKind: BARDIC_INSPIRATION_DIE_EFFECT_KIND },
      ],
    });

    const hidden = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [withAddedDice(rerolled, [bardicDie(2)])],
      }),
    ).state;
    expect(hidden.combatants.get(fighterId)?.hidden).toEqual({
      discoveryDc: difficultyClass(15),
    });
  });

  test("a die before the reroll is decided is refused", () => {
    const { state, subject, check } = hideCheck({
      bardicInspiration: true,
      heroicInspiration: true,
    });

    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          withAddedDice(abilityCheckFill(check, { total: 7, naturalD20: 3 }), [
            bardicDie(2),
          ]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: D20_TEST_ADDED_DIE_BEFORE_REROLLS_MESSAGE,
    });
  });
});

describe("a Bardic Inspiration die on a saving throw", () => {
  test("a failed save is asked again with the die, and the table's ruling with it stands", () => {
    const { state, subject, targetSelection, savingThrow } =
      viciousMockerySave();
    const failedSave = savingThrowOutcomeFill(savingThrow, [
      { targetId: spellTargetId, succeeded: false, naturalD20: 5 },
    ]);

    expect(
      requireResultHole(
        resolveBattleSubject({
          state,
          subject,
          fills: [targetSelection, failedSave],
        }),
        "savingThrowOutcome",
      ),
    ).toMatchObject({
      bardicInspirationDice: [
        {
          effectKind: BARDIC_INSPIRATION_DIE_EFFECT_KIND,
          rollerId: spellTargetId,
          dieSize: 6,
        },
      ],
    });
    const saved = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          targetSelection,
          withOutcomeAddedDice(failedSave, [
            savingThrowBardicDie({ dieRoll: 4, succeeded: true }),
          ]),
        ],
      }),
    ).state;

    expect(hp(saved, spellTargetId)).toBe(hp(state, spellTargetId));
    expect(combatantHasBardicInspirationDie(saved, spellTargetId)).toBe(false);
  });

  test("a die that leaves the save failed is expended once across the damage that follows", () => {
    const { state, subject, targetSelection, savingThrow } =
      viciousMockerySave();
    const save = withOutcomeAddedDice(
      savingThrowOutcomeFill(savingThrow, [
        { targetId: spellTargetId, succeeded: false, naturalD20: 5 },
      ]),
      [savingThrowBardicDie({ dieRoll: 1, succeeded: false })],
    );

    const needsDamage = resolveBattleSubject({
      state,
      subject,
      fills: [targetSelection, save],
    });
    if (needsDamage.tag !== "needsHoles") throw new Error("Expected damage.");
    expect(
      combatantHasBardicInspirationDie(needsDamage.state, spellTargetId),
    ).toBe(false);
    const damage = damageRollFillWithGroups(
      requireResultHole(needsDamage, "rolledDice"),
      [[3]],
    );
    // The replay starts from the suspended state, where the die is gone, so
    // the save's die is read from the record of its spend.
    const damaged = requireResolved(
      resolveBattleSubject({
        state: needsDamage.state,
        subject,
        fills: [targetSelection, save, damage],
      }),
    ).state;

    expect(hp(damaged, spellTargetId)).toBe(hp(state, spellTargetId) - 3);
    expect(combatantHasBardicInspirationDie(damaged, spellTargetId)).toBe(
      false,
    );
    expect(damaged.subjectResolutionPhase).toEqual({
      kind: "subjectSelection",
    });
  });

  test("a saving throw is never offered an ability check feature die", () => {
    const { state, subject, targetSelection, savingThrow } =
      viciousMockerySave();

    expect(
      requireResultHole(
        resolveBattleSubject({
          state,
          subject,
          fills: [
            targetSelection,
            savingThrowOutcomeFill(savingThrow, [
              { targetId: spellTargetId, succeeded: false, naturalD20: 5 },
            ]),
          ],
        }),
        "savingThrowOutcome",
      ),
    ).not.toHaveProperty("d20TestFeatureDice");
  });
});

describe("a Bardic Inspiration die on a Concentration save", () => {
  test("a failed Concentration save is asked again with the die, which keeps Concentration", () => {
    const exhale = exhaleOnConcentratingCaster({});
    const state = withBardicInspirationDie(exhale.state, spellCasterId);
    const save = exhaleSaveFill(exhale.saveHole, {
      succeeded: true,
      d20TestRoll: single(15),
    });
    const damage = damageRollFillWithGroups(
      requireResultHole(
        resolveBattleSubject({ state, subject: exhale.subject, fills: [save] }),
        "rolledDice",
      ),
      [[3, 3, 3]],
    );
    const concentration = requireResultHole(
      resolveBattleSubject({
        state,
        subject: exhale.subject,
        fills: [save, damage],
      }),
      "concentrationSavingThrow",
    );
    const concentrationFill = (
      value: ConcentrationSaveFill["value"],
    ): ConcentrationSaveFill => ({
      kind: "concentrationSavingThrow",
      holeId: concentration.holeId,
      value,
    });

    expect(
      requireResultHole(
        resolveBattleSubject({
          state,
          subject: exhale.subject,
          fills: [
            save,
            damage,
            concentrationFill({ succeeded: false, d20TestRoll: single(8) }),
          ],
        }),
        "concentrationSavingThrow",
      ),
    ).toMatchObject({
      bardicInspirationDice: [
        {
          effectKind: BARDIC_INSPIRATION_DIE_EFFECT_KIND,
          rollerId: spellCasterId,
          dieSize: 6,
        },
      ],
    });
    const kept = requireResolved(
      resolveBattleSubject({
        state,
        subject: exhale.subject,
        fills: [
          save,
          damage,
          concentrationFill({
            succeeded: false,
            d20TestRoll: single(8),
            d20TestAddedDice: [
              savingThrowBardicDie({ dieRoll: 3, succeeded: true }),
            ],
          }),
        ],
      }),
    ).state;

    expect(requireCombatant(kept, spellCasterId).concentration).not.toBeNull();
    expect(combatantHasBardicInspirationDie(kept, spellCasterId)).toBe(false);
  });
});

describe("Bardic Inspiration on a Death Saving Throw", () => {
  test("a failed death save is asked again with the die", () => {
    const dying = dyingBardicHolder();

    expect(
      requireResultHole(
        endTurn({
          state: dying.state,
          actorId: spellCasterId,
          fills: [deathSavingThrowFill(dying.deathSave, 6)],
        }),
        "deathSavingThrow",
      ),
    ).toMatchObject({
      bardicInspirationDice: [
        {
          effectKind: BARDIC_INSPIRATION_DIE_EFFECT_KIND,
          rollerId: spellTargetId,
          dieSize: 6,
        },
      ],
    });
  });

  test("the die counts toward 10 and is expended when rolled", () => {
    const dying = dyingBardicHolder();
    const saved = dying.resolve({ roll: 6, d20TestAddedDice: [bardicDie(4)] });
    expect(deathSaves(saved)).toEqual({ successes: 1, failures: 0 });
    expect(combatantHasBardicInspirationDie(saved, spellTargetId)).toBe(false);

    const short = dying.resolve({ roll: 6, d20TestAddedDice: [bardicDie(3)] });
    expect(deathSaves(short)).toEqual({ successes: 0, failures: 1 });
    expect(combatantHasBardicInspirationDie(short, spellTargetId)).toBe(false);
  });

  test("a 1 on the d20 is still two failures, whatever the die adds", () => {
    const dying = dyingBardicHolder();
    const failed = dying.resolve({
      roll: 1,
      d20TestAddedDice: [bardicDie(6)],
    });

    expect(deathSaves(failed)).toEqual({ successes: 0, failures: 2 });
    expect(combatantHasBardicInspirationDie(failed, spellTargetId)).toBe(false);
  });

  test("a declined die is kept", () => {
    const dying = dyingBardicHolder();
    const failed = dying.resolve({
      roll: 6,
      d20TestAddedDice: [declineBardic()],
    });

    expect(deathSaves(failed)).toEqual({ successes: 0, failures: 1 });
    expect(combatantHasBardicInspirationDie(failed, spellTargetId)).toBe(true);
  });

  test("a successful death save is not offered the die and refuses one", () => {
    const dying = dyingBardicHolder();
    const saved = dying.resolve(12);
    expect(deathSaves(saved)).toEqual({ successes: 1, failures: 0 });
    expect(combatantHasBardicInspirationDie(saved, spellTargetId)).toBe(true);

    expect(
      dying.attempt({ roll: 12, d20TestAddedDice: [declineBardic()] }),
    ).toMatchObject({
      tag: "invalid",
      message: BARDIC_INSPIRATION_DIE_MESSAGES.notFailed,
    });
  });

  test("a roller without a die, or a face outside it, is refused", () => {
    expect(
      dyingBardicHolder({ withDie: false }).attempt({
        roll: 6,
        d20TestAddedDice: [bardicDie(4)],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: BARDIC_INSPIRATION_DIE_MESSAGES.unavailable,
    });
    expect(
      dyingBardicHolder().attempt({
        roll: 6,
        d20TestAddedDice: [bardicDie(7)],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: BARDIC_INSPIRATION_DIE_MESSAGES.dieRoll,
    });
  });

  test("the die comes after a Heroic Inspiration reroll, on the roll it leaves", () => {
    const dying = dyingBardicHolder({ heroicInspiration: true });
    const askedReroll = requireResultHole(
      endTurn({
        state: dying.state,
        actorId: spellCasterId,
        fills: [deathSavingThrowFill(dying.deathSave, 6)],
      }),
      "deathSavingThrow",
    );
    expect(askedReroll).toMatchObject({
      heroicInspirationRerolls: [
        { effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND },
      ],
    });
    expect(askedReroll).not.toHaveProperty("bardicInspirationDice");
    expect(
      dying.attempt({ roll: 6, d20TestAddedDice: [bardicDie(4)] }),
    ).toMatchObject({
      tag: "invalid",
      message: D20_TEST_ADDED_DIE_BEFORE_REROLLS_MESSAGE,
    });

    const saved = dying.resolve({
      roll: 6,
      d20TestRerolls: [
        {
          kind: "reroll",
          effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
          replacement: d20Roll(5),
        },
      ],
      d20TestAddedDice: [bardicDie(5)],
    });
    expect(deathSaves(saved)).toEqual({ successes: 1, failures: 0 });
    expect(combatantHasBardicInspirationDie(saved, spellTargetId)).toBe(false);
  });
});

/** A dying creature that holds a Bardic Inspiration die, at the start of its turn. */
function dyingBardicHolder(
  input: {
    readonly withDie?: boolean;
    readonly heroicInspiration?: boolean;
  } = {},
) {
  const session = spellBattle({
    targetHp: 0,
    ...(input.heroicInspiration === true
      ? { targetHeroicInspiration: HEROIC_INSPIRATION_AVAILABLE }
      : {}),
  });
  const state =
    input.withDie === false
      ? session.state
      : withBardicInspirationDie(session.state, spellTargetId);
  const deathSave = requireResultHole(
    endTurn({ state, actorId: spellCasterId }),
    "deathSavingThrow",
  );
  const attempt = (roll: Parameters<typeof deathSavingThrowFill>[1]) =>
    endTurn({
      state,
      actorId: spellCasterId,
      fills: [deathSavingThrowFill(deathSave, roll)],
    });
  return {
    state,
    deathSave,
    attempt,
    resolve: (roll: Parameters<typeof deathSavingThrowFill>[1]) =>
      requireResolved(attempt(roll)).state,
  };
}

/** A Warlock at 0 Hit Points with uses of Dark One's Own Luck, whose turn comes after the stat block's. */
function dyingOwnLuckHolder(ownLuckUses: number) {
  const ownLuckUnit = unitLibrary.requireUnit("warlock_dark_ones_own_luck");
  const state = startBattleRight({
    battleId: battleId("failed-test-added-dice-own-luck-death-save"),
    combatants: [
      statBlockCreatureInit({ combatantId: goblinId, initiative: 20 }),
      characterSeed({
        initiative: 10,
        currentHp: 0,
        classLevels: [{ className: "warlock", level: 6 }],
        resources: [{ unit: ownLuckUnit, usesRemaining: ownLuckUses }],
        characterUnitRefs: [supportedBattleUnitRef(ownLuckUnit)],
      }),
    ],
  });
  const deathSave = requireResultHole(
    endTurn({ state, actorId: goblinId }),
    "deathSavingThrow",
  );
  const attempt = (roll: Parameters<typeof deathSavingThrowFill>[1]) =>
    endTurn({
      state,
      actorId: goblinId,
      fills: [deathSavingThrowFill(deathSave, roll)],
    });
  return {
    procedureRef: featureDieRef(state, "ownLuck"),
    attempt,
    resolve: (roll: Parameters<typeof deathSavingThrowFill>[1]) =>
      requireResolved(attempt(roll)).state,
  };
}

function deathSaves(state: BattleState) {
  const lifecycle = state.combatants.get(spellTargetId)?.zeroHpLifecycle;
  if (lifecycle === undefined || !("deathSaves" in lifecycle)) {
    throw new Error("Expected a creature that makes Death Saving Throws.");
  }
  return lifecycle.deathSaves.tag === "dying"
    ? lifecycle.deathSaves.deathSaves
    : lifecycle.deathSaves;
}

function hideCheck(input: {
  readonly tacticalMindUses?: number;
  /** Uses left of Dark One's Own Luck, which the feature's own Unit owns. */
  readonly ownLuckUses?: number;
  readonly bardicInspiration?: boolean;
  readonly heroicInspiration?: boolean;
  /** Bind Dark One's Own Luck before Tactical Mind, when it has both. */
  readonly ownLuckFirst?: boolean;
}) {
  const tacticalMindUnit = unitLibrary.requireUnit("fighter_tactical_mind");
  const ownLuckUnit = unitLibrary.requireUnit("warlock_dark_ones_own_luck");
  // A Fighter 2 with Tactical Mind, a Fiend Warlock 6 with Dark One's Own
  // Luck, or both, Tactical Mind bound first unless asked otherwise.
  const tacticalMind =
    input.tacticalMindUses === undefined
      ? undefined
      : {
          classLevel: { className: "fighter", level: 2 } as const,
          resource: resource({ usesRemaining: input.tacticalMindUses }),
          unitFeature: characterBattleFeatureInitForTest(tacticalMindUnit, [
            { className: "fighter", level: classLevel(2) },
          ]),
          unitRef: supportedBattleUnitRef(tacticalMindUnit),
        };
  const ownLuck =
    input.ownLuckUses === undefined
      ? undefined
      : {
          classLevel: { className: "warlock", level: 6 } as const,
          resource: { unit: ownLuckUnit, usesRemaining: input.ownLuckUses },
          unitRef: supportedBattleUnitRef(ownLuckUnit),
        };
  const [firstFeature, ...otherFeatures] = (
    input.ownLuckFirst === true
      ? [ownLuck, tacticalMind]
      : [tacticalMind, ownLuck]
  ).flatMap((feature) => (feature === undefined ? [] : [feature]));
  const features = [
    ...(firstFeature === undefined ? [] : [firstFeature]),
    ...otherFeatures,
  ];
  const session = startBattleSessionRight({
    battleId: battleId("failed-test-added-dice-hide"),
    combatants: [
      characterSeed({
        initiative: 20,
        ...(input.heroicInspiration === true
          ? { heroicInspiration: HEROIC_INSPIRATION_AVAILABLE }
          : {}),
        ...(firstFeature === undefined
          ? {}
          : {
              classLevels: [
                firstFeature.classLevel,
                ...otherFeatures.map((feature) => feature.classLevel),
              ],
              resources: features.map((feature) => feature.resource),
              characterUnitRefs: features.map((feature) => feature.unitRef),
            }),
        ...(tacticalMind === undefined
          ? {}
          : { unitFeatures: [tacticalMind.unitFeature] }),
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
    hidePrerequisites: hidePrerequisites([
      [fighterId, { kind: "heavilyObscuredOutOfEnemyLineOfSight" }],
    ]),
  });
  const state =
    input.bardicInspiration === true
      ? withBardicInspirationDie(session.state, fighterId)
      : session.state;
  const subject = {
    tag: "action",
    actorId: fighterId,
    action: "hide",
  } satisfies BattleSubject;
  const check = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "abilityCheck",
  );
  return { state, session, subject, check };
}

/** Vicious Mockery's save, by a target that holds a Bardic Inspiration die and, if asked, has uses of Dark One's Own Luck. */
function viciousMockerySave(input: { readonly ownLuckUses?: number } = {}) {
  const ownLuckUnit = unitLibrary.requireUnit("warlock_dark_ones_own_luck");
  const session = spellBattle({
    cantrips: [spellRecord(viciousMockeryUnitId)],
    ...(input.ownLuckUses === undefined
      ? {}
      : {
          targetClassLevels: [{ className: "warlock", level: 6 }],
          targetResources: [
            { unit: ownLuckUnit, usesRemaining: input.ownLuckUses },
          ],
          targetUnitRefs: [supportedBattleUnitRef(ownLuckUnit)],
        }),
  });
  const state = withBardicInspirationDie(session.state, spellTargetId);
  const act = spellAct({ session, spellId: viciousMockeryUnitId });
  const targetSelection = spellTargetFill(
    requireHole(act.initialHoles, "targetChoice"),
    viciousMockeryUnitId,
    spellCasterId,
    spellTargetId,
  );
  const savingThrow = requireResultHole(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [targetSelection],
    }),
    "savingThrowOutcome",
  );
  return { state, subject: act.subject, targetSelection, savingThrow };
}

function withAddedDice(
  fill: AbilityCheckFill,
  dice: AbilityCheckAddedDice,
): AbilityCheckFill {
  return { ...fill, value: { ...fill.value, d20TestAddedDice: dice } };
}

type ConcentrationSaveFill = Extract<
  BattleFill,
  { readonly kind: "concentrationSavingThrow" }
>;

type SavingThrowFill = Extract<
  BattleFill,
  { readonly kind: "savingThrowOutcome" }
>;
type SavingThrowAddedDice = NonNullable<
  Extract<
    SavingThrowFill["value"]["outcomes"][number],
    { readonly d20TestRoll: unknown }
  >["d20TestAddedDice"]
>;

function withOutcomeAddedDice(
  fill: SavingThrowFill,
  dice: SavingThrowAddedDice,
): SavingThrowFill {
  return {
    ...fill,
    value: {
      ...fill.value,
      outcomes: fill.value.outcomes.map((outcome) =>
        "d20TestRoll" in outcome
          ? { ...outcome, d20TestAddedDice: dice }
          : outcome,
      ),
    },
    // Spreading the value keeps its area or targeted variant, but TypeScript
    // can't follow a spread of that union, so the fill is asserted back to
    // the type it was built from.
  } as SavingThrowFill;
}

function featureDieRef(
  state: BattleState,
  feature: "tacticalMind" | "ownLuck",
  actorId: CombatantId = fighterId,
): BattleProcedureExecutionRef {
  const origin = state.combatants.get(actorId)?.origin;
  const binding =
    origin?.kind === "character"
      ? origin.execution.procedureBindings.find(
          ({ procedure }) =>
            procedure.kind === "unitFeature" &&
            procedure.execution.kind === "d20TestFeatureDie" &&
            procedure.execution.d20Test.refundSpendOnStillFailed ===
              (feature === "tacticalMind"),
        )
      : undefined;
  if (binding === undefined) throw new Error(`Missing ${feature} procedure.`);
  return binding.procedureRef;
}

function featureDie(
  procedureRef: BattleProcedureExecutionRef,
  dieRoll: number,
) {
  return {
    kind: "addDie",
    effectKind: D20_TEST_FEATURE_DIE_EFFECT_KIND,
    procedureRef,
    dieRoll: DieRollResult(dieRoll),
  } as const;
}

function declineFeatureDie(procedureRef: BattleProcedureExecutionRef) {
  return {
    kind: "decline",
    effectKind: D20_TEST_FEATURE_DIE_EFFECT_KIND,
    procedureRef,
  } as const;
}

function savingThrowFeatureDie(input: {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly dieRoll: number;
  readonly succeeded: boolean;
}) {
  return {
    ...featureDie(input.procedureRef, input.dieRoll),
    succeeded: input.succeeded,
  } as const;
}

function bardicDie(dieRoll: number) {
  return {
    kind: "addDie",
    effectKind: BARDIC_INSPIRATION_DIE_EFFECT_KIND,
    dieRoll: DieRollResult(dieRoll),
  } as const;
}

function declineBardic() {
  return {
    kind: "decline",
    effectKind: BARDIC_INSPIRATION_DIE_EFFECT_KIND,
  } as const;
}

function savingThrowBardicDie(input: {
  readonly dieRoll: number;
  readonly succeeded: boolean;
}) {
  return { ...bardicDie(input.dieRoll), succeeded: input.succeeded } as const;
}

/**
 * The state replaying the subject after a first pass that took the Fighter's
 * feature die on the named roll, from a feature offered on the rolls it
 * names, spending its use only where it says so.
 */
function withTakenFeatureDie(
  state: BattleState,
  subject: BattleSubject,
  taken: Pick<BattleTakenD20TestFeatureDie, "holeId" | "useSpent"> & {
    readonly offeredOn: "failedD20Test" | "anyD20Test";
  },
): BattleState {
  return {
    ...state,
    subjectResolutionPhase: {
      kind: "subjectContinuation",
      subject,
      acceptedD20TestFeatureDice: [
        {
          holeId: taken.holeId,
          useSpent: taken.useSpent,
          rollerId: fighterId,
          procedureRef: featureDieRef(
            state,
            taken.offeredOn === "failedD20Test" ? "tacticalMind" : "ownLuck",
          ),
        },
      ],
    },
  };
}

function single(
  d20: number,
): Extract<BattleD20TestRoll, { readonly tag: "single" }> {
  return { tag: "single", naturalD20: DieRollResult(d20) };
}

function hp(state: BattleState, id: CombatantId): number {
  return Number(state.combatants.get(id)?.hp);
}
