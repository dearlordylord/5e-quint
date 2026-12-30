import { admittedSpellActs } from "./battle-reducer/spells-profiles.ts";
import { characterExecutionWithSpellInvocations } from "./character-execution-admission.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { battleEffectExecutionRefForTest } from "./battle-runtime.test-support.ts";
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-MISSING-FLAMING-SPHERE flaming_sphere
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-flaming-sphere-hazard-ram
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.FLAMING_SPHERE_HAZARD_LIFECYCLE
// KERNEL-COVERAGE: parity-witness BATTLE.DAMAGE.SPELL_SAVE_ATTACK_BRANCHES
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { describe, expect, test } from "vitest";
import { POINT_IN_PLAIN_VIEW } from "./call-lightning.test-support.ts";
import {
  damageRollFillWithGroups,
  interruptDecisionFill,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  readyTargetRayOfFrost,
  spellBattle,
  spellBattleWithTargetRayOfFrost,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  flamingSphereAreaFill,
  flamingSphereEndTurnAct,
  flamingSphereRamAct,
  flamingSphereRamMovementFill,
  flamingSphereRepositionAct,
  flamingSphereRepositionMovementFill,
  singleTargetSavingThrowOutcomeFill,
  spellAct,
  spellHoleInvocation,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  decodeSpellRecordForTest,
  spellRecord,
} from "./unit-profile-admission-spell-record.test-support.ts";
import {
  abilityModifier,
  assertBattleSnapshotCodecRoundTripForTest,
  battleAreaId,
  breakBattleConcentration,
  cantripSpellInvocationRef,
  discoverBattleActs,
  elapsedTimeTicks,
  endTurn,
  Hp,
  inspectRegisteredSpellMechanicsForTest,
  movementFeet,
  proficiencyBonus,
  resolveBattleInterrupt,
  resolveBattleSubject,
  sameBattleSubject,
  spellSlotInvocationRef,
} from "./unit-profile-admission.test-support.ts";
import {
  flamingSphereAreaId,
  flamingSphereUnitId,
  rayOfFrostUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import type { BattleActiveEffect, BattleFill } from "./index.ts";
import {
  battleFrontierInterruptDecisionForState,
  battleProcedureExecutionRefForTest,
  requireCharacterSpellProcedureRefForTest,
} from "./battle-runtime.test-support.ts";
import { boundPersistentAreaSaveDamageEffect } from "./battle-reducer/persistent-area-save-damage-binding.ts";

describe("L12G deterministic Flaming Sphere admission", () => {
  test("admission correlates the selected area hole structurally instead of recognizing its authored spelling", () => {
    const spell = spellRecord(flamingSphereUnitId);
    if (
      spell.mechanics.family !== "ongoing_effect" ||
      spell.mechanics.attachment.kind !== "hole"
    ) {
      throw new Error("Expected a hole-attached ongoing spell fixture.");
    }
    const renamedHoleId = "synthetic_collision_area";
    const renamed = decodeSpellRecordForTest({
      ...spell,
      mechanics: {
        ...spell.mechanics,
        attachment: {
          ...spell.mechanics.attachment,
          holeId: renamedHoleId,
        },
        operations: spell.mechanics.operations.map((operation) => ({
          ...operation,
          effect:
            operation.effect.kind === "save_gate" &&
            operation.effect.attachment?.kind === "hole"
              ? {
                  ...operation.effect,
                  attachment: {
                    ...operation.effect.attachment,
                    holeId: renamedHoleId,
                  },
                }
              : operation.effect,
        })),
      },
    });
    const session = spellBattle({
      preparedSpells: [renamed],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });

    expect(
      discoverBattleActs(session).some((candidate) => {
        const invocation = battleActSpellPresentation(candidate)?.invocation;
        return (
          invocation?.spellId === flamingSphereUnitId &&
          invocation.procedure === "persistentAreaSaveDamage"
        );
      }),
    ).toBe(true);
  });

  test("admission rejects a selected area hole that differs from the save effects' area reference", () => {
    const spell = spellRecord(flamingSphereUnitId);
    if (
      spell.mechanics.family !== "ongoing_effect" ||
      spell.mechanics.attachment.kind !== "hole"
    ) {
      throw new Error("Expected a hole-attached ongoing spell fixture.");
    }
    const mismatched = decodeSpellRecordForTest({
      ...spell,
      mechanics: {
        ...spell.mechanics,
        attachment: {
          ...spell.mechanics.attachment,
          holeId: "synthetic_unrelated_area",
        },
      },
    });
    expect(inspectRegisteredSpellMechanicsForTest(mismatched).tag).toBe(
      "rejected",
    );
  });

  test("flaming sphere is admitted as a movable fire Sphere hazard", () => {
    const spell = spellRecord(flamingSphereUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [
        { spellLevel: 2, count: 1 },
        { spellLevel: 3, count: 1 },
      ],
    });
    const secondLevelAct = spellAct({
      session,
      spellId: flamingSphereUnitId,
      slotLevel: 2,
    });
    const thirdLevelAct = spellAct({
      session,
      spellId: flamingSphereUnitId,
      slotLevel: 3,
    });

    expect({
      ...secondLevelAct.subject,
      invocation: battleActSpellPresentation(secondLevelAct)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        spellCasterId,
        spellSlotInvocationRef(
          flamingSphereUnitId,
          2,
          "persistentAreaSaveDamage",
        ),
      ),
      mode: { tag: "cast" },
    });
    const area = requireHole(secondLevelAct.initialHoles, "spellAreaChoice");
    expect(area).toEqual(
      expect.objectContaining({
        label: "Spell area",
        area: {
          kind: "pointOriginSphereDiameter",
          diameterFeet: movementFeet(5),
        },
      }),
    );
    expect(spellHoleInvocation(session, [area])).toEqual(
      expect.objectContaining({
        procedure: "persistentAreaSaveDamage",
        resource: { tag: "spellSlot", slotPool: "spellcasting", slotLevel: 2 },
        ability: "dex",
        dc: { kind: "caster_spell_save_dc" },
        targeting: {
          kind: "pointOriginSphereDiameter",
          diameterFeet: movementFeet(5),
        },
        durationTicks: elapsedTimeTicks(10),
        rangeFeet: movementFeet(60),
        ramMaxMoveFeet: movementFeet(30),
        damage: { expr: { dice: 2, dieSize: 6 }, damageType: "fire" },
      }),
    );
    expect(spellHoleInvocation(session, thirdLevelAct.initialHoles)).toEqual(
      expect.objectContaining({
        procedure: "persistentAreaSaveDamage",
        damage: { expr: { dice: 3, dieSize: 6 }, damageType: "fire" },
      }),
    );
  });

  test("cast records the source-owned sphere hazard and rejects replay after slot spend", () => {
    const spell = spellRecord(flamingSphereUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const act = spellAct({
      session,
      spellId: flamingSphereUnitId,
      slotLevel: 2,
    });
    const area = requireHole(act.initialHoles, "spellAreaChoice");

    const resolved = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [flamingSphereAreaFill(area)],
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Flaming Sphere cast to resolve.");
    }
    const caster = requireCombatant(resolved.state, spellCasterId);
    expect(caster.activeEffects).toEqual([
      expect.objectContaining({
        kind: "persistentAreaSaveDamage",
        sourceProcedureRef: expect.any(String),
        sourceCombatantId: spellCasterId,
        areaId: flamingSphereAreaId,
        lifecycle: "collisionReposition",
        expiresAt: {
          kind: "concentration",
          combatantId: spellCasterId,
          durationTicks: elapsedTimeTicks(10),
        },
      }),
    ]);
    const sphere = caster.activeEffects.find(
      (effect) =>
        effect.kind === "persistentAreaSaveDamage" &&
        effect.lifecycle === "collisionReposition",
    );
    if (
      sphere?.kind !== "persistentAreaSaveDamage" ||
      sphere.lifecycle !== "collisionReposition"
    ) {
      throw new Error("Expected the active collision-reposition area effect.");
    }
    expect(boundPersistentAreaSaveDamageEffect(caster, sphere)?.kind).toBe(
      "collisionReposition",
    );
    if (caster.origin.kind !== "character")
      throw new Error("Expected character caster.");
    expect(caster.origin.spellcasting?.spellSlots).toEqual([
      expect.objectContaining({
        slotPool: "spellcasting",
        spellLevel: 2,
        count: 1,
        expended: 1,
      }),
    ]);
    const characterContext = session.context.characters.get(spellCasterId);
    if (characterContext === undefined)
      throw new Error("Expected retained caster presentation source.");
    const admittedAfterPayment = admittedSpellActs(
      caster,
      resolved.state,
      characterContext.spellcastingPresentationSource,
    );
    if (admittedAfterPayment.tag === "rejected")
      throw new Error("Expected paid-state spell admission.");
    expect(
      admittedAfterPayment.invocations.filter(
        (invocation) => invocation.procedure === "persistentAreaSaveDamage",
      ),
    ).toHaveLength(1);
    // Typed on its own line, so that the large invocation types are compared
    // once, outside the object below (TS2859 in the shared workspace program).
    const refreshedInvocations: Parameters<
      typeof characterExecutionWithSpellInvocations
    >[1] = admittedAfterPayment.invocations;
    const refreshedCaster = {
      ...caster,
      origin: {
        ...caster.origin,
        execution: characterExecutionWithSpellInvocations(
          caster.origin.execution,
          refreshedInvocations,
        ),
      },
    };
    // A separate retained-source seam covers admission losing eligible access.
    const unavailableCaster = {
      ...caster,
      origin: {
        ...caster.origin,
        execution: characterExecutionWithSpellInvocations(
          caster.origin.execution,
          [],
        ),
      },
    };
    expect(
      unavailableCaster.origin.execution.procedureBindings.some(
        (binding) =>
          binding.procedureRef === sphere.sourceProcedureRef &&
          binding.procedure.kind === "unavailableSpellInvocation",
      ),
    ).toBe(true);
    expect(
      boundPersistentAreaSaveDamageEffect(unavailableCaster, sphere)?.kind,
    ).toBe("collisionReposition");
    const refreshedState = {
      ...resolved.state,
      combatants: new Map(resolved.state.combatants).set(
        spellCasterId,
        refreshedCaster,
      ),
    };
    const retainedRam = flamingSphereRamAct(
      battleRuntimeSessionForTest({ ...session, state: refreshedState }),
    );
    const retainedResolution = resolveBattleSubject({
      state: refreshedState,
      subject: retainedRam.subject,
      fills: [
        flamingSphereRamMovementFill(
          requireHole(retainedRam.initialHoles, "movableZoneRamMovement"),
        ),
        singleTargetSavingThrowOutcomeFill(
          requireHole(retainedRam.initialHoles, "savingThrowOutcome"),
          spellTargetId,
          true,
        ),
      ],
    });
    const retainedDamage = requireResultHole(retainedResolution, "rolledDice");
    const completedRam = resolveBattleSubject({
      state: refreshedState,
      subject: retainedRam.subject,
      fills: [
        flamingSphereRamMovementFill(
          requireHole(retainedRam.initialHoles, "movableZoneRamMovement"),
        ),
        singleTargetSavingThrowOutcomeFill(
          requireHole(retainedRam.initialHoles, "savingThrowOutcome"),
          spellTargetId,
          true,
        ),
        damageRollFillWithGroups(retainedDamage, [[3, 3]]),
      ],
    });
    expect(completedRam.tag).toBe("resolved");
    const mismatchedDirectedState = {
      kind: sphere.kind,
      lifecycle: "directedReposition",
      effectRef: sphere.effectRef,
      sourceProcedureRef: sphere.sourceProcedureRef,
      sourceCombatantId: sphere.sourceCombatantId,
      castOn: sphere.castOn,
      areaId: sphere.areaId,
      savedThisTurn: [],
      shapeShiftSuppressed: [],
      expiresAt: sphere.expiresAt,
    } as const satisfies BattleActiveEffect;
    expect(
      boundPersistentAreaSaveDamageEffect(caster, mismatchedDirectedState),
    ).toBeUndefined();
    expect(
      resolveBattleSubject({
        state: {
          ...resolved.state,
          currentTurnResources: session.state.currentTurnResources,
        },
        subject: act.subject,
        fills: [flamingSphereAreaFill(area)],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message:
        "Action-time spell act no longer has its required runtime spell resource.",
    });
  });

  test("end-within-5-feet save applies failed-save fire damage before ending the turn", () => {
    const spell = spellRecord(flamingSphereUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      targetHp: 20,
      targetMaxHp: 20,
    });
    const act = spellAct({
      session,
      spellId: flamingSphereUnitId,
      slotLevel: 2,
    });
    const area = requireHole(act.initialHoles, "spellAreaChoice");
    const cast = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [flamingSphereAreaFill(area)],
    });
    if (cast.tag !== "resolved") {
      throw new Error("Expected Flaming Sphere cast to resolve.");
    }
    const targetTurn = endTurn({ state: cast.state, actorId: spellCasterId });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected caster End Turn to resolve.");
    }

    const endWithinFiveFeet = flamingSphereEndTurnAct(
      battleRuntimeSessionForTest({
        ...session,
        state: targetTurn.state,
      }),
    );
    const save = requireHole(
      endWithinFiveFeet.initialHoles,
      "savingThrowOutcome",
    );
    const failedSave = singleTargetSavingThrowOutcomeFill(
      save,
      spellTargetId,
      false,
    );
    const needsDamage = resolveBattleSubject({
      state: targetTurn.state,
      subject: endWithinFiveFeet.subject,
      fills: [failedSave],
    });
    const damage = requireResultHole(needsDamage, "rolledDice");
    const damageFill = damageRollFillWithGroups(damage, [[3, 4]]);
    const resolved = resolveBattleSubject({
      state: targetTurn.state,
      subject: endWithinFiveFeet.subject,
      fills: [failedSave, damageFill],
    });

    expect(resolved).toMatchObject({
      tag: "resolved",
      snapshot: { currentActorId: spellCasterId },
    });
    if (resolved.tag !== "resolved") {
      throw new Error(
        "Expected end-within-5-feet damage to resolve after filling the complete frontier.",
      );
    }
    expect(requireCombatant(resolved.state, spellTargetId).hp).toBe(Hp(13));
    expect(
      resolveBattleSubject({
        state: breakBattleConcentration(targetTurn.state, spellCasterId),
        subject: endWithinFiveFeet.subject,
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message: "Movable zone save is no longer available.",
    });
  });

  test("end-within-5-feet save rejects duplicate target Concentration fills", () => {
    const spell = spellRecord(flamingSphereUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      targetHp: 20,
      targetMaxHp: 20,
    });
    const act = spellAct({
      session,
      spellId: flamingSphereUnitId,
      slotLevel: 2,
    });
    const area = requireHole(act.initialHoles, "spellAreaChoice");
    const cast = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [flamingSphereAreaFill(area)],
    });
    if (cast.tag !== "resolved") {
      throw new Error("Expected Flaming Sphere cast to resolve.");
    }
    const targetTurn = endTurn({ state: cast.state, actorId: spellCasterId });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected caster End Turn to resolve.");
    }
    const target = requireCombatant(targetTurn.state, spellTargetId);
    const stateWithConcentratingTarget = {
      ...targetTurn.state,
      combatants: new Map(targetTurn.state.combatants).set(spellTargetId, {
        ...target,
        concentration: {
          sourceProcedureRef: battleProcedureExecutionRefForTest(
            String(flamingSphereUnitId),
          ),
          effectKind: "spellEffect" as const,
        },
      }),
    };

    const endWithinFiveFeet = flamingSphereEndTurnAct(
      battleRuntimeSessionForTest({
        ...session,
        state: stateWithConcentratingTarget,
      }),
    );
    const save = requireHole(
      endWithinFiveFeet.initialHoles,
      "savingThrowOutcome",
    );
    const failedSave = singleTargetSavingThrowOutcomeFill(
      save,
      spellTargetId,
      false,
    );
    const needsDamage = resolveBattleSubject({
      state: stateWithConcentratingTarget,
      subject: endWithinFiveFeet.subject,
      fills: [failedSave],
    });
    const damage = requireResultHole(needsDamage, "rolledDice");
    const damageFill = damageRollFillWithGroups(damage, [[3, 4]]);
    const needsConcentration = resolveBattleSubject({
      state: stateWithConcentratingTarget,
      subject: endWithinFiveFeet.subject,
      fills: [failedSave, damageFill],
    });
    const concentration = requireResultHole(
      needsConcentration,
      "concentrationSavingThrow",
    );
    const succeededConcentration = {
      kind: "concentrationSavingThrow",
      holeId: concentration.holeId,
      value: { succeeded: true, withoutRoll: true as const },
    } satisfies Extract<
      BattleFill,
      { readonly kind: "concentrationSavingThrow" }
    >;
    const failedConcentration = {
      ...succeededConcentration,
      value: { succeeded: false, withoutRoll: true as const },
    };

    expect(
      resolveBattleSubject({
        state: stateWithConcentratingTarget,
        subject: endWithinFiveFeet.subject,
        fills: [
          failedSave,
          damageFill,
          succeededConcentration,
          failedConcentration,
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Movable zone end-within-5-feet save received duplicate sphere fills.",
    });
  });

  test("reposition spends the caster Bonus Action without save or damage", () => {
    const spell = spellRecord(flamingSphereUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      targetHp: 20,
      targetMaxHp: 20,
    });
    const act = spellAct({
      session,
      spellId: flamingSphereUnitId,
      slotLevel: 2,
    });
    const area = requireHole(act.initialHoles, "spellAreaChoice");
    const cast = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [flamingSphereAreaFill(area)],
    });
    if (cast.tag !== "resolved") {
      throw new Error("Expected Flaming Sphere cast to resolve.");
    }

    const reposition = flamingSphereRepositionAct(
      battleRuntimeSessionForTest({
        ...session,
        state: cast.state,
      }),
    );
    const movement = requireHole(
      reposition.initialHoles,
      "movableZoneRepositionMovement",
    );
    expect(reposition.initialHoles).toEqual([
      expect.objectContaining({
        kind: "movableZoneRepositionMovement",
        movableZone: expect.objectContaining({
          sourceCombatantId: spellCasterId,
          sourceProcedureRef: expect.any(String),
          areaId: flamingSphereAreaId,
          maxMoveFeet: movementFeet(30),
        }),
        requiresTableSpatialFact: true,
      }),
    ]);
    const awaitingReposition = resolveBattleSubject({
      state: cast.state,
      subject: reposition.subject,
      fills: [],
    });
    if (awaitingReposition.tag !== "needsHoles") {
      throw new Error("Expected Flaming Sphere reposition movement.");
    }
    assertBattleSnapshotCodecRoundTripForTest(awaitingReposition.snapshot);
    const resolved = resolveBattleSubject({
      state: cast.state,
      subject: reposition.subject,
      fills: [flamingSphereRepositionMovementFill(movement)],
    });

    expect(resolved).toMatchObject({
      tag: "resolved",
      snapshot: {
        currentActorId: spellCasterId,
        turn: { bonusActionQuotaAvailable: false },
      },
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Flaming Sphere reposition to resolve.");
    }
    expect(requireCombatant(resolved.state, spellTargetId).hp).toBe(Hp(20));
    expect(requireCombatant(resolved.state, spellCasterId).hp).toBe(
      requireCombatant(cast.state, spellCasterId).hp,
    );
    expect(
      resolveBattleSubject({
        state: resolved.state,
        subject: reposition.subject,
        fills: [flamingSphereRepositionMovementFill(movement)],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message: "Movable zone reposition requires an available Bonus Action.",
    });

    const move = flamingSphereRepositionMovementFill(movement);
    expect(
      resolveBattleSubject({
        state: cast.state,
        subject: reposition.subject,
        fills: [
          {
            ...move,
            value: { ...move.value, casterSightFacts: POINT_IN_PLAIN_VIEW },
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "Caster sight facts apply only to an area that moves to a space its caster must see.",
    });

    const concentrationEnded = resolveBattleSubject({
      state: cast.state,
      subject: {
        tag: "runtimeCommand",
        actorId: spellCasterId,
        command: "endConcentration",
      },
      fills: [],
    });
    if (concentrationEnded.tag !== "resolved") {
      throw new Error("Expected Flaming Sphere Concentration to end.");
    }
    expect(
      resolveBattleSubject({
        state: concentrationEnded.state,
        subject: reposition.subject,
        fills: [flamingSphereRepositionMovementFill(movement)],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message: "Movable zone reposition is no longer available.",
    });
  });

  test("ram spends the caster Bonus Action and applies successful-save half damage", () => {
    const spell = spellRecord(flamingSphereUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      targetHp: 20,
      targetMaxHp: 20,
    });
    const act = spellAct({
      session,
      spellId: flamingSphereUnitId,
      slotLevel: 2,
    });
    const area = requireHole(act.initialHoles, "spellAreaChoice");
    const cast = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [flamingSphereAreaFill(area)],
    });
    if (cast.tag !== "resolved") {
      throw new Error("Expected Flaming Sphere cast to resolve.");
    }

    const ram = flamingSphereRamAct(
      battleRuntimeSessionForTest({ ...session, state: cast.state }),
    );
    const movement = requireHole(ram.initialHoles, "movableZoneRamMovement");
    expect(movement).toEqual(
      expect.objectContaining({
        movableZone: expect.objectContaining({
          targetId: spellTargetId,
          sourceCombatantId: spellCasterId,
          sourceProcedureRef: expect.any(String),
          areaId: flamingSphereAreaId,
          maxMoveFeet: movementFeet(30),
        }),
        requiresTableSpatialFact: true,
      }),
    );
    const save = requireHole(ram.initialHoles, "savingThrowOutcome");
    const succeededSave = singleTargetSavingThrowOutcomeFill(
      save,
      spellTargetId,
      true,
    );
    const needsDamage = resolveBattleSubject({
      state: cast.state,
      subject: ram.subject,
      fills: [flamingSphereRamMovementFill(movement), succeededSave],
    });
    const damage = requireResultHole(needsDamage, "rolledDice");
    const resolved = resolveBattleSubject({
      state: cast.state,
      subject: ram.subject,
      fills: [
        flamingSphereRamMovementFill(movement),
        succeededSave,
        damageRollFillWithGroups(damage, [[3, 3]]),
      ],
    });

    expect(resolved).toMatchObject({
      tag: "resolved",
      snapshot: {
        currentActorId: spellCasterId,
        turn: { bonusActionQuotaAvailable: false },
      },
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Flaming Sphere ram to resolve.");
    }
    expect(resolved.state.currentTurnResources.currentHasBonusAction).toBe(
      false,
    );
    expect(requireCombatant(resolved.state, spellTargetId).hp).toBe(Hp(17));
    expect(
      resolveBattleSubject({
        state: resolved.state,
        subject: ram.subject,
        fills: [
          flamingSphereRamMovementFill(movement),
          succeededSave,
          damageRollFillWithGroups(damage, [[3, 3]]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message: "Movable zone ram requires an available Bonus Action.",
    });

    const concentrationEnded = resolveBattleSubject({
      state: cast.state,
      subject: {
        tag: "runtimeCommand",
        actorId: spellCasterId,
        command: "endConcentration",
      },
      fills: [],
    });
    if (concentrationEnded.tag !== "resolved") {
      throw new Error("Expected Flaming Sphere Concentration to end.");
    }
    expect(
      resolveBattleSubject({
        state: concentrationEnded.state,
        subject: ram.subject,
        fills: [
          flamingSphereRamMovementFill(movement),
          succeededSave,
          damageRollFillWithGroups(damage, [[3, 3]]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message: "Movable zone ram is no longer available.",
    });
  });

  test("failed ram save opens a readied-spell reaction once before damage", () => {
    const spell = spellRecord(flamingSphereUnitId);
    const rayOfFrost = spellRecord(rayOfFrostUnitId);
    const initialSession = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      targetSpellcasting: {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "wizard",
          abilityModifier: abilityModifier(3),
        },
        proficiencyBonus: proficiencyBonus(2),
        canCastSpells: true,
        cantrips: [rayOfFrost],
        preparedSpells: [],
        featurePreparedSpells: [],
        spellAccesses: [],
        spellbookRitualSpellAccesses: [],
        invocationSpellAccesses: [],
        spellSlots: [],
      },
    });
    const targetTurn = endTurn({
      state: initialSession.state,
      actorId: spellCasterId,
    });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected target turn to begin.");
    }
    const targetTurnSession = battleRuntimeSessionForTest({
      ...initialSession,
      state: targetTurn.state,
    });
    const readiedRay = resolveBattleSubject({
      state: targetTurn.state,
      subject: {
        tag: "actionSpell",
        actorId: spellTargetId,
        procedureRef: requireCharacterSpellProcedureRefForTest(
          targetTurnSession,
          spellTargetId,
          cantripSpellInvocationRef(rayOfFrostUnitId, "spellAttackDamage"),
        ),
        mode: { tag: "ready", trigger: "saveFailed" },
      },
      fills: [],
    });
    if (readiedRay.tag !== "resolved") {
      throw new Error("Expected target to ready Ray of Frost.");
    }
    const casterTurn = endTurn({
      state: readiedRay.state,
      actorId: spellTargetId,
    });
    if (casterTurn.tag !== "resolved") {
      throw new Error("Expected caster turn to resume.");
    }
    const casterTurnSession = battleRuntimeSessionForTest({
      ...initialSession,
      state: casterTurn.state,
    });
    const castAct = spellAct({
      session: casterTurnSession,
      spellId: flamingSphereUnitId,
      slotLevel: 2,
    });
    const cast = resolveBattleSubject({
      state: casterTurn.state,
      subject: castAct.subject,
      fills: [
        flamingSphereAreaFill(
          requireHole(castAct.initialHoles, "spellAreaChoice"),
        ),
      ],
    });
    if (cast.tag !== "resolved") {
      throw new Error("Expected Flaming Sphere cast to resolve.");
    }

    const ram = flamingSphereRamAct(
      battleRuntimeSessionForTest({ ...initialSession, state: cast.state }),
    );
    const movement = requireHole(ram.initialHoles, "movableZoneRamMovement");
    const save = requireHole(ram.initialHoles, "savingThrowOutcome");
    const awaitingReaction = resolveBattleSubject({
      state: cast.state,
      subject: ram.subject,
      fills: [
        flamingSphereRamMovementFill(movement),
        singleTargetSavingThrowOutcomeFill(save, spellTargetId, false),
      ],
    });

    expect(awaitingReaction).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "interruptDecision",
        decisionHole: { kind: "interruptDecision", trigger: "saveFailed" },
      },
    });
    if (awaitingReaction.tag !== "needsHoles") {
      throw new Error("Expected failed ram save reaction.");
    }
    const interruptFrontier = battleFrontierInterruptDecisionForState(
      awaitingReaction.state,
    );
    expect(interruptFrontier).toMatchObject({
      trigger: "saveFailed",
      choices: [
        expect.objectContaining({
          kind: "nestedProcedure",
          subject: expect.objectContaining({
            command: "releaseReadiedSpell",
            readiedSpellCasterId: spellTargetId,
          }),
        }),
      ],
    });
    if (interruptFrontier === null) {
      throw new Error("Expected a pending failed-save interrupt.");
    }

    const afterDecline = resolveBattleInterrupt({
      state: awaitingReaction.state,
      fill: interruptDecisionFill(interruptFrontier.decisionHole, {
        kind: "decline",
        responderId: spellTargetId,
      }),
    });

    expect(afterDecline).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [{ kind: "rolledDice" }],
      },
    });
    if (afterDecline.tag !== "needsHoles") {
      throw new Error("Expected declined Flaming Sphere ram to need damage.");
    }
    expect(
      battleFrontierInterruptDecisionForState(afterDecline.state),
    ).toBeNull();
  });
  test("failed table-triggered Flaming Sphere save opens a readied-spell Reaction", () => {
    const spell = spellRecord(flamingSphereUnitId);
    const session = spellBattleWithTargetRayOfFrost({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      casterClassLevels: [{ className: "wizard", level: 3 }],
    });
    const castAct = spellAct({
      session,
      spellId: flamingSphereUnitId,
      slotLevel: 2,
    });
    const cast = resolveBattleSubject({
      state: session.state,
      subject: castAct.subject,
      fills: [
        flamingSphereAreaFill(
          requireHole(castAct.initialHoles, "spellAreaChoice"),
        ),
      ],
    });
    if (cast.tag !== "resolved") {
      throw new Error("Expected Flaming Sphere cast to resolve.");
    }
    const targetTurn = endTurn({
      state: cast.state,
      actorId: spellCasterId,
    });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected caster End Turn to resolve.");
    }
    const readied = readyTargetRayOfFrost(
      battleRuntimeSessionForTest({
        ...session,
        state: targetTurn.state,
      }),
    );
    const endTurnAct = flamingSphereEndTurnAct(readied);
    const save = requireHole(endTurnAct.initialHoles, "savingThrowOutcome");
    const awaitingReaction = resolveBattleSubject({
      state: readied.state,
      subject: endTurnAct.subject,
      fills: [singleTargetSavingThrowOutcomeFill(save, spellTargetId, false)],
    });
    expect(awaitingReaction).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "interruptDecision",
        decisionHole: { kind: "interruptDecision", trigger: "saveFailed" },
      },
    });
    if (awaitingReaction.tag !== "needsHoles") {
      throw new Error("Expected Flaming Sphere save Reaction.");
    }
    const interruptFrontier = battleFrontierInterruptDecisionForState(
      awaitingReaction.state,
    );
    if (interruptFrontier === null) {
      throw new Error("Expected a pending failed-save interrupt.");
    }
    const declined = resolveBattleInterrupt({
      state: awaitingReaction.state,
      fill: interruptDecisionFill(interruptFrontier.decisionHole, {
        kind: "decline",
        responderId: spellTargetId,
      }),
    });
    expect(declined).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [{ kind: "rolledDice" }],
      },
    });
    if (declined.tag !== "needsHoles") {
      throw new Error("Expected declined Flaming Sphere save to need damage.");
    }
    expect(battleFrontierInterruptDecisionForState(declined.state)).toBeNull();
  });

  test("ram discovery includes the caster as a creature-space target", () => {
    const spell = spellRecord(flamingSphereUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const act = spellAct({
      session,
      spellId: flamingSphereUnitId,
      slotLevel: 2,
    });
    const area = requireHole(act.initialHoles, "spellAreaChoice");
    const cast = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [flamingSphereAreaFill(area)],
    });
    if (cast.tag !== "resolved") {
      throw new Error("Expected Flaming Sphere cast to resolve.");
    }

    const selfRam = flamingSphereRamAct(
      battleRuntimeSessionForTest({ ...session, state: cast.state }),
      spellCasterId,
      spellCasterId,
    );
    expect({
      ...selfRam.subject,
      invocation: battleActSpellPresentation(selfRam)?.invocation,
    }).toMatchObject(
      expect.objectContaining({
        actorId: spellCasterId,
        targetId: spellCasterId,
        areaId: flamingSphereAreaId,
      }),
    );
    expect(requireHole(selfRam.initialHoles, "movableZoneRamMovement")).toEqual(
      expect.objectContaining({
        movableZone: expect.objectContaining({ targetId: spellCasterId }),
      }),
    );
    expect(requireHole(selfRam.initialHoles, "savingThrowOutcome")).toEqual(
      expect.objectContaining({
        movableZone: expect.objectContaining({ targetId: spellCasterId }),
      }),
    );
  });

  test("ram rejects missing and over-cap movement witnesses", () => {
    const spell = spellRecord(flamingSphereUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const act = spellAct({
      session,
      spellId: flamingSphereUnitId,
      slotLevel: 2,
    });
    const area = requireHole(act.initialHoles, "spellAreaChoice");
    const cast = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [flamingSphereAreaFill(area)],
    });
    if (cast.tag !== "resolved") {
      throw new Error("Expected Flaming Sphere cast to resolve.");
    }

    const ram = flamingSphereRamAct(
      battleRuntimeSessionForTest({ ...session, state: cast.state }),
    );
    const movement = requireHole(ram.initialHoles, "movableZoneRamMovement");
    const save = requireHole(ram.initialHoles, "savingThrowOutcome");
    const succeededSave = singleTargetSavingThrowOutcomeFill(
      save,
      spellTargetId,
      true,
    );

    expect(
      resolveBattleSubject({
        state: cast.state,
        subject: ram.subject,
        fills: [succeededSave],
      }),
    ).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [expect.objectContaining({ kind: "movableZoneRamMovement" })],
      },
    });
    expect(
      resolveBattleSubject({
        state: cast.state,
        subject: ram.subject,
        fills: [flamingSphereRamMovementFill(movement, 31), succeededSave],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Movable zone ram movement distance exceeds the spell's maximum.",
    });
    expect(
      resolveBattleSubject({
        state: cast.state,
        subject: ram.subject,
        fills: [flamingSphereRamMovementFill(movement, 0), succeededSave],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "Movable zone ram movement distance must be a positive integer.",
    });
  });

  test("ram rejects stale accepted-kind fills for unrelated holes", () => {
    const spell = spellRecord(flamingSphereUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const act = spellAct({
      session,
      spellId: flamingSphereUnitId,
      slotLevel: 2,
    });
    const area = requireHole(act.initialHoles, "spellAreaChoice");
    const cast = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [flamingSphereAreaFill(area)],
    });
    if (cast.tag !== "resolved") {
      throw new Error("Expected Flaming Sphere cast to resolve.");
    }

    const ram = flamingSphereRamAct(
      battleRuntimeSessionForTest({ ...session, state: cast.state }),
    );
    const movement = requireHole(ram.initialHoles, "movableZoneRamMovement");
    const movementFill = flamingSphereRamMovementFill(movement);
    const save = requireHole(ram.initialHoles, "savingThrowOutcome");
    const succeededSave = singleTargetSavingThrowOutcomeFill(
      save,
      spellTargetId,
      true,
    );
    const staleSave = { ...succeededSave, holeId: area.holeId };
    const staleConcentration = {
      kind: "concentrationSavingThrow",
      holeId: area.holeId,
      value: { succeeded: true, withoutRoll: true as const },
    } satisfies Extract<
      BattleFill,
      { readonly kind: "concentrationSavingThrow" }
    >;

    expect(
      resolveBattleSubject({
        state: cast.state,
        subject: ram.subject,
        fills: [movementFill, succeededSave, staleSave],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "Movable zone ram received a fill for an unrelated hole.",
    });
    expect(
      resolveBattleSubject({
        state: cast.state,
        subject: ram.subject,
        fills: [movementFill, succeededSave, staleConcentration],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "Movable zone ram received a fill for an unrelated hole.",
    });

    const needsDamage = resolveBattleSubject({
      state: cast.state,
      subject: ram.subject,
      fills: [movementFill, succeededSave],
    });
    const damage = requireResultHole(needsDamage, "rolledDice");
    const damageFill = damageRollFillWithGroups(damage, [[3, 3]]);
    const staleDamage = { ...damageFill, holeId: area.holeId };

    expect(
      resolveBattleSubject({
        state: cast.state,
        subject: ram.subject,
        fills: [movementFill, succeededSave, damageFill, staleDamage],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "Movable zone ram received a fill for an unrelated hole.",
    });
    expect(
      resolveBattleSubject({
        state: cast.state,
        subject: ram.subject,
        fills: [movementFill, succeededSave, damageFill, staleConcentration],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "Movable zone ram received a fill for an unrelated hole.",
    });
  });

  test("subject identity distinguishes sphere triggers and area ids", () => {
    const base = {
      tag: "runtimeCommand" as const,
      actorId: spellTargetId,
      areaId: flamingSphereAreaId,
      effectRef: battleEffectExecutionRefForTest("flaming-sphere-subject"),
    };

    expect(
      sameBattleSubject(
        {
          ...base,
          command: "movableZoneSave",
          trigger: "endsTurnWithinFiveFeetOfSphere",
        },
        {
          ...base,
          command: "movableZoneRam",
          actorId: spellCasterId,
          targetId: spellTargetId,
          trigger: "rammedBySphere",
        },
      ),
    ).toBe(false);
    expect(
      sameBattleSubject(
        {
          ...base,
          command: "movableZoneSave",
          trigger: "endsTurnWithinFiveFeetOfSphere",
        },
        {
          ...base,
          command: "movableZoneSave",
          areaId: battleAreaId("second-flaming-sphere-area"),
          trigger: "endsTurnWithinFiveFeetOfSphere",
        },
      ),
    ).toBe(false);
  });
});
