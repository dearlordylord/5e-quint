// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.weapon-damage-dice-roll-choice
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  attackDamageUseDecisionFill,
  battleResolutionHolesForTest,
  withHitOrder,
} from "./battle-runtime.test-support.ts";
import { describe, expect, test } from "vitest";
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { decodeCreatureImmunityDeclarationSync } from "@dnd/surface/surface/schema";
import {
  opportunityAttackLeavesReach,
  opportunityAttackThreatIdentityEqual,
  opportunityAttackThreatEqual,
  interruptChoiceResponderId,
  type BattleInterruptProcedureSelection,
} from "./index.ts";
import { classLevel, movementFeet, PositiveInteger } from "@dnd/shared/types";
import {
  attackExecutionSelectionForSubjectForTest,
  attackDamageDispositionFill,
  attackRollFill,
  battleAbilityModifier,
  battleFrontierInterruptDecisionForState,
  battleId,
  characterBattleFeatureInitForTest,
  characterSeed,
  damageRollFill,
  damageRollFillWithGroups,
  DieRollResult,
  discoverBattleActs,
  endTurn,
  findHole,
  fighterAttackSubject,
  fighterId,
  goblinId,
  interruptDecisionFill,
  movementFill,
  testMovementPath,
  opportunityAttackProcedureSelectionForTest,
  rageResource,
  reactionChoiceWithSubject,
  resistantSkeletonCreatureInit,
  requireCharacterUnitProcedureRefForTest,
  requireHole,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  skeletonCreatureInit,
  skeletonId,
  statBlockCreatureInit,
  statBlockAttackSubjectForTest,
  statBlockRecord,
  startBattleSessionRight,
  supportedBattleUnitRef,
  testLongswordAttack,
  targetFill,
  attackTargetDistanceSpatialFact,
  unitLibrary,
  type BattleFill,
  type BattleState,
  type BattleSubject,
  type CombatantId,
  wizardId,
  wizardSpellcasting,
  retaliationDamageSourceFactForTest,
} from "./battle-runtime.test-support.ts";
import { ATTACK_TARGET_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import { battleCreatureStateWithKnockOutPreservedConditions } from "./battle-reducer/creature-hit-point-state.ts";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import {
  spellAct,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { statBlockWithCreatureType } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  fighterRemarkableAthleteUnitId,
  savageAttackerUnitId,
  speciesHalflingLuckUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";

test("opportunity attacks are provoked only when movement leaves reach", () => {
  expect(
    opportunityAttackLeavesReach({
      beforeDistanceFeet: movementFeet(5),
      afterDistanceFeet: movementFeet(10),
      reachFeet: movementFeet(5),
    }),
  ).toBe(true);
  expect(
    opportunityAttackLeavesReach({
      beforeDistanceFeet: movementFeet(5),
      afterDistanceFeet: movementFeet(5),
      reachFeet: movementFeet(5),
    }),
  ).toBe(false);
  expect(
    opportunityAttackLeavesReach({
      beforeDistanceFeet: movementFeet(10),
      afterDistanceFeet: movementFeet(15),
      reachFeet: movementFeet(5),
    }),
  ).toBe(false);
});

test("movement rejects an Opportunity Attack threat outside the selected reach before opening an interrupt", () => {
  const session = retaliationBoundarySession();
  const skeletonTurn = requireResolved(
    endTurn({ state: session.state, actorId: fighterId }),
  ).state;
  const moveSubject: BattleSubject = {
    tag: "runtimeCommand",
    actorId: skeletonId,
    command: "move",
  };
  const movement = requireHole(
    resolveBattleSubject({
      state: skeletonTurn,
      subject: moveSubject,
      fills: [],
    }),
    "movement",
  );
  const fighterAttack = fighterAttackSubject(skeletonTurn, "Longsword");

  expect(
    resolveBattleSubject({
      state: skeletonTurn,
      subject: moveSubject,
      fills: [
        movementFill(movement, {
          distanceFeet: 5,
          provokedOpportunityAttacks: [
            {
              reactorId: fighterId,
              distanceFeet: movementFeet(10),
              ...attackExecutionSelectionForSubjectForTest(fighterAttack),
            },
          ],
        }),
      ],
    }),
  ).toMatchObject({
    tag: "invalid",
    reason: "invalidFill",
    message: expect.stringContaining("outside the selected attack's reach"),
  });
});

test("a fixed Opportunity Attack rejects an out-of-range canonical distance before its roll", () => {
  const session = retaliationBoundarySession();
  const skeletonTurn = requireResolved(
    endTurn({ state: session.state, actorId: fighterId }),
  ).state;
  const opportunity = startFighterOpportunityAttackAfterMovement(
    skeletonTurn,
    skeletonId,
  );
  if (
    opportunity.subject.tag !== "runtimeCommand" ||
    opportunity.subject.command !== "opportunityAttack"
  ) {
    throw new Error("Expected an Opportunity Attack subject.");
  }
  const outOfRangeSubject = {
    ...opportunity.subject,
    distanceFeet: movementFeet(10),
  };
  const selection = attackExecutionSelectionForSubjectForTest(
    fighterAttackSubject(skeletonTurn, "Longsword"),
  );
  const targetSpatialFacts: BattleFill = {
    kind: "targetSpatialFacts",
    holeId: ATTACK_TARGET_HOLE_ID,
    spatialFacts: [
      attackTargetDistanceSpatialFact(
        fighterId,
        skeletonId,
        selection,
        movementFeet(10),
      ),
    ],
  };

  expect(
    resolveBattleSubject({
      state: opportunity.state,
      subject: outOfRangeSubject,
      fills: [targetSpatialFacts],
    }),
  ).toMatchObject({
    tag: "invalid",
    reason: "invalidFill",
    message: expect.stringContaining(
      "outside the selected attack's legal range",
    ),
  });
});

test("Opportunity Attack threat identity ignores replay distance while full equality preserves it", () => {
  const session = retaliationBoundarySession();
  const attack = fighterAttackSubject(session.state, "Longsword");
  const selection = attackExecutionSelectionForSubjectForTest(attack);
  const near = {
    reactorId: fighterId,
    distanceFeet: movementFeet(5),
    ...selection,
  };
  const far = { ...near, distanceFeet: movementFeet(10) };

  expect(opportunityAttackThreatIdentityEqual(near, far)).toBe(true);
  expect(opportunityAttackThreatEqual(near, far)).toBe(false);
});

function retaliationBoundarySession(
  input: {
    readonly includeCriticalMovement?: boolean;
    readonly includeWeaponDamageDiceChoice?: boolean;
  } = {},
) {
  const retaliation = unitLibrary.requireUnit("barbarian_retaliation");
  const halflingLuck = unitLibrary.requireUnit(speciesHalflingLuckUnitId);
  const remarkableAthlete = unitLibrary.requireUnit(
    fighterRemarkableAthleteUnitId,
  );
  const savageAttacker = unitLibrary.requireUnit(savageAttackerUnitId);
  const units = [
    retaliation,
    halflingLuck,
    ...(input.includeCriticalMovement === true ? [remarkableAthlete] : []),
    ...(input.includeWeaponDamageDiceChoice === true ? [savageAttacker] : []),
  ];
  const classLevels = [
    { className: "barbarian" as const, level: classLevel(10) },
    ...(input.includeCriticalMovement === true
      ? [{ className: "fighter" as const, level: classLevel(3) }]
      : []),
  ] satisfies NonNullable<Parameters<typeof characterSeed>[0]["classLevels"]>;
  return startBattleSessionRight({
    battleId: battleId("battle-opportunity-attack-interrupt-boundaries"),
    combatants: [
      characterSeed({
        combatantId: fighterId,
        displayName: "Synthetic Berserker",
        initiative: 20,
        classLevels,
        resources: [rageResource()],
        unitFeatures: [
          characterBattleFeatureInitForTest(retaliation, classLevels),
          characterBattleFeatureInitForTest(halflingLuck),
          ...(input.includeCriticalMovement === true
            ? [
                characterBattleFeatureInitForTest(
                  remarkableAthlete,
                  classLevels,
                ),
              ]
            : []),
        ],
        characterUnitRefs: units.map(supportedBattleUnitRef),
        attack: testLongswordAttack(),
      }),
      skeletonCreatureInit({ initiative: 10 }),
    ],
  });
}

function startRetaliationAfterSkeletonOpportunityAttack(
  session: ReturnType<typeof retaliationBoundarySession>,
  retaliationDistanceFeet: ReturnType<typeof movementFeet> = movementFeet(5),
  retaliationTargetUnconscious = false,
) {
  const rageSubject: BattleSubject = {
    tag: "unitFeature",
    actorId: fighterId,
    procedureRef: requireCharacterUnitProcedureRefForTest(
      session,
      fighterId,
      "barbarian_rage",
    ),
  };
  const raging = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: rageSubject,
      fills: [],
    }),
  ).state;
  const moveSubject: BattleSubject = {
    tag: "runtimeCommand",
    actorId: fighterId,
    command: "move",
  };
  const movement = requireHole(
    resolveBattleSubject({ state: raging, subject: moveSubject, fills: [] }),
    "movement",
  );
  const skeletonAttack = statBlockAttackSubjectForTest(
    raging,
    skeletonId,
    "Shortsword",
    "actions",
  );
  const awaitingOpportunity = resolveBattleSubject({
    state: raging,
    subject: moveSubject,
    fills: [
      movementFill(movement, {
        distanceFeet: 5,
        provokedOpportunityAttacks: [
          {
            reactorId: skeletonAttack.actorId,
            distanceFeet: movementFeet(5),
            ...attackExecutionSelectionForSubjectForTest(skeletonAttack),
          },
        ],
      }),
    ],
  });
  if (awaitingOpportunity.tag !== "needsHoles") {
    throw new Error("Expected Skeleton Opportunity Attack interrupt.");
  }
  const pendingInterrupt = battleFrontierInterruptDecisionForState(
    awaitingOpportunity.state,
  );
  if (pendingInterrupt === null) {
    throw new Error("Expected pending Opportunity Attack interrupt.");
  }
  const rawOpportunityChoice = pendingInterrupt.choices.find(
    (choice) =>
      choice.kind === "nestedProcedure" &&
      choice.subject.command === "opportunityAttack",
  );
  if (rawOpportunityChoice === undefined) {
    throw new Error("Expected Skeleton Opportunity Attack choice.");
  }
  if (
    rawOpportunityChoice.kind !== "nestedProcedure" ||
    rawOpportunityChoice.subject.command !== "opportunityAttack"
  ) {
    throw new Error("Expected a nested Opportunity Attack choice.");
  }
  const opportunityChoice = rawOpportunityChoice;
  const startedOpportunity = resolveBattleInterrupt({
    state: awaitingOpportunity.state,
    fill: interruptDecisionFill(pendingInterrupt.decisionHole, {
      kind: "resolve",
      responderId: interruptChoiceResponderId(opportunityChoice),
      choice: opportunityAttackProcedureSelectionForTest(opportunityChoice),
    }),
  });
  if (startedOpportunity.tag !== "needsHoles") {
    throw new Error("Expected Skeleton Opportunity Attack roll hole.");
  }
  const attackRoll = findHole(
    battleResolutionHolesForTest(startedOpportunity),
    "attackRoll",
  );
  const retaliationDistanceFact: BattleFill = {
    kind: "targetSpatialFacts",
    holeId: ATTACK_TARGET_HOLE_ID,
    spatialFacts: [
      retaliationDamageSourceFactForTest(awaitingOpportunity.state, {
        reactorId: fighterId,
        damageSourceId: skeletonId,
      }),
    ],
  };
  const rolled = resolveBattleSubject({
    state: startedOpportunity.state,
    subject: opportunityChoice.subject,
    fills: [
      retaliationDistanceFact,
      attackRollFill(attackRoll, { total: 20, naturalD20: 15 }),
    ],
  });
  const damage = requireHole(rolled, "rolledDice");
  const awaitingRetaliation = resolveBattleSubject({
    state: startedOpportunity.state,
    subject: opportunityChoice.subject,
    fills: [
      retaliationDistanceFact,
      attackRollFill(attackRoll, { total: 20, naturalD20: 15 }),
      damageRollFill(damage, 4),
    ],
  });
  if (awaitingRetaliation.tag !== "needsHoles") {
    throw new Error(
      `Expected after-damage Retaliation interrupt, got ${JSON.stringify(awaitingRetaliation)}.`,
    );
  }
  const retaliationInterrupt = battleFrontierInterruptDecisionForState(
    awaitingRetaliation.state,
  );
  if (retaliationInterrupt === null) {
    throw new Error("Expected pending Retaliation interrupt.");
  }
  const rawRetaliationChoice = retaliationInterrupt.choices.find(
    (choice) =>
      choice.kind === "nestedProcedure" &&
      choice.subject.command === "retaliationAttack" &&
      choice.subject.reactorId === fighterId,
  );
  if (rawRetaliationChoice === undefined) {
    throw new Error("Expected fighter Retaliation choice.");
  }
  const retaliationChoice = reactionChoiceWithSubject([rawRetaliationChoice]);
  const retaliationAttack = fighterAttackSubject(
    awaitingRetaliation.state,
    "Longsword",
  );
  const retaliationTargetDistanceFact: BattleFill = {
    kind: "targetSpatialFacts",
    holeId: ATTACK_TARGET_HOLE_ID,
    spatialFacts: [
      attackTargetDistanceSpatialFact(
        fighterId,
        skeletonId,
        attackExecutionSelectionForSubjectForTest(retaliationAttack),
        retaliationDistanceFeet,
      ),
    ],
  };
  const selection: BattleInterruptProcedureSelection = {
    kind: "retaliationAttack",
    selection: attackExecutionSelectionForSubjectForTest(retaliationAttack),
    fills: [retaliationTargetDistanceFact],
  };
  const retaliationTarget =
    awaitingRetaliation.state.combatants.get(skeletonId);
  if (retaliationTarget === undefined) {
    throw new Error("Expected the fixed Retaliation target.");
  }
  const retaliationState = retaliationTargetUnconscious
    ? {
        ...awaitingRetaliation.state,
        combatants: new Map(awaitingRetaliation.state.combatants).set(
          skeletonId,
          battleCreatureStateWithKnockOutPreservedConditions(
            retaliationTarget,
            applyCondition(
              retaliationTarget.standaloneConditions,
              "unconscious",
            ),
          ),
        ),
      }
    : awaitingRetaliation.state;
  const startedRetaliation = resolveBattleInterrupt({
    state: retaliationState,
    fill: interruptDecisionFill(retaliationInterrupt.decisionHole, {
      kind: "resolve",
      responderId: fighterId,
      choice: selection,
    }),
  });
  if (startedRetaliation.tag !== "needsHoles") {
    throw new Error(
      startedRetaliation.tag === "invalid"
        ? startedRetaliation.message
        : "Expected Retaliation attack-roll hole.",
    );
  }
  return {
    state: startedRetaliation.state,
    subject: retaliationChoice.subject,
    attackRoll: findHole(
      battleResolutionHolesForTest(startedRetaliation),
      "attackRoll",
    ),
  };
}

