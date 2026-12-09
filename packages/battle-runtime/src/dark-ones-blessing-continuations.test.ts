import type { BattleDamageRelationshipDecisionHole } from "./battle-state-execution.ts";
import { describe, expect, test } from "vitest";
import { classLevel } from "@dnd/shared/types";
import {
  attackDamageDispositionFill,
  attackDamageHoleAfterHit,
  attackExecutionSelectionForSubjectForTest,
  attackInitialTargetHole,
  attackRollFill,
  attackRollHoleAfterTarget,
  attackTargetFill,
  attackTargetSpatialFact,
  battleFrontierInterruptDecisionForState,
  battleId,
  battleProcedureExecutionRefForSpellHoleForTest,
  battleProcedureExecutionRefForTest,
  characterBattleFeatureInitForTest,
  characterSeed,
  concentrationSavingThrowFill,
  cuttingWordsDamageOnlyUnit,
  cuttingWordsResource,
  damageRollFill,
  fighterAttackSubject,
  fighterId,
  goblinId,
  huntersPreyUnitRef,
  interruptDecisionFill,
  reactionModifierChoice,
  requireHole,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  skeletonId,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
  testCharacterD20Statistics,
  unitFeatureDecisionFill,
  unitLibrary,
  ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE,
  type BattleFill,
  type BattleState,
} from "./battle-runtime.test-support.ts";
import {
  characterCreature,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  battleEnemyZeroHitPointTemporaryHitPointsSupportForUnit,
  REACTION_ROLL_OR_DAMAGE_REDUCTION_SUPPORT_PROFILE,
} from "./unit-feature-support.ts";

const blessing = unitLibrary.requireUnit("warlock_dark_ones_blessing");
const blessingProfile =
  battleEnemyZeroHitPointTemporaryHitPointsSupportForUnit(blessing);
if (blessingProfile === null || blessingProfile === "unsupported") {
  throw new Error("Expected Dark One's Blessing support.");
}
const blessingRef = { unit: blessing, supportProfiles: [blessingProfile] };

function warlock(hordeBreaker = false) {
  const classLevels: [
    { className: "warlock"; level: ReturnType<typeof classLevel> },
    ...{ className: "ranger"; level: ReturnType<typeof classLevel> }[],
  ] = [
    { className: "warlock" as const, level: classLevel(3) },
    ...(hordeBreaker
      ? [{ className: "ranger" as const, level: classLevel(3) }]
      : []),
  ];
  return characterSeed({
    combatantId: fighterId,
    displayName: "Blessing recipient",
    initiative: 20,
    classLevels,
    d20Statistics: testCharacterD20Statistics({ cha: 16, dex: 13, wis: 13 }),
    tempHp: 8,
    attack: zeroAbilityWeaponAttack("weapon_longsword"),
    characterUnitRefs: [
      blessingRef,
      ...(hordeBreaker ? [huntersPreyUnitRef("hordeBreaker")] : []),
    ],
    unitFeatures: [characterBattleFeatureInitForTest(blessing, classLevels)],
  });
}

function attackThroughDamage(
  state: BattleState,
  targetId: typeof goblinId,
  amount: number,
) {
  const subject = fighterAttackSubject(state, "Longsword");
  const target = attackInitialTargetHole(state, subject);
  const roll = attackRollHoleAfterTarget(state, target, subject, targetId);
  const result = { total: 20, naturalD20: 15 };
  const damage = attackDamageHoleAfterHit(
    state,
    target,
    roll,
    result,
    subject,
    targetId,
  );
  const fills: BattleFill[] = [
    attackTargetFill(
      target,
      fighterId,
      targetId,
      attackExecutionSelectionForSubjectForTest(subject),
    ),
    attackRollFill(roll, result),
    damageRollFill(damage, amount),
  ];
  return { subject, fills };
}

function enemyAnswer(hole: BattleDamageRelationshipDecisionHole): BattleFill {
  const [first, ...rest] = hole.questions;
  return {
    kind: "damageRelationshipDecisions",
    holeId: hole.holeId,
    answers: [
      { questionId: first.questionId, answer: true },
      ...rest.map(({ questionId }) => ({ questionId, answer: true })),
    ],
  };
}

