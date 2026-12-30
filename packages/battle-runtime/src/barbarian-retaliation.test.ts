import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { movementFeet } from "@dnd/shared/types";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.retaliation-reaction-attack
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L110D-01-BARBARIAN-RETALIATION barbarian_retaliation
import { describe, expect, test } from "vitest";
import { Result, Schema } from "effect";
import { classLevel } from "@dnd/shared/types";
import {
  BattleCheckpointFrontierEnvelopeSchema,
  BattleInterruptProcedureChoiceSchema,
  BattleSnapshotSchema,
  battleCheckpointFrontierEnvelope,
} from "./index.ts";
import {
  attackRollFill,
  battleId,
  battleUnitSupportProfilesForUnit,
  characterBattleFeatureInitForTest,
  characterSeed,
  fighterId,
  fighterAttackSubject,
  attackExecutionSelectionForSubjectForTest,
  attackTargetDistanceSpatialFact,
  findHole,
  goblinAttackSubject,
  goblinId,
  interruptDecisionFill,
  requireHole,
  resolveBattleInterrupt,
  resolveBattleSubject,
  startBattleRight,
  statBlockCreatureInit,
  targetFill,
  damageRollFill,
  battleFrontierInterruptDecisionForState,
  unitLibrary,
  retaliationDamageSourceFactForTest,
  battleProcedureExecutionRefForTest,
} from "./battle-runtime.test-support.ts";
import type { BattleState } from "./battle-runtime.test-support.ts";
import { ATTACK_TARGET_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import { damageTakenReactionRequestsField } from "./battle-reducer/damage-taken-reaction-requests.ts";
import { withMistCloudForm } from "./gaseous-form.test-support.ts";
import { battleRetaliationReactionAttackSupportForUnit } from "./unit-feature-support.ts";

describe("battle runtime: Barbarian Retaliation", () => {
  test("opens an after-damage Reaction attack against the damaging creature within 5 feet", () => {
    const awaitingRetaliation = resolveGoblinScimitarDamage({
      state: barbarianRetaliationBattle(),
      includeRetaliationWitness: false,
    });

    expect(awaitingRetaliation).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "interruptDecision",
        decisionHole: { kind: "interruptDecision", trigger: "afterDamage" },
      },
    });
    if (awaitingRetaliation.tag !== "needsHoles") {
      throw new Error("Expected Retaliation interrupt decision.");
    }
    const retaliationChoice = battleFrontierInterruptDecisionForState(
      awaitingRetaliation.state,
    )?.choices.find(
      (choice) =>
        choice.kind === "nestedProcedure" &&
        choice.subject.command === "retaliationAttack",
    );
    if (
      retaliationChoice === undefined ||
      retaliationChoice.kind !== "nestedProcedure" ||
      retaliationChoice.subject.command !== "retaliationAttack"
    ) {
      throw new Error("Expected a Retaliation codec fixture.");
    }
    const encoded = Schema.encodeSync(BattleCheckpointFrontierEnvelopeSchema)(
      battleCheckpointFrontierEnvelope(awaitingRetaliation.state),
    );
    expect(
      Result.isSuccess(
        Schema.decodeUnknownResult(BattleCheckpointFrontierEnvelopeSchema)(
          encoded,
        ),
      ),
    ).toBe(true);
    expect(() =>
      Schema.decodeUnknownSync(BattleInterruptProcedureChoiceSchema)(
        retaliationChoice,
      ),
    ).not.toThrow();
    expect(() =>
      Schema.decodeUnknownSync(BattleSnapshotSchema)(
        Schema.encodeSync(BattleSnapshotSchema)(awaitingRetaliation.snapshot),
      ),
    ).not.toThrow();
    const malformedRetaliationChoice = {
      ...retaliationChoice,
      subject: {
        ...retaliationChoice.subject,
        reactorId: goblinId,
      },
    };
    expect(() =>
      Schema.decodeUnknownSync(BattleInterruptProcedureChoiceSchema)({
        ...malformedRetaliationChoice,
      }),
    ).not.toThrow();
    expect(() =>
      Schema.decodeUnknownSync(BattleCheckpointFrontierEnvelopeSchema)({
        ...encoded,
        frontier:
          encoded.frontier.kind === "interruptDecision"
            ? {
                ...encoded.frontier,
                choices: encoded.frontier.choices.map((choice) =>
                  choice.kind === "nestedProcedure" &&
                  choice.subject.command === "retaliationAttack"
                    ? {
                        ...choice,
                        subject: {
                          ...choice.subject,
                          reactorId: goblinId,
                        },
                      }
                    : choice,
                ),
              }
            : encoded.frontier,
      }),
    ).toThrow(
      "Battle checkpoint frontier references must be bound to the checkpoint and its subjects.",
    );
    const longswordSelection = attackExecutionSelectionForSubjectForTest(
      fighterAttackSubject(awaitingRetaliation.state, "Longsword"),
    );

    const startedRetaliation = resolveBattleInterrupt({
      state: awaitingRetaliation.state,
      fill: interruptDecisionFill(
        findHole(
          battleResolutionHolesForTest(awaitingRetaliation),
          "interruptDecision",
        ),
        {
          kind: "resolve",
          responderId: fighterId,
          choice: {
            kind: "retaliationAttack",
            selection: longswordSelection,
            fills: [
              {
                kind: "targetSpatialFacts",
                holeId: ATTACK_TARGET_HOLE_ID,
                spatialFacts: [
                  attackTargetDistanceSpatialFact(
                    fighterId,
                    goblinId,
                    longswordSelection,
                    movementFeet(5),
                  ),
                ],
              },
            ],
          },
        },
      ),
    });

    expect(startedRetaliation).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        replaySubject: expect.objectContaining({
          command: "retaliationAttack",
          reactorId: fighterId,
          targetId: goblinId,
          ...longswordSelection,
        }),
        holes: [{ kind: "attackRoll" }],
      },
      snapshot: {
        combatants: expect.arrayContaining([
          expect.objectContaining({
            combatantId: fighterId,
            hp: 6,
            reactionAvailable: false,
          }),
        ]),
      },
    });
  });

  test("does not offer Retaliation without the selected unit", () => {
    const noSelectedUnit = resolveGoblinScimitarDamage({
      state: barbarianRetaliationBattle({ includeRetaliationUnit: false }),
      includeRetaliationWitness: true,
      retaliationWitness: {
        sourceProcedureRef: battleProcedureExecutionRefForTest(
          "barbarian-without-retaliation",
        ),
      },
    });
    expect(noSelectedUnit).toMatchObject({ tag: "resolved" });
  });

  // .references/srd-5.2.1/classes.md:365 (Retaliation): "When you take damage
  // from a creature that is within 5 feet of you, you can take a Reaction to
  // make one melee attack against that creature".
  test("reads the damage source's range from the distance of its attack", () => {
    expect(
      resolveGoblinScimitarDamage({
        state: barbarianRetaliationBattle(),
        includeRetaliationWitness: false,
      }),
    ).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "interruptDecision",
        decisionHole: { trigger: "afterDamage" },
      },
    });
  });

  test("accepts a report of the damage source that the reactor cannot see", () => {
    // retaliationDamageSourceFactForTest reports a source the reactor cannot see:
    // "a creature that is within 5 feet of you" needs no sight.
    expect(
      resolveGoblinScimitarDamage({
        state: barbarianRetaliationBattle(),
        includeRetaliationWitness: true,
      }),
    ).toMatchObject({ tag: "needsHoles" });
  });

  // .references/srd-5.2.1/spells.md, "Gaseous Form": "the target can't attack".
  test("doesn't ask about or offer Retaliation to a creature in the form of a misty cloud", () => {
    const solid = barbarianRetaliationBattle();
    const misty = withMistCloudForm(solid, fighterId);
    const requests = (state: BattleState) =>
      damageTakenReactionRequestsField(state, {
        damageSourceId: goblinId,
        damagedIds: [fighterId],
        distanceIsAsked: false,
      }).damageTakenReactionRequests;

    expect(requests(solid)).toHaveLength(1);
    expect(requests(misty)).toBeUndefined();
    expect(
      resolveGoblinScimitarDamage({
        state: misty,
        includeRetaliationWitness: true,
      }),
    ).toMatchObject({ tag: "resolved" });
  });

  test("reads the damage-taken trigger's range from the record", () => {
    const unit = unitLibrary.requireUnit("barbarian_retaliation");
    if (
      unit.kind !== "class_feature" ||
      unit.mechanics.family !== "activation" ||
      unit.mechanics.activationCost.kind !== "reaction"
    ) {
      throw new Error("Expected Retaliation's Reaction activation.");
    }
    const syntheticUnit = {
      ...unit,
      id: "synthetic_ten_foot_retaliation",
      name: "Synthetic Ten-Foot Retaliation",
      mechanics: {
        ...unit.mechanics,
        activationCost: {
          ...unit.mechanics.activationCost,
          trigger: { kind: "takes_damage_from_creature", rangeFeet: 10 },
        },
      },
    } as typeof unit;
    expect(
      battleRetaliationReactionAttackSupportForUnit(syntheticUnit),
    ).toMatchObject({
      retaliation: {
        trigger: {
          kind: "takesDamageFromCreature",
          rangeFeet: 10,
          requiresVisibleSource: false,
        },
      },
    });
  });
});