function startFighterOpportunityAttackAfterMovement(
  state: BattleState,
  moverId: CombatantId,
) {
  const moveSubject: BattleSubject = {
    tag: "runtimeCommand",
    actorId: moverId,
    command: "move",
  };
  const movement = requireHole(
    resolveBattleSubject({ state, subject: moveSubject, fills: [] }),
    "movement",
  );
  const fighterAttack = fighterAttackSubject(state, "Longsword");
  // SRD 5.2.1 "Prone": a Prone mover's only movement is crawling.
  const mover = state.combatants.get(moverId);
  const prone =
    mover !== undefined &&
    hasCondition(combatantConditions(BATTLE_WITHOUT_AURAS, mover), "prone");
  const awaitingOpportunity = resolveBattleSubject({
    state,
    subject: moveSubject,
    fills: [
      movementFill(movement, {
        path: testMovementPath({
          distanceFeet: 5,
          activity: prone ? "crawling" : "ordinary",
        }),
        provokedOpportunityAttacks: [
          {
            reactorId: fighterAttack.actorId,
            distanceFeet: movementFeet(5),
            ...attackExecutionSelectionForSubjectForTest(fighterAttack),
          },
        ],
      }),
    ],
  });
  if (awaitingOpportunity.tag !== "needsHoles") {
    throw new Error("Expected fighter Opportunity Attack interrupt.");
  }
  const pendingInterrupt = battleFrontierInterruptDecisionForState(
    awaitingOpportunity.state,
  );
  if (pendingInterrupt === null) {
    throw new Error("Expected pending fighter Opportunity Attack interrupt.");
  }
  const rawOpportunityChoice = pendingInterrupt.choices.find(
    (choice) =>
      choice.kind === "nestedProcedure" &&
      choice.subject.command === "opportunityAttack" &&
      choice.subject.reactorId === fighterId,
  );
  if (rawOpportunityChoice === undefined) {
    throw new Error("Expected fighter Opportunity Attack choice.");
  }
  const opportunityChoice = reactionChoiceWithSubject([rawOpportunityChoice]);
  const startedOpportunity = resolveBattleInterrupt({
    state: awaitingOpportunity.state,
    fill: interruptDecisionFill(pendingInterrupt.decisionHole, {
      kind: "resolve",
      responderId: fighterId,
      choice: opportunityAttackProcedureSelectionForTest(opportunityChoice),
    }),
  });
  if (startedOpportunity.tag !== "needsHoles") {
    throw new Error("Expected fighter Opportunity Attack roll hole.");
  }
  return {
    state: startedOpportunity.state,
    subject: opportunityChoice.subject,
    attackRoll: findHole(
      battleResolutionHolesForTest(startedOpportunity),
      "attackRoll",
    ),
  };
}

