import { finiteConcentrationForTest } from "./finite-concentration.test-support.ts";
// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK.OUTCOME_TRIGGER
import { SpellCombiningKeySchema } from "./procedure-execution/spell-combining-key.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { currentInterruptCheckpoint } from "./battle-reducer/interrupt-execution.ts";
import type {
  BattleHole,
  BattleReadiedSpellTrigger,
  BattleState,
} from "./battle-runtime.test-support.ts";
import type { BattleRuntimeSession } from "./index.ts";
import { proficiencyBonus } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  armorClass,
  attackRollFill,
  battleId,
  battleObjectId,
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
  cantripSpellInvocationRef,
  characterSeed,
  concentrationSavingThrowFill,
  damageAmount,
  damageRollFillWithGroups,
  endTurn,
  expendedLevelOneSlots,
  findAct,
  findHole,
  Hp,
  magicSubject,
  movementFeet,
  objectTargetFill,
  requireCharacterSpellProcedureRefForTest,
  requireCharacterUnitProcedureRefForTest,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  secondWizardId,
  skeletonCreatureInit,
  skeletonId,
  spellRecord,
  startBattleSessionRight,
  targetFill,
  testCharacterD20Statistics,
  unitLibrary,
  wizardId,
  wizardSpellcasting,
  ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE,
} from "./battle-runtime.test-support.ts";