function barbarianRetaliationBattle(input?: {
  readonly includeRetaliationUnit?: boolean;
}): BattleState {
  const includeRetaliationUnit = input?.includeRetaliationUnit ?? true;
  const retaliationUnit = unitLibrary.requireUnit("barbarian_retaliation");
  return startBattleRight({
    battleId: battleId("battle-barbarian-retaliation"),
    combatants: [
      statBlockCreatureInit({ initiative: 20 }),
      characterSeed({
        combatantId: fighterId,
        displayName: "Berserker",
        initiative: 10,
        classLevels: [{ className: "barbarian", level: 10 }],
        unitFeatures: includeRetaliationUnit
          ? [
              characterBattleFeatureInitForTest(retaliationUnit, [
                { className: "barbarian", level: classLevel(10) },
              ]),
            ]
          : [],
        characterUnitRefs: includeRetaliationUnit
          ? [
              {
                unit: unitLibrary.requireUnit(retaliationUnit.id),
                supportProfiles: retaliationSupportProfiles(),
              },
            ]
          : [],
      }),
    ],
  });
}

function retaliationSupportProfiles() {
  const unit = unitLibrary.requireUnit("barbarian_retaliation");
  const supportProfiles = battleUnitSupportProfilesForUnit({ unit });
  if (Result.isFailure(supportProfiles)) {
    throw new Error(supportProfiles.failure.message);
  }
  return supportProfiles.success;
}