describe("Dark One's Blessing damage continuations", () => {
  test("settles concentration before the addressed receipt and replays without repeated damage", () => {
    const endurance = unitLibrary.requireUnit("orc_relentless_endurance");
    const session = startBattleSessionRight({
      battleId: battleId("blessing-concentration-continuation"),
      combatants: [
        warlock(),
        characterCreature({
          combatantId: goblinId,
          displayName: "Concentrating Orc",
          initiative: 10,
          currentHp: 3,
          maxHp: 12,
          resources: [{ unit: endurance }],
          characterUnitRefs: [
            {
              unit: endurance,
              supportProfiles: [ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE],
            },
          ],
        }),
      ],
    });
    const target = session.state.combatants.get(goblinId);
    if (target === undefined) throw new Error("Expected the damage target.");
    const state: BattleState = {
      ...session.state,
      combatants: new Map(session.state.combatants).set(goblinId, {
        ...target,
        concentration: {
          effectKind: "spellEffect",
          sourceProcedureRef: battleProcedureExecutionRefForTest(
            "blessing-concentration",
          ),
        },
      }),
    };
    const { subject, fills } = attackThroughDamage(state, goblinId, 8);
    const disposition = requireHole(
      resolveBattleSubject({ state, subject, fills }),
      "attackDamageDisposition",
    );
    const replacement = disposition.choices.find(
      (choice) => choice.kind === "zeroHitPointReplacement",
    );
    if (replacement === undefined)
      throw new Error("Expected Relentless Endurance.");
    const pendingConcentration = resolveBattleSubject({
      state,
      subject,
      fills: [...fills, attackDamageDispositionFill(disposition, replacement)],
    });
    const concentration = requireHole(
      pendingConcentration,
      "concentrationSavingThrow",
    );
    if (pendingConcentration.tag !== "needsHoles")
      throw new Error("Expected pending continuation holes.");
    const afterConcentration = resolveBattleSubject({
      state: pendingConcentration.state,
      subject,
      fills: [
        concentrationSavingThrowFill(concentration, {
          succeeded: true,
          naturalD20: 15,
        }),
      ],
    });
    expect(afterConcentration.tag).toBe("needsHoles");
    const relationship = requireHole(
      afterConcentration,
      "damageRelationshipDecisions",
    );
    if (afterConcentration.tag !== "needsHoles")
      throw new Error("Expected pending continuation holes.");
    const receiptPending = resolveBattleSubject({
      state: afterConcentration.state,
      subject,
      fills: [enemyAnswer(relationship)],
    });
    if (receiptPending.tag !== "needsHoles")
      throw new Error("Expected pending continuation holes.");
    const receipt = requireHole(receiptPending, "temporaryHitPointChoice");
    expect(receipt).toMatchObject({
      recipientId: fighterId,
      existingTemporaryHitPoints: 8,
      grantedTemporaryHitPoints: 6,
    });
    expect(receiptPending.state.combatants.get(goblinId)?.hp).toBe(3);
    expect(receiptPending.state.combatants.get(fighterId)?.tempHp).toBe(8);
    const complete = () =>
      resolveBattleSubject({
        state: receiptPending.state,
        subject,
        fills: [
          {
            kind: "temporaryHitPointChoice",
            holeId: receipt.holeId,
            value: "replaceWithGranted",
          },
        ],
      });
    const result = requireResolved(complete());
    expect(result.state.combatants.get(goblinId)?.hp).toBe(1);
    expect(result.state.combatants.get(goblinId)?.concentration).not.toBeNull();
    expect(result.state.combatants.get(fighterId)?.tempHp).toBe(6);
    const finalTarget = result.state.combatants.get(goblinId);
    if (finalTarget?.origin.kind !== "character")
      throw new Error("Expected Orc resources.");
    expect(finalTarget.origin.resources).toContainEqual(
      expect.objectContaining({ usesRemaining: 0 }),
    );
    expect(result.state.currentTurnResources.actionResources).toHaveLength(0);
    expect(complete()).toEqual(result);
    expect(state.combatants.get(goblinId)?.hp).toBe(3);
  });

  test("a damage Reaction that removes the zero-HP occurrence offers no receipt", () => {
    const reduction = cuttingWordsDamageOnlyUnit();
    const session = startBattleSessionRight({
      battleId: battleId("blessing-reduced-damage-continuation"),
      combatants: [
        warlock(),
        characterSeed({
          combatantId: goblinId,
          displayName: "Damage responder",
          initiative: 10,
          currentHp: 6,
          maxHp: 12,
          classLevels: [{ className: "bard", level: classLevel(3) }],
          attack: null,
          resources: [cuttingWordsResource({ unit: reduction })],
          characterUnitRefs: [
            {
              unit: reduction,
              supportProfiles: [
                REACTION_ROLL_OR_DAMAGE_REDUCTION_SUPPORT_PROFILE,
              ],
            },
          ],
        }),
      ],
    });
    const { subject, fills } = attackThroughDamage(session.state, goblinId, 8);
    const disposition = requireHole(
      resolveBattleSubject({ state: session.state, subject, fills }),
      "attackDamageDisposition",
    );
    const pending = resolveBattleSubject({
      state: session.state,
      subject,
      fills: [
        ...fills,
        attackDamageDispositionFill(disposition, { kind: "ordinaryDamage" }),
      ],
    });
    if (pending.tag !== "needsHoles")
      throw new Error("Expected pending continuation holes.");
    const interrupt = requireHole(pending, "interruptDecision");
    const frontier = battleFrontierInterruptDecisionForState(pending.state);
    if (frontier === null)
      throw new Error("Expected the damage Reaction window.");
    const choice = reactionModifierChoice(
      frontier.choices,
      String(reduction.id),
      "damageRollReduction",
    );
    const reductionHole = choice.initialHoles[0];
    if (reductionHole === undefined)
      throw new Error("Expected the reduction roll.");
    const answer = interruptDecisionFill(interrupt, {
      kind: "resolve",
      responderId: goblinId,
      choice: {
        kind: "reactionRollOrDamageReduction",
        procedureRef: choice.modifier.procedureRef,
        modifierKind: "damageRollReduction",
        fills: [damageRollFill(reductionHole, 4)],
      },
    });
    const complete = () =>
      resolveBattleInterrupt({ state: pending.state, fill: answer });
    const result = requireResolved(complete());
    expect(result.state.combatants.get(goblinId)?.hp).toBe(2);
    expect(result.state.combatants.get(goblinId)?.reactionAvailable).toBe(
      false,
    );
    expect(result.state.combatants.get(fighterId)?.tempHp).toBe(8);
    expect(result.state.currentTurnResources.actionResources).toHaveLength(0);
    expect(complete()).toEqual(result);
    expect(session.state.combatants.get(goblinId)?.hp).toBe(6);
  });

  test("the additional-attack damageOnly continuation asks and settles its own receipt", () => {
    const session = startBattleSessionRight({
      battleId: battleId("blessing-horde-continuation"),
      combatants: [
        warlock(true),
        statBlockCreatureInit({
          combatantId: goblinId,
          initiative: 10,
          currentHp: 5,
        }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          initiative: 9,
          currentHp: 1,
        }),
      ],
    });
    const state = session.state;
    const { subject, fills } = attackThroughDamage(state, goblinId, 1);
    const decision = requireHole(
      resolveBattleSubject({ state, subject, fills }),
      "unitFeatureDecision",
    );
    const use = unitFeatureDecisionFill(decision, "use");
    const secondTarget = requireHole(
      resolveBattleSubject({ state, subject, fills: [...fills, use] }),
      "targetChoice",
    );
    const target = targetFill(secondTarget, skeletonId, [
      attackTargetSpatialFact(
        fighterId,
        skeletonId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      {
        kind: "hordeBreakerSecondTargetEligible",
        attackerId: fighterId,
        sourceProcedureRef:
          battleProcedureExecutionRefForSpellHoleForTest(secondTarget),
        originalTargetId: goblinId,
        secondTargetId: skeletonId,
      },
    ]);
    const secondRoll = requireHole(
      resolveBattleSubject({ state, subject, fills: [...fills, use, target] }),
      "attackRoll",
    );
    const roll = attackRollFill(secondRoll, { total: 20, naturalD20: 15 });
    const secondDamage = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [...fills, use, target, roll],
      }),
      "rolledDice",
    );
    const throughDamage = [
      ...fills,
      use,
      target,
      roll,
      damageRollFill(secondDamage, 1),
    ];
    const disposition = requireHole(
      resolveBattleSubject({ state, subject, fills: throughDamage }),
      "attackDamageDisposition",
    );
    const throughDisposition = [
      ...throughDamage,
      attackDamageDispositionFill(disposition, { kind: "ordinaryDamage" }),
    ];
    const pending = resolveBattleSubject({
      state,
      subject,
      fills: throughDisposition,
    });
    expect(pending.tag).toBe("needsHoles");
    const relationship = requireHole(pending, "damageRelationshipDecisions");
    const answered = [...throughDisposition, enemyAnswer(relationship)];
    const receiptPending = resolveBattleSubject({
      state,
      subject,
      fills: answered,
    });
    const receipt = requireHole(receiptPending, "temporaryHitPointChoice");
    expect(receipt.existingTemporaryHitPoints).toBe(8);
    expect(receipt.grantedTemporaryHitPoints).toBe(6);
    const complete = () =>
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...answered,
          {
            kind: "temporaryHitPointChoice",
            holeId: receipt.holeId,
            value: "replaceWithGranted",
          },
        ],
      });
    const result = requireResolved(complete());
    expect(result.state.combatants.get(goblinId)?.hp).toBe(4);
    expect(result.state.combatants.get(skeletonId)?.hp).toBe(0);
    expect(result.state.combatants.get(fighterId)?.tempHp).toBe(6);
    expect(
      result.state.currentTurnResources.huntersPreyHordeBreakerUsedThisTurn,
    ).toHaveLength(1);
    expect(
      result.state.currentTurnResources.huntersPreyHordeBreakerUsedThisTurn,
    ).toContainEqual(expect.objectContaining({ attackerId: fighterId }));
    expect(complete()).toEqual(result);
    expect(state.combatants.get(skeletonId)?.hp).toBe(1);
  });
});