describe("battle runtime: Eldritch Blast", () => {
  test("Eldritch Blast resolves independent creature and object beams for one Magic action", () => {
    const objectId = battleObjectId("eldritch-training-crystal");
    const session = startBattleSessionRight({
      battleId: battleId("battle-eldritch-blast-beams"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Warlock",
          initiative: 20,
          attack: null,
          classLevel: 5,
          spellcasting: wizardSpellcasting({
            cantrips: [spellRecord("eldritch_blast")],
            preparedSpells: [],
          }),
        }),
        skeletonCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    const act = findAct(session, magicSubject("eldritch_blast"));
    const subject = act.subject;
    const targetHoles = act.initialHoles.filter(
      (hole): hole is Extract<BattleHole, { readonly kind: "targetChoice" }> =>
        hole.kind === "targetChoice",
    );
    const objectTargetHoles = act.initialHoles.filter(
      (
        hole,
      ): hole is Extract<BattleHole, { readonly kind: "objectTargetChoice" }> =>
        hole.kind === "objectTargetChoice",
    );
    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: wizardId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        wizardId,
        cantripSpellInvocationRef("eldritch_blast", "spellAttackSequence"),
      ),
      mode: { tag: "cast" },
    });
    expect(targetHoles).toHaveLength(2);
    expect(objectTargetHoles).toHaveLength(2);
    expect(act.initialHoles).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ label: "Spell attack 1 target" }),
        expect.objectContaining({
          label: "Spell attack 1 object target",
        }),
        expect.objectContaining({ label: "Spell attack 2 target" }),
        expect.objectContaining({
          label: "Spell attack 2 object target",
        }),
      ]),
    );

    const beamOneTarget = targetFill(targetHoles[0]!, skeletonId);
    const beamTwoTarget = objectTargetFill({
      hole: objectTargetHoles[1]!,
      objectId,
      rangeFeet: movementFeet(120),
      distanceFeet: movementFeet(30),
      armorClass: armorClass(13),
      damageDisposition: { kind: "hitPoints", hitPoints: Hp(5) },
    });
    expect(targetHoles[0]?.spellTargetSpatialFactRequest).toMatchObject({
      requiresEnemyProximityQualification: true,
    });
    expect(
      objectTargetHoles[1]?.spellObjectTargetSpatialFactRequest,
    ).toMatchObject({ requiresEnemyProximityQualification: true });
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          {
            ...beamOneTarget,
            spatialFacts: (beamOneTarget.spatialFacts ?? []).filter(
              (fact) => fact.kind !== "rangedAttackEnemyProximity",
            ),
          },
        ],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          {
            ...beamTwoTarget,
            spatialFacts: (beamTwoTarget.spatialFacts ?? []).filter(
              (fact) => fact.kind !== "rangedAttackEnemyProximity",
            ),
          },
        ],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    const firstAttackRoll = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [beamOneTarget, beamTwoTarget],
      }),
      "attackRoll",
    );
    expect(firstAttackRoll).toMatchObject({
      label: "Spell attack 1 spell attack roll",
    });
    const firstDamage = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          beamOneTarget,
          beamTwoTarget,
          attackRollFill(firstAttackRoll, { total: 18, naturalD20: 12 }),
        ],
      }),
      "rolledDice",
    );
    expect(firstDamage).toMatchObject({
      label: "Spell attack 1 damage (1d10-force)",
    });
    const secondAttackRoll = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          beamOneTarget,
          beamTwoTarget,
          attackRollFill(firstAttackRoll, { total: 18, naturalD20: 12 }),
          damageRollFillWithGroups(firstDamage, [[6]]),
        ],
      }),
      "attackRoll",
    );
    expect(secondAttackRoll).toMatchObject({
      label: "Spell attack 2 spell attack roll",
    });
    const secondDamage = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          beamOneTarget,
          beamTwoTarget,
          attackRollFill(firstAttackRoll, { total: 18, naturalD20: 12 }),
          damageRollFillWithGroups(firstDamage, [[6]]),
          attackRollFill(secondAttackRoll, { total: 18, naturalD20: 12 }),
        ],
      }),
      "rolledDice",
    );
    expect(secondDamage).toMatchObject({
      label: "Spell attack 2 damage (1d10-force)",
    });

    const result = resolveBattleSubject({
      state,
      subject,
      fills: [
        beamOneTarget,
        beamTwoTarget,
        attackRollFill(firstAttackRoll, { total: 18, naturalD20: 12 }),
        damageRollFillWithGroups(firstDamage, [[6]]),
        attackRollFill(secondAttackRoll, { total: 18, naturalD20: 12 }),
        damageRollFillWithGroups(secondDamage, [[4]]),
      ],
    });

    expect(result).toMatchObject({
      tag: "resolved",
      objectDamages: [
        {
          kind: "hitPoints",
          objectId,
          components: [{ damageType: "force", rolledDamage: damageAmount(4) }],
          rolledDamage: damageAmount(4),
          damageAfterImmunities: damageAmount(4),
          effectiveDamage: damageAmount(4),
          priorHitPoints: Hp(5),
          nextHitPoints: Hp(1),
          destroyed: false,
        },
      ],
      snapshot: {
        combatants: [
          { combatantId: wizardId, hp: 12 },
          { combatantId: skeletonId, hp: 7 },
        ],
        turn: { actionResources: [] },
      },
    });
    expect(expendedLevelOneSlots(requireResolved(result), wizardId)).toBe(0);
  });

  test("Eldritch Blast beams can target the same creature and miss independently", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-eldritch-blast-same-target-miss"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Warlock",
          initiative: 20,
          attack: null,
          classLevel: 5,
          spellcasting: wizardSpellcasting({
            cantrips: [spellRecord("eldritch_blast")],
            preparedSpells: [],
          }),
        }),
        skeletonCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    const act = findAct(session, magicSubject("eldritch_blast"));
    const subject = act.subject;
    const targetHoles = act.initialHoles.filter(
      (hole): hole is Extract<BattleHole, { readonly kind: "targetChoice" }> =>
        hole.kind === "targetChoice",
    );
    const beamOneTarget = targetFill(targetHoles[0]!, skeletonId);
    const beamTwoTarget = targetFill(targetHoles[1]!, skeletonId);
    const firstAttackRoll = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [beamOneTarget, beamTwoTarget],
      }),
      "attackRoll",
    );
    const firstDamage = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          beamOneTarget,
          beamTwoTarget,
          attackRollFill(firstAttackRoll, { total: 18, naturalD20: 12 }),
        ],
      }),
      "rolledDice",
    );
    const secondAttackRoll = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          beamOneTarget,
          beamTwoTarget,
          attackRollFill(firstAttackRoll, { total: 18, naturalD20: 12 }),
          damageRollFillWithGroups(firstDamage, [[6]]),
        ],
      }),
      "attackRoll",
    );
    const result = resolveBattleSubject({
      state,
      subject,
      fills: [
        beamOneTarget,
        beamTwoTarget,
        attackRollFill(firstAttackRoll, { total: 18, naturalD20: 12 }),
        damageRollFillWithGroups(firstDamage, [[6]]),
        attackRollFill(secondAttackRoll, { total: 1, naturalD20: 1 }),
      ],
    });

    expect(result).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          { combatantId: wizardId, hp: 12 },
          { combatantId: skeletonId, hp: 7 },
        ],
        turn: { actionResources: [] },
      },
    });
    expect("objectDamages" in requireResolved(result)).toBe(false);
  });

  test("Eldritch Blast low-level reduction fixture keeps same-target damage lifecycle holes independent", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-eldritch-blast-same-target-lifecycle"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Warlock",
          initiative: 20,
          attack: null,
          classLevel: 5,
          spellcasting: wizardSpellcasting({
            cantrips: [spellRecord("eldritch_blast")],
            preparedSpells: [],
          }),
        }),
        characterSeed({
          combatantId: skeletonId,
          displayName: "Concentrating Target",
          initiative: 10,
          attack: null,
        }),
      ],
    });
    const baseState = session.state;
    const target = baseState.combatants.get(skeletonId)!;
    const source = baseState.combatants.get(wizardId)!;
    const reductionProcedureRef = battleProcedureExecutionRefForTest(
      "synthetic-low-level-eldritch-blast-reduction",
    );
    const concentratingState = {
      ...baseState,
      combatants: new Map(baseState.combatants)
        .set(wizardId, {
          ...source,
          concentration: {
            sourceProcedureRef: reductionProcedureRef,
            effectKind: "spellEffect",
          },
        })
        .set(skeletonId, {
          ...target,
          concentration: {
            sourceProcedureRef: battleProcedureExecutionRefForTest(
              "synthetic-low-level-target-concentration",
            ),
            effectKind: "readiedSpell",
          },
        }),
    } satisfies BattleState;
    const state = battleStateWithAllocatedEffectForTest({
      state: concentratingState,
      ownerId: skeletonId,
      effect: {
        kind: "spellDamageReduction",
        sourceProcedureRef: reductionProcedureRef,
        sourceCombatantId: wizardId,
        damageType: "force",
        amount: { dice: 1, dieSize: 4 },
        usedThisTurn: false,
        expiresAt: finiteConcentrationForTest(wizardId, {
          unit: "minute",
          amount: 1,
        }),
      },
    });
    const act = findAct(
      battleRuntimeSessionForTest({ ...session, state }),
      magicSubject("eldritch_blast"),
    );
    const subject = act.subject;
    const targetHoles = act.initialHoles.filter(
      (hole): hole is Extract<BattleHole, { readonly kind: "targetChoice" }> =>
        hole.kind === "targetChoice",
    );
    const beamOneTarget = targetFill(targetHoles[0]!, skeletonId);
    const beamTwoTarget = targetFill(targetHoles[1]!, skeletonId);
    const firstAttack = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [beamOneTarget, beamTwoTarget],
      }),
      "attackRoll",
    );
    const firstDamage = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          beamOneTarget,
          beamTwoTarget,
          attackRollFill(firstAttack, { total: 18, naturalD20: 12 }),
        ],
      }),
      "rolledDice",
    );
    const firstReduction = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          beamOneTarget,
          beamTwoTarget,
          attackRollFill(firstAttack, { total: 18, naturalD20: 12 }),
          damageRollFillWithGroups(firstDamage, [[6]]),
        ],
      }),
      "rolledDice",
    );
    expect(firstReduction).toMatchObject({
      label: "Spell attack 1 damage reduction",
    });
    const firstConcentration = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          beamOneTarget,
          beamTwoTarget,
          attackRollFill(firstAttack, { total: 18, naturalD20: 12 }),
          damageRollFillWithGroups(firstDamage, [[6]]),
          damageRollFillWithGroups(firstReduction, [[2]]),
        ],
      }),
      "concentrationSavingThrow",
    );
    const secondAttack = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          beamOneTarget,
          beamTwoTarget,
          attackRollFill(firstAttack, { total: 18, naturalD20: 12 }),
          damageRollFillWithGroups(firstDamage, [[6]]),
          damageRollFillWithGroups(firstReduction, [[2]]),
          concentrationSavingThrowFill(firstConcentration, true),
        ],
      }),
      "attackRoll",
    );
    const secondDamage = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          beamOneTarget,
          beamTwoTarget,
          attackRollFill(firstAttack, { total: 18, naturalD20: 12 }),
          damageRollFillWithGroups(firstDamage, [[6]]),
          damageRollFillWithGroups(firstReduction, [[2]]),
          concentrationSavingThrowFill(firstConcentration, true),
          attackRollFill(secondAttack, { total: 18, naturalD20: 12 }),
        ],
      }),
      "rolledDice",
    );
    const secondConcentration = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          beamOneTarget,
          beamTwoTarget,
          attackRollFill(firstAttack, { total: 18, naturalD20: 12 }),
          damageRollFillWithGroups(firstDamage, [[6]]),
          damageRollFillWithGroups(firstReduction, [[2]]),
          concentrationSavingThrowFill(firstConcentration, true),
          attackRollFill(secondAttack, { total: 18, naturalD20: 12 }),
          damageRollFillWithGroups(secondDamage, [[4]]),
        ],
      }),
      "concentrationSavingThrow",
    );
    expect(secondConcentration.holeId).not.toBe(firstConcentration.holeId);

    const result = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          beamOneTarget,
          beamTwoTarget,
          attackRollFill(firstAttack, { total: 18, naturalD20: 12 }),
          damageRollFillWithGroups(firstDamage, [[6]]),
          damageRollFillWithGroups(firstReduction, [[2]]),
          concentrationSavingThrowFill(firstConcentration, true),
          attackRollFill(secondAttack, { total: 18, naturalD20: 12 }),
          damageRollFillWithGroups(secondDamage, [[4]]),
          concentrationSavingThrowFill(secondConcentration, true),
        ],
      }),
    );
    const damagedTarget = result.state.combatants.get(skeletonId);
    expect(damagedTarget).toMatchObject({
      hp: Hp(4),
      concentration: {
        sourceProcedureRef: expect.any(String),
        effectKind: "readiedSpell",
      },
    });
    expect(
      damagedTarget?.activeEffects.find(
        (effect) => effect.kind === "spellDamageReduction",
      ),
    ).toMatchObject({ usedThisTurn: true });
  });

  test("low-level injected spell-effect identity: Eldritch Blast zero-HP damage tears down concentration before the next beam", () => {
    // This reducer interaction fixture injects a coherent concentrating effect;
    // it does not represent that effect as having been admitted by a spell cast.
    const concentratingProcedureRef = battleProcedureExecutionRefForTest(
      "synthetic_concentrating_armor",
    );
    const session = startBattleSessionRight({
      battleId: battleId("battle-eldritch-blast-zero-hp-teardown-route"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Warlock",
          initiative: 20,
          attack: null,
          classLevels: [{ className: "warlock", level: 5 }],
          d20Statistics: testCharacterD20Statistics({ cha: 16 }),
          spellcasting: {
            ...wizardSpellcasting({
              cantrips: [spellRecord("eldritch_blast")],
              preparedSpells: [],
              spellSlots: [{ spellLevel: 3, count: 2 }],
            }),
            spellcastingSource: {
              tag: "classSpellcasting",
              className: "warlock",
              abilityModifier: 3,
            },
            proficiencyBonus: proficiencyBonus(3),
          },
        }),
        characterSeed({
          combatantId: skeletonId,
          displayName: "Concentrating Target",
          initiative: 10,
          attack: null,
          currentHp: 4,
          maxHp: 12,
        }),
        characterSeed({
          combatantId: secondWizardId,
          displayName: "Protected Target",
          initiative: 8,
          attack: null,
        }),
      ],
    });
    const concentratingTarget = session.state.combatants.get(skeletonId);
    const protectedTarget = session.state.combatants.get(secondWizardId);
    if (concentratingTarget === undefined || protectedTarget === undefined) {
      throw new Error("Expected both teardown-route targets.");
    }
    const concentratingState = {
      ...session.state,
      combatants: new Map(session.state.combatants).set(skeletonId, {
        ...concentratingTarget,
        concentration: {
          sourceProcedureRef: concentratingProcedureRef,
          effectKind: "spellEffect" as const,
        },
      }),
    } satisfies BattleState;
    const state = battleStateWithAllocatedEffectForTest({
      state: concentratingState,
      ownerId: secondWizardId,
      effect: {
        kind: "spellArmorClassBonus",
        spellCombiningKey: SpellCombiningKeySchema.make("shield_of_faith"),
        sourceProcedureRef: concentratingProcedureRef,
        sourceCombatantId: skeletonId,
        bonus: 2,
        negatesRepeatedDamageAllocation: false,
        expiresAt: finiteConcentrationForTest(skeletonId, {
          unit: "minute",
          amount: 10,
        }),
      },
    });
    const act = findAct(
      battleRuntimeSessionForTest({ ...session, state }),
      magicSubject("eldritch_blast"),
    );
    const targetHoles = act.initialHoles.filter(
      (hole): hole is Extract<BattleHole, { readonly kind: "targetChoice" }> =>
        hole.kind === "targetChoice",
    );
    const firstTargetHole = targetHoles.find(
      (hole) => hole.label === "Spell attack 1 target",
    );
    const secondTargetHole = targetHoles.find(
      (hole) => hole.label === "Spell attack 2 target",
    );
    if (firstTargetHole === undefined || secondTargetHole === undefined) {
      throw new Error("Expected two Eldritch Blast creature-target holes.");
    }
    const targetFills = [
      targetFill(firstTargetHole, skeletonId),
      targetFill(secondTargetHole, secondWizardId),
    ] as const;
    const firstAttack = requireHole(
      resolveBattleSubject({ state, subject: act.subject, fills: targetFills }),
      "attackRoll",
    );
    const firstAttackFill = attackRollFill(firstAttack, {
      total: 18,
      naturalD20: 12,
    });
    const firstDamage = requireHole(
      resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [...targetFills, firstAttackFill],
      }),
      "rolledDice",
    );
    const firstDamageFill = damageRollFillWithGroups(firstDamage, [[4]]);
    const concentration = requireHole(
      resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [...targetFills, firstAttackFill, firstDamageFill],
      }),
      "concentrationSavingThrow",
    );
    const nextBeam = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        ...targetFills,
        firstAttackFill,
        firstDamageFill,
        concentrationSavingThrowFill(concentration, true),
      ],
    });

    expect(
      nextBeam.routeEvents?.filter(
        (event) =>
          "subject" in event &&
          event.subject === "zeroHitPointSpellEffectTeardown",
      ),
    ).toEqual([
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "zeroHitPointSpellEffectTeardown",
        holes: [],
        owner: "battleConditionLifecycle",
      },
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "zeroHitPointSpellEffectTeardown",
        holes: [],
        owner: "battleConcentration",
      },
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "zeroHitPointSpellEffectTeardown",
        holes: [],
        owner: "battleActiveEffect",
      },
    ]);
    expect(requireHole(nextBeam, "attackRoll")).toMatchObject({
      label: "Spell attack 2 spell attack roll",
    });
  });

  test("Eldritch Blast beam count scales at levels 1, 5, 11, and 17", () => {
    const cases = [
      [1, 1],
      [5, 2],
      [11, 3],
      [17, 4],
    ] as const;

    for (const [classLevel, beamCount] of cases) {
      const session = startBattleSessionRight({
        battleId: battleId(`battle-eldritch-blast-level-${classLevel}`),
        combatants: [
          characterSeed({
            combatantId: wizardId,
            displayName: "Warlock",
            initiative: 20,
            attack: null,
            classLevel,
            spellcasting: wizardSpellcasting({
              cantrips: [spellRecord("eldritch_blast")],
              preparedSpells: [],
            }),
          }),
          skeletonCreatureInit({ initiative: 10 }),
        ],
      });
      const holes = findAct(
        session,
        magicSubject("eldritch_blast"),
      ).initialHoles;
      expect(holes.filter((hole) => hole.kind === "targetChoice")).toHaveLength(
        beamCount,
      );
      expect(
        holes.filter((hole) => hole.kind === "objectTargetChoice"),
      ).toHaveLength(beamCount);
    }
  });

  test("Eldritch Blast low-level fixtures expose Concentration, reduction, and zero-HP lifecycle holes", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-eldritch-blast-concentration"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Warlock",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [spellRecord("eldritch_blast")],
            preparedSpells: [],
          }),
        }),
        characterSeed({
          combatantId: skeletonId,
          displayName: "Concentrating Target",
          initiative: 10,
          attack: null,
        }),
      ],
    });
    const concentrationState = session.state;
    const concentratingTarget = concentrationState.combatants.get(skeletonId)!;
    const state = {
      ...concentrationState,
      combatants: new Map(concentrationState.combatants).set(skeletonId, {
        ...concentratingTarget,
        concentration: {
          sourceProcedureRef: battleProcedureExecutionRefForTest(
            String("test_concentration"),
          ),
          effectKind: "readiedSpell",
        },
      }),
    } satisfies BattleState;
    const act = findAct(
      battleRuntimeSessionForTest({ ...session, state }),
      magicSubject("eldritch_blast"),
    );
    const subject = act.subject;
    const target = findHole(act.initialHoles, "targetChoice");
    const attack = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [targetFill(target, skeletonId)],
      }),
      "attackRoll",
    );
    const damage = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          targetFill(target, skeletonId),
          attackRollFill(attack, { total: 18, naturalD20: 12 }),
        ],
      }),
      "rolledDice",
    );
    const concentration = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          targetFill(target, skeletonId),
          attackRollFill(attack, { total: 18, naturalD20: 12 }),
          damageRollFillWithGroups(damage, [[4]]),
        ],
      }),
      "concentrationSavingThrow",
    );
    expect(concentration).toMatchObject({ combatantId: skeletonId, dc: 10 });
    const failedConcentration = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          targetFill(target, skeletonId),
          attackRollFill(attack, { total: 18, naturalD20: 12 }),
          damageRollFillWithGroups(damage, [[4]]),
          concentrationSavingThrowFill(concentration, false),
        ],
      }),
    );
    expect(failedConcentration.state.combatants.get(skeletonId)).toMatchObject({
      hp: Hp(8),
      concentration: null,
    });

    const reductionTarget = state.combatants.get(skeletonId)!;
    const reductionSource = state.combatants.get(wizardId)!;
    const reductionProcedureRef = battleProcedureExecutionRefForTest(
      "synthetic-low-level-eldritch-blast-reduction",
    );
    const concentratingReductionState = {
      ...state,
      combatants: new Map(state.combatants)
        .set(wizardId, {
          ...reductionSource,
          concentration: {
            sourceProcedureRef: reductionProcedureRef,
            effectKind: "spellEffect",
          },
        })
        .set(skeletonId, { ...reductionTarget, concentration: null }),
    } satisfies BattleState;
    const reductionState = battleStateWithAllocatedEffectForTest({
      state: concentratingReductionState,
      ownerId: skeletonId,
      effect: {
        kind: "spellDamageReduction",
        sourceProcedureRef: reductionProcedureRef,
        sourceCombatantId: wizardId,
        damageType: "force",
        amount: { dice: 1, dieSize: 4 },
        usedThisTurn: false,
        expiresAt: finiteConcentrationForTest(wizardId, {
          unit: "minute",
          amount: 1,
        }),
      },
    });
    const reduction = requireHole(
      resolveBattleSubject({
        state: reductionState,
        subject,
        fills: [
          targetFill(target, skeletonId),
          attackRollFill(attack, { total: 18, naturalD20: 12 }),
          damageRollFillWithGroups(damage, [[4]]),
        ],
      }),
      "rolledDice",
    );
    expect(reduction).toMatchObject({
      label: "Spell attack 1 damage reduction",
    });
    const reduced = requireResolved(
      resolveBattleSubject({
        state: reductionState,
        subject,
        fills: [
          targetFill(target, skeletonId),
          attackRollFill(attack, { total: 18, naturalD20: 12 }),
          damageRollFillWithGroups(damage, [[4]]),
          damageRollFillWithGroups(reduction, [[3]]),
        ],
      }),
    );
    expect(reduced.state.combatants.get(skeletonId)?.hp).toBe(Hp(11));

    const relentlessEndurance = unitLibrary.requireUnit(
      "orc_relentless_endurance",
    );
    const zeroHpSession = startBattleSessionRight({
      battleId: battleId("battle-eldritch-blast-zero-hp"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Warlock",
          initiative: 20,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [spellRecord("eldritch_blast")],
            preparedSpells: [],
          }),
        }),
        characterSeed({
          combatantId: skeletonId,
          displayName: "Fragile Target",
          initiative: 10,
          attack: null,
          currentHp: 4,
          maxHp: 12,
          resources: [{ unit: relentlessEndurance }],
          characterUnitRefs: [
            {
              unit: unitLibrary.requireUnit("orc_relentless_endurance"),
              supportProfiles: [ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE],
            },
          ],
        }),
      ],
    });
    const zeroHpState = zeroHpSession.state;
    const zeroHpAct = findAct(zeroHpSession, magicSubject("eldritch_blast"));
    const zeroHpSubject = zeroHpAct.subject;
    const zeroTarget = findHole(zeroHpAct.initialHoles, "targetChoice");
    const zeroAttack = requireHole(
      resolveBattleSubject({
        state: zeroHpState,
        subject: zeroHpSubject,
        fills: [targetFill(zeroTarget, skeletonId)],
      }),
      "attackRoll",
    );
    const zeroDamage = requireHole(
      resolveBattleSubject({
        state: zeroHpState,
        subject: zeroHpSubject,
        fills: [
          targetFill(zeroTarget, skeletonId),
          attackRollFill(zeroAttack, { total: 18, naturalD20: 12 }),
        ],
      }),
      "rolledDice",
    );
    const disposition = requireHole(
      resolveBattleSubject({
        state: zeroHpState,
        subject: zeroHpSubject,
        fills: [
          targetFill(zeroTarget, skeletonId),
          attackRollFill(zeroAttack, { total: 18, naturalD20: 12 }),
          damageRollFillWithGroups(zeroDamage, [[4]]),
        ],
      }),
      "attackDamageDisposition",
    );
    expect(disposition).toMatchObject({
      targetId: skeletonId,
      choices: expect.arrayContaining([
        { kind: "ordinaryDamage" },
        {
          kind: "zeroHitPointReplacement",
          procedureRef: requireCharacterUnitProcedureRefForTest(
            zeroHpSession,
            skeletonId,
            "orc_relentless_endurance",
          ),
        },
      ]),
    });
  });

  test("Eldritch Blast beams open attack-hit and after-damage reaction windows", () => {
    const subjectSelector = magicSubject("eldritch_blast");
    const warlockTurnWithReadiedRay = (
      trigger: BattleReadiedSpellTrigger,
    ): BattleRuntimeSession => {
      const session = startBattleSessionRight({
        battleId: battleId(`battle-eldritch-blast-readied-${trigger}`),
        combatants: [
          characterSeed({
            combatantId: secondWizardId,
            displayName: "Second Wizard",
            initiative: 30,
            attack: null,
            spellcasting: wizardSpellcasting(),
          }),
          characterSeed({
            combatantId: wizardId,
            displayName: "Warlock",
            initiative: 20,
            attack: null,
            spellcasting: wizardSpellcasting({
              cantrips: [spellRecord("eldritch_blast")],
              preparedSpells: [],
            }),
          }),
          skeletonCreatureInit({ initiative: 10 }),
        ],
      });
      const readied = resolveBattleSubject({
        state: session.state,
        subject: {
          tag: "actionSpell",
          actorId: secondWizardId,
          procedureRef: requireCharacterSpellProcedureRefForTest(
            session,
            secondWizardId,
            cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
          ),
          mode: { tag: "ready", trigger },
        },
        fills: [],
      });
      if (readied.tag !== "resolved") {
        throw new Error(`Expected resolved Ready Spell, got ${readied.tag}.`);
      }
      const next = endTurn({ state: readied.state, actorId: secondWizardId });
      if (next.tag !== "resolved") {
        throw new Error(`Expected resolved End Turn, got ${next.tag}.`);
      }
      return battleRuntimeSessionForTest({ ...session, state: next.state });
    };
    const attackHitSession = warlockTurnWithReadiedRay("attackHit");
    const attackHitState = attackHitSession.state;
    const attackHitSubject = findAct(attackHitSession, subjectSelector).subject;
    const attackHitTarget = findHole(
      findAct(attackHitState, attackHitSubject).initialHoles,
      "targetChoice",
    );
    const attackHitRoll = requireHole(
      resolveBattleSubject({
        state: attackHitState,
        subject: attackHitSubject,
        fills: [targetFill(attackHitTarget, skeletonId)],
      }),
      "attackRoll",
    );
    const attackHitWindow = resolveBattleSubject({
      state: attackHitState,
      subject: attackHitSubject,
      fills: [
        targetFill(attackHitTarget, skeletonId),
        attackRollFill(attackHitRoll, { total: 18, naturalD20: 12 }),
      ],
    });
    expect(attackHitWindow).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "interruptDecision",
        decisionHole: { kind: "interruptDecision", trigger: "attackHit" },
      },
    });
    // The window reads the hit as a spell's attack, which no source facet,
    // weapon facet or ability filter names.
    if (attackHitWindow.tag !== "needsHoles") {
      throw new Error("Expected the spell attack's hit to open a window.");
    }
    expect(currentInterruptCheckpoint(attackHitWindow.state)).toMatchObject({
      trigger: "attackHit",
      attackOutcomeFacts: {
        attackSource: "spellAttack",
        grantedBy: "spell",
        attackRange: "ranged",
        target: "creature",
        attackAbility: "spellcasting",
        turn: "attackersTurn",
      },
    });

    const afterDamageSession = warlockTurnWithReadiedRay("afterDamage");
    const afterDamageState = afterDamageSession.state;
    const afterDamageSubject = findAct(
      afterDamageSession,
      subjectSelector,
    ).subject;
    const afterDamageTarget = findHole(
      findAct(afterDamageState, afterDamageSubject).initialHoles,
      "targetChoice",
    );
    const afterDamageRoll = requireHole(
      resolveBattleSubject({
        state: afterDamageState,
        subject: afterDamageSubject,
        fills: [targetFill(afterDamageTarget, skeletonId)],
      }),
      "attackRoll",
    );
    const afterDamageRollFill = attackRollFill(afterDamageRoll, {
      total: 18,
      naturalD20: 12,
    });
    const afterDamageDamage = requireHole(
      resolveBattleSubject({
        state: afterDamageState,
        subject: afterDamageSubject,
        fills: [targetFill(afterDamageTarget, skeletonId), afterDamageRollFill],
      }),
      "rolledDice",
    );
    expect(
      resolveBattleSubject({
        state: afterDamageState,
        subject: afterDamageSubject,
        fills: [
          targetFill(afterDamageTarget, skeletonId),
          afterDamageRollFill,
          damageRollFillWithGroups(afterDamageDamage, [[4]]),
        ],
      }),
    ).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "interruptDecision",
        decisionHole: { kind: "interruptDecision", trigger: "afterDamage" },
      },
    });
  });
});