function resolveGoblinScimitarDamage(input: {
  readonly state: BattleState;
  readonly includeRetaliationWitness: boolean;
  readonly retaliationWitness?: Partial<
    Pick<
      ReturnType<typeof retaliationDamageSourceFactForTest>,
      "rangeFeet" | "sourceProcedureRef"
    >
  >;
}) {
  const subject = goblinAttackSubject(input.state, "Scimitar");
  const target = requireHole(
    resolveBattleSubject({ state: input.state, subject, fills: [] }),
    "targetChoice",
  );
  if (target.kind !== "targetChoice" || target.attack === undefined) {
    throw new Error("Expected Stat Block attack target context.");
  }
  const targetFacts = [
    {
      kind: "attackTargetDistance" as const,
      actorId: goblinId,
      targetId: fighterId,
      distanceFeet: movementFeet(5),
      ...target.attack.selection,
    },
    ...(input.includeRetaliationWitness
      ? [
          {
            ...retaliationDamageSourceFactForTest(input.state, {
              reactorId: fighterId,
              damageSourceId: goblinId,
              sourceProcedureRef: input.retaliationWitness?.sourceProcedureRef,
            }),
            ...input.retaliationWitness,
          },
        ]
      : []),
  ];
  const targetFilled = targetFill(target, fighterId, targetFacts);
  const attackRoll = requireHole(
    resolveBattleSubject({
      state: input.state,
      subject,
      fills: [targetFilled],
    }),
    "attackRoll",
  );
  const attackRolled = attackRollFill(attackRoll, {
    total: 20,
    naturalD20: 15,
  });
  const damage = requireHole(
    resolveBattleSubject({
      state: input.state,
      subject,
      fills: [targetFilled, attackRolled],
    }),
    "rolledDice",
  );
  return resolveBattleSubject({
    state: input.state,
    subject,
    fills: [targetFilled, attackRolled, damageRollFill(damage, 4)],
  });
}