describe("battle runtime: Opportunity Attack interrupt boundaries", () => {
  test("retaliation rejects a fixed target beyond melee reach before creating an attack-roll hole", () => {
    const session = retaliationBoundarySession();

    expect(() =>
      startRetaliationAfterSkeletonOpportunityAttack(session, movementFeet(10)),
    ).toThrow("outside the selected attack's legal range");
  });

  // Changes the target by hand while the window is open: a journaled move doesn't see it.
  test.fails("an adjacent fixed-target Retaliation hit against an Unconscious target is critical", () => {
    const retaliation = startRetaliationAfterSkeletonOpportunityAttack(
      retaliationBoundarySession(),
      movementFeet(5),
      true,
    );
    expect(retaliation.attackRoll).toMatchObject({ rollMode: "advantage" });

    const damage = requireHole(
      resolveBattleSubject({
        state: retaliation.state,
        subject: retaliation.subject,
        fills: [
          attackRollFill(retaliation.attackRoll, {
            total: 20,
            naturalD20: 10,
            rollMode: "advantage",
          }),
        ],
      }),
      "rolledDice",
    );

    expect(damage).toMatchObject({ critical: true });
  });

  test("Rage retaliation asks for the enemy relationship fact at both attack-roll checkpoints", () => {
    const session = retaliationBoundarySession();
    const retaliation = startRetaliationAfterSkeletonOpportunityAttack(session);

    expect(retaliation.attackRoll).toMatchObject({
      relationshipFactRequest: {
        kind: "attackRollTargetIsEnemy",
        attackerId: fighterId,
      },
    });

    const missingRelationship = attackRollFill(retaliation.attackRoll, {
      total: 20,
      naturalD20: 15,
    });
    if (missingRelationship.kind !== "attackRoll") {
      throw new Error("Expected attack roll fill.");
    }
    const {
      relationshipFacts: _relationshipFacts,
      ...withoutRelationshipFacts
    } = missingRelationship;
    expect(
      resolveBattleSubject({
        state: retaliation.state,
        subject: retaliation.subject,
        fills: [withoutRelationshipFacts],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Retaliation relationship facts must answer the attack-roll hole request.",
    });

    const naturalOne = attackRollFill(retaliation.attackRoll, {
      total: 2,
      naturalD20: 1,
    });
    const rerollDecision = resolveBattleSubject({
      state: retaliation.state,
      subject: retaliation.subject,
      fills: [naturalOne],
    });
    expect(rerollDecision).toMatchObject({ tag: "needsHoles" });
    if (rerollDecision.tag !== "needsHoles") {
      throw new Error("Expected the natural-one reroll checkpoint.");
    }
    expect(
      findHole(battleResolutionHolesForTest(rerollDecision), "attackRoll"),
    ).toMatchObject({
      relationshipFactRequest: {
        kind: "attackRollTargetIsEnemy",
        attackerId: fighterId,
      },
    });
  });

  test("a Critical Opportunity Attack carries Remarkable Athlete movement through damage", () => {
    const session = retaliationBoundarySession({
      includeCriticalMovement: true,
    });
    const retaliation = startRetaliationAfterSkeletonOpportunityAttack(session);
    const criticalRoll = attackRollFill(retaliation.attackRoll, {
      total: 30,
      naturalD20: 20,
    });
    // With the damage, Remarkable Athlete's move is one of two things at the hit.
    const orderedRoll = withHitOrder({
      state: retaliation.state,
      subject: retaliation.subject,
      fills: [criticalRoll],
    }).fills;
    const decisionResult = resolveBattleSubject({
      state: retaliation.state,
      subject: retaliation.subject,
      fills: orderedRoll,
    });
    expect(decisionResult).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [expect.objectContaining({ kind: "triggeredUseDecision" })],
      },
    });
    if (decisionResult.tag !== "needsHoles") {
      throw new Error("Expected Remarkable Athlete movement decision.");
    }
    const movementDecision = findHole(
      battleResolutionHolesForTest(decisionResult),
      "triggeredUseDecision",
    );
    const declined = resolveBattleSubject({
      state: decisionResult.state,
      subject: retaliation.subject,
      fills: [
        ...orderedRoll,
        {
          kind: "triggeredUseDecision",
          holeId: movementDecision.holeId,
          value: "decline",
        },
      ],
    });
    const damage = requireHole(declined, "rolledDice");
    const resolved = resolveBattleSubject({
      state: decisionResult.state,
      subject: retaliation.subject,
      fills: [
        ...orderedRoll,
        {
          kind: "triggeredUseDecision",
          holeId: movementDecision.holeId,
          value: "decline",
        },
        damageRollFillWithGroups(damage, [[2, 2]]),
      ],
    });
    if (resolved.tag === "invalid") {
      throw new Error(resolved.message);
    }
    if (resolved.tag === "needsHoles") {
      throw new Error(
        `Unexpected holes: ${battleResolutionHolesForTest(resolved)
          .map((hole) => hole.kind)
          .join(",")}`,
      );
    }
    expect(resolved.tag).toBe("resolved");
  });

  test("a normal Opportunity Attack carries Savage Attacker's weapon-dice choice through both damage continuations", () => {
    const session = retaliationBoundarySession({
      includeWeaponDamageDiceChoice: true,
    });
    const retaliation = startRetaliationAfterSkeletonOpportunityAttack(session);
    const attack = attackRollFill(retaliation.attackRoll, {
      total: 30,
      naturalD20: 15,
    });
    const procedureRef = requireCharacterUnitProcedureRefForTest(
      session,
      fighterId,
      savageAttackerUnitId,
    );
    // Savage Attacker is a use the hit offers, taken before the damage roll.
    const takeSavageAttacker = attackDamageUseDecisionFill(
      retaliation.attackRoll.holeId,
      procedureRef,
    );
    const damage = requireHole(
      resolveBattleSubject({
        state: retaliation.state,
        subject: retaliation.subject,
        fills: [attack, takeSavageAttacker],
      }),
      "rolledDice",
    );
    if (!("weaponDamageDiceRollChoiceProcedureRefs" in damage)) {
      throw new Error("Expected Savage Attacker weapon-dice choice refs.");
    }
    expect(damage.weaponDamageDiceRollChoiceProcedureRefs).toHaveLength(1);
    const selectedDamage = {
      ...damageRollFillWithGroups(damage, [[8]]),
      weaponDamageDiceRollChoice: {
        procedureRef,
        selection: "second" as const,
        candidates: [
          { results: [DieRollResult(2)] },
          { results: [DieRollResult(8)] },
        ],
      },
    } satisfies Extract<BattleFill, { readonly kind: "rolledDice" }>;
    const resolved = resolveBattleSubject({
      state: retaliation.state,
      subject: retaliation.subject,
      fills: [
        attack,
        takeSavageAttacker,
        selectedDamage,
        attackDamageDispositionFill(
          requireHole(
            resolveBattleSubject({
              state: retaliation.state,
              subject: retaliation.subject,
              fills: [attack, takeSavageAttacker, selectedDamage],
            }),
            "attackDamageDisposition",
          ),
          { kind: "ordinaryDamage" },
        ),
      ],
    });
    if (resolved.tag === "invalid") {
      throw new Error(resolved.message);
    }
    if (resolved.tag === "needsHoles") {
      throw new Error(
        `Unexpected holes: ${battleResolutionHolesForTest(resolved)
          .map((hole) => hole.kind)
          .join(",")}`,
      );
    }
    expect(resolved.tag).toBe("resolved");
  });

  test("an Opportunity Attack that declines Savage Attacker offers no weapon-dice choice, and one that takes it needs both rolls", () => {
    const session = retaliationBoundarySession({
      includeWeaponDamageDiceChoice: true,
    });
    const retaliation = startRetaliationAfterSkeletonOpportunityAttack(session);
    const attack = attackRollFill(retaliation.attackRoll, {
      total: 30,
      naturalD20: 15,
    });
    const procedureRef = requireCharacterUnitProcedureRefForTest(
      session,
      fighterId,
      savageAttackerUnitId,
    );
    const resolve = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: retaliation.state,
        subject: retaliation.subject,
        fills,
      });
    const choice = {
      procedureRef,
      selection: "second" as const,
      candidates: [
        { results: [DieRollResult(2)] },
        { results: [DieRollResult(8)] },
      ],
    } as const;

    const declineSavageAttacker = attackDamageUseDecisionFill(
      retaliation.attackRoll.holeId,
      procedureRef,
      "decline",
    );
    const declinedDamage = requireHole(
      resolve([attack, declineSavageAttacker]),
      "rolledDice",
    );
    expect(declinedDamage).not.toHaveProperty(
      "weaponDamageDiceRollChoiceProcedureRefs",
    );
    expect(
      resolve([
        attack,
        declineSavageAttacker,
        {
          ...damageRollFillWithGroups(declinedDamage, [[8]]),
          weaponDamageDiceRollChoice: choice,
        },
      ]),
    ).toMatchObject({
      tag: "invalid",
      message:
        "A weapon damage dice roll choice needs its use taken at the hit.",
    });

    const takeSavageAttacker = attackDamageUseDecisionFill(
      retaliation.attackRoll.holeId,
      procedureRef,
    );
    const takenDamage = requireHole(
      resolve([attack, takeSavageAttacker]),
      "rolledDice",
    );
    expect(
      resolve([
        attack,
        takeSavageAttacker,
        damageRollFillWithGroups(takenDamage, [[8]]),
      ]),
    ).toMatchObject({
      tag: "invalid",
      message:
        "A weapon damage dice roll choice taken at the hit needs its two rolls and the roll chosen.",
    });
  });

  test("a slashing-resistant Opportunity Attack with zero reduced damage skips relationship targets", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-opportunity-attack-zero-reduced-damage"),
      combatants: [
        characterSeed({
          initiative: 20,
          attack: {
            ...testLongswordAttack(),
            abilityModifier: battleAbilityModifier(-1),
          },
        }),
        resistantSkeletonCreatureInit({ initiative: 10 }),
      ],
    });
    const skeletonTurn = requireResolved(
      endTurn({ state: session.state, actorId: fighterId }),
    );
    const opportunity = startFighterOpportunityAttackAfterMovement(
      skeletonTurn.state,
      skeletonId,
    );
    const attack = attackRollFill(opportunity.attackRoll, {
      total: 30,
      naturalD20: 15,
    });
    const damage = requireHole(
      resolveBattleSubject({
        state: opportunity.state,
        subject: opportunity.subject,
        fills: [attack],
      }),
      "rolledDice",
    );
    const resolved = resolveBattleSubject({
      state: opportunity.state,
      subject: opportunity.subject,
      fills: [attack, damageRollFill(damage, 1)],
    });
    expect(resolved).toMatchObject({ tag: "resolved" });
  });

  test("a marked target moving away opens a marked-damage Opportunity Attack rider", () => {
    const markedTargetStatBlock = statBlockRecord();
    const session = startBattleSessionRight({
      battleId: battleId("battle-opportunity-attack-marked-damage-rider"),
      combatants: [
        characterSeed({
          initiative: 20,
          attack: testLongswordAttack(),
          spellcasting: wizardSpellcasting({
            preparedSpells: [spellRecord("hunters_mark")],
          }),
        }),
        statBlockCreatureInit({
          initiative: 10,
          currentHp: 20,
          statBlock: {
            ...markedTargetStatBlock,
            statBlock: {
              ...markedTargetStatBlock.statBlock,
              hp: {
                kind: "literal" as const,
                value: PositiveInteger(20),
              },
            },
          },
        }),
      ],
    });
    const markAct = discoverBattleActs(session).find(
      (candidate) =>
        candidate.subject.tag === "bonusActionSpell" &&
        battleActSpellPresentation(candidate)?.invocation.spellId ===
          "hunters_mark",
    );
    if (markAct === undefined) {
      throw new Error("Expected Hunter's Mark bonus-action spell act.");
    }
    const marked = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: markAct.subject,
        fills: [
          targetFill(findHole(markAct.initialHoles, "targetChoice"), goblinId),
        ],
      }),
    );
    const goblinTurn = requireResolved(
      endTurn({ state: marked.state, actorId: fighterId }),
    );
    const opportunity = startFighterOpportunityAttackAfterMovement(
      goblinTurn.state,
      goblinId,
    );
    const attack = attackRollFill(opportunity.attackRoll, {
      total: 30,
      naturalD20: 15,
    });
    const damage = requireHole(
      resolveBattleSubject({
        state: opportunity.state,
        subject: opportunity.subject,
        fills: [attack],
      }),
      "rolledDice",
    );
    const resolved = resolveBattleSubject({
      state: opportunity.state,
      subject: opportunity.subject,
      fills: [attack, damageRollFillWithGroups(damage, [[4], [3]])],
    });
    expect(resolved).toMatchObject({ tag: "resolved" });
  });

  test("a Hideous Laughter target repeats its save after an Opportunity Attack", () => {
    const saveGatedConditionWithRepeat = spellRecord("hideous_laughter");
    const baseTarget = statBlockWithCreatureType("humanoid");
    const incapacitatedImmuneTarget = {
      ...baseTarget,
      statBlock: {
        ...baseTarget.statBlock,
        immunities: decodeCreatureImmunityDeclarationSync({
          conditions: ["incapacitated"],
        }),
        hp: { kind: "literal" as const, value: PositiveInteger(20) },
      },
    };
    const session = startBattleSessionRight({
      battleId: battleId("battle-opportunity-attack-hideous-laughter"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Synthetic Hideous Laughter caster",
          initiative: 30,
          attack: null,
          spellcasting: wizardSpellcasting({
            preparedSpells: [saveGatedConditionWithRepeat],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        statBlockCreatureInit({
          combatantId: goblinId,
          statBlockName: "Incapacitated-immune target",
          initiative: 20,
          statBlock: incapacitatedImmuneTarget,
          currentHp: 20,
        }),
        characterSeed({
          combatantId: fighterId,
          displayName: "Synthetic Opportunity reactor",
          initiative: 10,
          attack: testLongswordAttack(),
        }),
      ],
    });
    const casterId = wizardId;
    const castAct = spellAct({
      session,
      spellId: "hideous_laughter",
      slotLevel: 1,
    });
    const target = findHole(castAct.initialHoles, "spellTargetList");
    const targeted = resolveBattleSubject({
      state: session.state,
      subject: castAct.subject,
      fills: [
        spellTargetListFill(target, casterId, "hideous_laughter", [goblinId]),
      ],
    });
    if (targeted.tag !== "needsHoles") {
      throw new Error("Expected Hideous Laughter saving throw hole.");
    }
    const save = requireHole(targeted, "savingThrowOutcome");
    const cast = requireResolved(
      resolveBattleSubject({
        state: targeted.state,
        subject: castAct.subject,
        fills: [
          spellTargetListFill(target, casterId, "hideous_laughter", [goblinId]),
          savingThrowOutcomeFill(save, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    );
    const targetTurn = requireResolved(
      endTurn({ state: cast.state, actorId: casterId }),
    );
    const opportunity = startFighterOpportunityAttackAfterMovement(
      targetTurn.state,
      goblinId,
    );
    const attack = attackRollFill(opportunity.attackRoll, {
      total: 30,
      naturalD20: 15,
      rollMode: "advantage",
    });
    const damage = requireHole(
      resolveBattleSubject({
        state: opportunity.state,
        subject: opportunity.subject,
        fills: [attack],
      }),
      "rolledDice",
    );
    const afterDamage = resolveBattleSubject({
      state: opportunity.state,
      subject: opportunity.subject,
      fills: [attack, damageRollFillWithGroups(damage, [[4]])],
    });
    expect(afterDamage).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [
          {
            kind: "savingThrowOutcome",
            saveGatedConditionRepeatSave: {
              targetId: goblinId,
            },
          },
        ],
      },
    });
    if (afterDamage.tag !== "needsHoles") {
      throw new Error("Expected Hideous Laughter repeat save hole.");
    }
    const repeatSave = requireHole(afterDamage, "savingThrowOutcome");
    const completed = resolveBattleSubject({
      state: afterDamage.state,
      subject: opportunity.subject,
      fills: [
        attack,
        damageRollFillWithGroups(damage, [[4]]),
        savingThrowOutcomeFill(repeatSave, [
          { targetId: goblinId, succeeded: true, withoutRoll: true as const },
        ]),
      ],
    });
    expect(completed).toMatchObject({ tag: "resolved" });
  });
});
// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK.PRONE_TARGET_ROLL_MODE
