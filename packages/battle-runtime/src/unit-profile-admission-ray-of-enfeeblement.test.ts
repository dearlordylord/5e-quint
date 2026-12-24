import { attackRollModeForTest } from "./attack-roll-spatial.test-support.ts";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest,
  battleProcedureExecutionRefForTest,
  requireOrdinaryFrontier,
  requireResolved,
  resolveBattleSubject,
} from "./battle-runtime.test-support.ts";
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-FOLLOWUP-RAY-OF-ENFEEBLEMENT-D20-LIFECYCLE ray_of_enfeeblement
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-ray-of-enfeeblement-d20-lifecycle
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-ray-of-enfeeblement-damage-penalty
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.RAY_OF_ENFEEBLEMENT_D20_LIFECYCLE BATTLE.SPELL.RAY_OF_ENFEEBLEMENT_DAMAGE_PENALTY
import { describe, expect, test } from "vitest";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import type { SpellRecord } from "@dnd/surface/surface/types";
import { abilityModifier } from "@dnd/shared-algebras/armor-class-algebra";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { statBlockId } from "@dnd/shared/game-facts";
import rayOfEnfeeblementInput from "../../surface/content/ray_of_enfeeblement.json";
import { collectedAbilityCheckRollMode } from "./battle-reducer/ability-check-roll-mode-collector.ts";
import {
  AGAINST_NONMAGICAL_EFFECT,
  savingThrowTargetModifiers,
} from "./battle-reducer/saving-throw-modifier-collector.ts";
import { breakBattleConcentration } from "./battle-reducer/damage-apply.ts";
import { sourceDamageRollPenaltyRollHole } from "./battle-reducer/damage-helpers.ts";
import {
  heatMetalUnitId,
  spellCasterId,
  spellTargetId,
  statBlockCatalog,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
  resolveWeaponAttackMiss,
  weaponAttackRollFacts,
  weaponAttackRollHole,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  declineTargetReadiedSpellAfterFailedSave,
  spellBattle,
  spellBattleWithTargetReadiedRay,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  requireSpellDamageReductionHole,
  savingThrowOutcomeFill,
  spellAct,
  spellManufacturedMetalObjectTargetFill,
  spellObjectContactTargetsFill,
  spellObjectTargetFill,
  spellTargetFill,
  spellTargetListFill,
  withResistanceEffect,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  damageAmount,
  Hp,
  movementFeet,
  proficiencyBonus,
} from "@dnd/shared/types";
import {
  spellAdmissionSource,
  spellRecord,
} from "./unit-profile-admission-spell-record.test-support.ts";
import { supportedPreparedAbilityD20TestRollModeSaveGateProfile } from "./battle-reducer/spell-procedure-profiles/_save-gate-helpers.ts";
import {
  endTurn,
  snapshotBattle,
  spellSlotLevel,
} from "./unit-profile-admission.test-support.ts";
import {
  battleObjectId,
  combatantId,
  discoverBattleActs,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
} from "./index.ts";

const rayOfEnfeeblementUnitId = "ray_of_enfeeblement";

function rayOfEnfeeblementSpell(): SpellRecord {
  const unit = decodeUnitRecordSync(rayOfEnfeeblementInput);
  if (unit.kind !== "spell") {
    throw new Error("Expected Ray of Enfeeblement spell Unit.");
  }
  return unit;
}

function resolveRayOfEnfeeblementCast(input: {
  readonly session: BattleRuntimeSession;
  readonly succeeded: boolean;
}) {
  const state = input.session.state;
  const act = spellAct({
    session: input.session,
    spellId: rayOfEnfeeblementUnitId,
  });
  const targetFill = spellTargetListFill(
    requireHole(act.initialHoles, "spellTargetList"),
    spellCasterId,
    rayOfEnfeeblementUnitId,
    [spellTargetId],
  );
  const needsSave = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [targetFill],
  });
  if (needsSave.tag !== "needsHoles") {
    throw new Error("Expected Ray of Enfeeblement Saving Throw hole.");
  }
  const saveFill = savingThrowOutcomeFill(
    requireHole(battleResolutionHolesForTest(needsSave), "savingThrowOutcome"),
    [
      {
        targetId: spellTargetId,
        succeeded: input.succeeded,
        withoutRoll: true as const,
      },
    ],
  );
  return resolveBattleSubject({
    state: needsSave.state,
    subject: requireOrdinaryFrontier(needsSave).replaySubject,
    fills: [targetFill, saveFill],
  });
}

/**
 * The Hobgoblin Warrior's turn after it fails the save: its Longsword uses
 * Strength and its Longbow Dexterity.
 */
function hobgoblinTurnAfterFailedSave(
  casterConditions: Parameters<typeof spellBattle>[0]["casterConditions"] = [],
) {
  const baseSession = spellBattle({
    preparedSpells: [rayOfEnfeeblementSpell()],
    spellSlots: [{ spellLevel: 2, count: 1 }],
    casterClassLevels: [{ className: "wizard", level: 3 }],
    casterConditions,
    targetStatBlock: assertStatBlockForTest(
      statBlockCatalog,
      statBlockId("stat_block_hobgoblin_warrior"),
    ),
  });
  const cast = requireResolved(
    resolveRayOfEnfeeblementCast({ session: baseSession, succeeded: false }),
  );
  const targetTurn = requireResolved(
    endTurn({ state: cast.state, actorId: spellCasterId }),
  );
  return battleRuntimeSessionForTest({
    state: targetTurn.state,
    context: baseSession.context,
  });
}

function hobgoblinAttackRollMode(
  session: BattleRuntimeSession,
  attackName: "Longsword" | "Longbow",
) {
  return weaponAttackRollHole({
    session,
    attackName,
    actorId: spellTargetId,
    targetId: spellCasterId,
  }).rollMode;
}

describe("Ray of Enfeeblement D20 lifecycle profile admission", () => {
  test("rejects a slot below the spell level", () => {
    expect(
      supportedPreparedAbilityD20TestRollModeSaveGateProfile(
        spellCasterId,
        spellAdmissionSource(rayOfEnfeeblementSpell()),
        [
          {
            spellLevel: spellSlotLevel(1),
            payment: {
              tag: "slot" as const,
              slotPool: "spellcasting" as const,
            },
          },
        ],
      ),
    ).toEqual([]);
  });

  test("success applies one next-attack Disadvantage until caster turn start", () => {
    const spell = rayOfEnfeeblementSpell();
    const baseSession = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      casterClassLevels: [{ className: "wizard", level: 3 }],
      targetAttack: zeroAbilityWeaponAttack("weapon_longsword"),
    });
    const cast = resolveRayOfEnfeeblementCast({
      session: baseSession,
      succeeded: true,
    });

    expect(cast.tag).toBe("resolved");
    if (cast.tag !== "resolved") return;
    const target = requireCombatant(cast.state, spellTargetId);
    const attackEffect = target.activeEffects.find(
      (effect) => effect.kind === "nextAttackRollBySelf",
    );
    expect(attackEffect).toBeDefined();
    expect(requireCombatant(cast.state, spellCasterId).concentration).toEqual(
      expect.objectContaining({
        sourceProcedureRef: attackEffect?.sourceProcedureRef,
      }),
    );
    expect(target.activeEffects).toContainEqual(
      expect.objectContaining({
        kind: "nextAttackRollBySelf",
        sourceProcedureRef: attackEffect?.sourceProcedureRef,
        mode: "disadvantage",
      }),
    );
    const successTargetTurn = endTurn({
      state: cast.state,
      actorId: spellCasterId,
    });
    expect(successTargetTurn).toMatchObject({ tag: "resolved" });
    if (successTargetTurn.tag !== "resolved") return;

    const { attackRoll, state: afterMiss } = resolveWeaponAttackMiss({
      session: battleRuntimeSessionForTest({
        state: successTargetTurn.state,
        context: baseSession.context,
      }),
      attackName: "Longsword",
      actorId: spellTargetId,
      targetId: spellCasterId,
    });
    expect(attackRoll).toMatchObject({ rollMode: "disadvantage" });
    expect(
      requireCombatant(afterMiss, spellTargetId).activeEffects.some(
        (effect) => effect.kind === "nextAttackRollBySelf",
      ),
    ).toBe(false);
    expect(requireCombatant(afterMiss, spellCasterId).concentration).toBe(null);

    const castForStartTurnExpiry = resolveRayOfEnfeeblementCast({
      session: baseSession,
      succeeded: true,
    });
    expect(castForStartTurnExpiry.tag).toBe("resolved");
    if (castForStartTurnExpiry.tag !== "resolved") return;
    const targetTurn = endTurn({
      state: castForStartTurnExpiry.state,
      actorId: spellCasterId,
    });
    expect(targetTurn.tag).toBe("resolved");
    if (targetTurn.tag !== "resolved") return;
    const casterNextTurn = endTurn({
      state: targetTurn.state,
      actorId: spellTargetId,
    });
    expect(casterNextTurn.tag).toBe("resolved");
    if (casterNextTurn.tag !== "resolved") return;
    expect(
      requireCombatant(casterNextTurn.state, spellTargetId).activeEffects.some(
        (effect) => effect.kind === "nextAttackRollBySelf",
      ),
    ).toBe(false);
    expect(
      requireCombatant(casterNextTurn.state, spellCasterId).concentration,
    ).toBe(null);

    const afterConcentration = breakBattleConcentration(
      cast.state,
      spellCasterId,
    );
    expect(
      requireCombatant(afterConcentration, spellTargetId).activeEffects.some(
        (effect) => effect.kind === "nextAttackRollBySelf",
      ),
    ).toBe(false);
  });

  test("failed save applies Strength D20 Disadvantage and repeat-save cleanup", () => {
    const spell = rayOfEnfeeblementSpell();
    const baseSession = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      casterClassLevels: [{ className: "wizard", level: 3 }],
    });
    const cast = resolveRayOfEnfeeblementCast({
      session: baseSession,
      succeeded: false,
    });

    expect(cast.tag).toBe("resolved");
    if (cast.tag !== "resolved") return;
    expect(
      collectedAbilityCheckRollMode(cast.state, spellTargetId, "str"),
    ).toBe("disadvantage");
    expect(
      savingThrowTargetModifiers(
        cast.state,
        { ability: "str", against: AGAINST_NONMAGICAL_EFFECT },
        "everyCombatant",
      ).targetRollModes.some(
        (projection) =>
          projection.targetId === spellTargetId &&
          projection.rollMode === "disadvantage",
      ),
    ).toBe(true);
    expect(
      attackRollModeForTest(
        cast.state,
        spellTargetId,
        requireCombatant(cast.state, spellCasterId),
        zeroAbilityWeaponAttack("weapon_longsword"),
        [],
      ),
    ).toBe("disadvantage");

    const afterConcentrationBreak = breakBattleConcentration(
      cast.state,
      spellCasterId,
    );
    expect(
      requireCombatant(
        afterConcentrationBreak,
        spellTargetId,
      ).activeEffects.some(
        (effect) => effect.kind === "abilityD20TestRollModeEndTurnSave",
      ),
    ).toBe(false);
    expect(
      requireCombatant(afterConcentrationBreak, spellCasterId).concentration,
    ).toBe(null);

    const targetTurn = endTurn({ state: cast.state, actorId: spellCasterId });
    expect(targetTurn.tag).toBe("resolved");
    if (targetTurn.tag !== "resolved") return;
    const repeatSaveRequest = endTurn({
      state: targetTurn.state,
      actorId: spellTargetId,
    });
    if (repeatSaveRequest.tag !== "needsHoles") {
      throw new Error("Expected Ray of Enfeeblement repeat save.");
    }
    assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
      snapshot: repeatSaveRequest.snapshot,
      subject: requireOrdinaryFrontier(repeatSaveRequest).replaySubject,
      holes: battleResolutionHolesForTest(repeatSaveRequest),
    });
    const repeatSaveHole = requireHole(
      battleResolutionHolesForTest(repeatSaveRequest),
      "savingThrowOutcome",
    );
    expect(repeatSaveHole).toHaveProperty("abilityD20TestRollModeEndTurnSave");
    const maintained = endTurn({
      state: targetTurn.state,
      actorId: spellTargetId,
      fills: [
        savingThrowOutcomeFill(repeatSaveHole, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    expect(maintained.tag).toBe("resolved");
    if (maintained.tag !== "resolved") return;
    expect(
      requireCombatant(maintained.state, spellTargetId).activeEffects,
    ).toContainEqual(
      expect.objectContaining({
        kind: "abilityD20TestRollModeEndTurnSave",
      }),
    );
    expect(
      requireCombatant(maintained.state, spellCasterId).concentration,
    ).not.toBeNull();
    expect(snapshotBattle(maintained.state).currentActorId).toBe(spellCasterId);
    const repeated = endTurn({
      state: targetTurn.state,
      actorId: spellTargetId,
      fills: [
        savingThrowOutcomeFill(repeatSaveHole, [
          {
            targetId: spellTargetId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    expect(repeated.tag).toBe("resolved");
    if (repeated.tag !== "resolved") return;
    expect(
      requireCombatant(repeated.state, spellTargetId).activeEffects.some(
        (effect) => effect.kind === "abilityD20TestRollModeEndTurnSave",
      ),
    ).toBe(false);
    expect(requireCombatant(repeated.state, spellCasterId).concentration).toBe(
      null,
    );
  });

  test("failed save gives a Stat Block's Strength attacks Disadvantage until Concentration ends", () => {
    const session = hobgoblinTurnAfterFailedSave();

    expect(hobgoblinAttackRollMode(session, "Longsword")).toBe("disadvantage");
    expect(hobgoblinAttackRollMode(session, "Longbow")).toBeUndefined();

    const afterConcentration = battleRuntimeSessionForTest({
      state: breakBattleConcentration(session.state, spellCasterId),
      context: session.context,
    });
    expect(
      hobgoblinAttackRollMode(afterConcentration, "Longsword"),
    ).toBeUndefined();
  });

  test("a Stat Block's Strength attack Disadvantage cancels Advantage from the target's condition", () => {
    const session = hobgoblinTurnAfterFailedSave(["restrained"]);

    expect(hobgoblinAttackRollMode(session, "Longsword")).toBe("normal");
    expect(hobgoblinAttackRollMode(session, "Longbow")).toBe("advantage");
  });

  test("a Stat Block's Strength attack made with the Disadvantage still subtracts 1d8 from its damage", () => {
    const session = hobgoblinTurnAfterFailedSave();
    const { subject, targetFill, attackRoll } = weaponAttackRollFacts({
      session,
      attackName: "Longsword",
      actorId: spellTargetId,
      targetId: spellCasterId,
    });
    const hitFills = [
      targetFill,
      attackRollFill(attackRoll, {
        total: 18,
        naturalD20: 12,
        rollMode: "disadvantage",
      }),
    ];
    const damageRoll = requireResultHole(
      resolveBattleSubject({ state: session.state, subject, fills: hitFills }),
      "rolledDice",
    );
    const penaltyRoll = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject,
        fills: [...hitFills, damageRollFillWithGroups(damageRoll, [[6, 5]])],
      }),
      "rolledDice",
    );

    expect(penaltyRoll).toMatchObject({
      sourceDamageRollPenalty: { affectedCombatantId: spellTargetId },
    });
  });

  test("a failed Ray of Enfeeblement save opens the target's readied-spell Reaction", () => {
    const spell = rayOfEnfeeblementSpell();
    const session = spellBattleWithTargetReadiedRay({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      casterClassLevels: [{ className: "wizard", level: 3 }],
    });
    const act = spellAct({
      session,
      spellId: rayOfEnfeeblementUnitId,
    });
    const targetHole = requireHole(act.initialHoles, "spellTargetList");
    const targetFill = spellTargetListFill(
      targetHole,
      spellCasterId,
      rayOfEnfeeblementUnitId,
      [spellTargetId],
    );
    const needsSave = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [targetFill],
    });
    const savingThrow = requireResultHole(needsSave, "savingThrowOutcome");
    const awaitingReaction = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        targetFill,
        savingThrowOutcomeFill(savingThrow, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });

    const declined = declineTargetReadiedSpellAfterFailedSave(awaitingReaction);
    expect(
      requireCombatant(declined.state, spellTargetId).activeEffects,
    ).toContainEqual(
      expect.objectContaining({ kind: "abilityD20TestRollModeEndTurnSave" }),
    );
  });

  test("failed save subtracts 1d8 from the affected target's damage rolls before concentration damage", () => {
    const spell = rayOfEnfeeblementSpell();
    const baseSession = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      casterClassLevels: [{ className: "wizard", level: 3 }],
      targetAttack: zeroAbilityWeaponAttack("weapon_longsword"),
    });
    const cast = resolveRayOfEnfeeblementCast({
      session: baseSession,
      succeeded: false,
    });
    expect(cast.tag).toBe("resolved");
    if (cast.tag !== "resolved") return;

    const targetTurn = endTurn({ state: cast.state, actorId: spellCasterId });
    expect(targetTurn.tag).toBe("resolved");
    if (targetTurn.tag !== "resolved") return;
    const attackAct = discoverBattleActs(
      battleRuntimeSessionForTest({
        state: targetTurn.state,
        context: baseSession.context,
      }),
    ).find(
      (candidate) =>
        candidate.subject.tag === "action" &&
        candidate.subject.action === "attack" &&
        candidate.presentation.kind === "attack" &&
        candidate.presentation.name === "Longsword",
    );
    expect(attackAct).toBeDefined();
    if (attackAct === undefined) return;

    const targetHole = requireHole(attackAct.initialHoles, "targetChoice");
    const targetFill = attackTargetFill(
      targetHole,
      spellTargetId,
      spellCasterId,
    );
    const attackRoll = requireResultHole(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: attackAct.subject,
        fills: [targetFill],
      }),
      "attackRoll",
    );
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: attackAct.subject,
        fills: [
          targetFill,
          attackRollFill(attackRoll, {
            total: 18,
            naturalD20: 12,
            rollMode: "disadvantage",
          }),
        ],
      }),
      "rolledDice",
    );
    const penaltyRequest = resolveBattleSubject({
      state: targetTurn.state,
      subject: attackAct.subject,
      fills: [
        targetFill,
        attackRollFill(attackRoll, {
          total: 18,
          naturalD20: 12,
          rollMode: "disadvantage",
        }),
        damageRollFillWithGroups(damageRoll, [[6]]),
      ],
    });
    const penaltyRoll = requireResultHole(penaltyRequest, "rolledDice");
    expect(penaltyRoll).toHaveProperty("sourceDamageRollPenalty");
    const stalePenaltyOnMiss = resolveBattleSubject({
      state: targetTurn.state,
      subject: attackAct.subject,
      fills: [
        targetFill,
        attackRollFill(attackRoll, {
          total: 1,
          naturalD20: 1,
          rollMode: "disadvantage",
        }),
        damageRollFillWithGroups(penaltyRoll, [[4]]),
      ],
    });
    expect(stalePenaltyOnMiss).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "Attack damage can only be filled after a hit.",
    });

    const concentrationRequest = resolveBattleSubject({
      state: targetTurn.state,
      subject: attackAct.subject,
      fills: [
        targetFill,
        attackRollFill(attackRoll, {
          total: 18,
          naturalD20: 12,
          rollMode: "disadvantage",
        }),
        damageRollFillWithGroups(damageRoll, [[6]]),
        damageRollFillWithGroups(penaltyRoll, [[4]]),
      ],
    });
    const concentration = requireResultHole(
      concentrationRequest,
      "concentrationSavingThrow",
    );
    expect(Number(concentration.damageAmount)).toBe(2);
    const resolved = resolveBattleSubject({
      state:
        concentrationRequest.tag === "needsHoles"
          ? concentrationRequest.state
          : targetTurn.state,
      subject: attackAct.subject,
      fills: [
        targetFill,
        attackRollFill(attackRoll, {
          total: 18,
          naturalD20: 12,
          rollMode: "disadvantage",
        }),
        damageRollFillWithGroups(damageRoll, [[6]]),
        damageRollFillWithGroups(penaltyRoll, [[4]]),
        {
          kind: "concentrationSavingThrow",
          holeId: concentration.holeId,
          value: { succeeded: true, withoutRoll: true as const },
        } satisfies Extract<
          BattleFill,
          { readonly kind: "concentrationSavingThrow" }
        >,
      ],
    });
    expect(resolved).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          { combatantId: spellCasterId, hp: 10 },
          { combatantId: spellTargetId },
        ],
      },
    });
  });

  test("failed save subtracts the penalty before Resistance spell reduction", () => {
    const spell = rayOfEnfeeblementSpell();
    const baseSession = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      casterClassLevels: [{ className: "wizard", level: 3 }],
      targetAttack: zeroAbilityWeaponAttack("weapon_longsword"),
    });
    const cast = resolveRayOfEnfeeblementCast({
      session: baseSession,
      succeeded: false,
    });
    expect(cast.tag).toBe("resolved");
    if (cast.tag !== "resolved") return;

    const stateWithReduction = withResistanceEffect(
      cast.state,
      spellCasterId,
      "slashing",
      false,
    );
    const targetTurn = endTurn({
      state: stateWithReduction,
      actorId: spellCasterId,
    });
    expect(targetTurn.tag).toBe("resolved");
    if (targetTurn.tag !== "resolved") return;
    const attackAct = discoverBattleActs(
      battleRuntimeSessionForTest({
        state: targetTurn.state,
        context: baseSession.context,
      }),
    ).find(
      (candidate) =>
        candidate.subject.tag === "action" &&
        candidate.subject.action === "attack" &&
        candidate.presentation.kind === "attack" &&
        candidate.presentation.name === "Longsword",
    );
    expect(attackAct).toBeDefined();
    if (attackAct === undefined) return;

    const targetHole = requireHole(attackAct.initialHoles, "targetChoice");
    const targetFill = attackTargetFill(
      targetHole,
      spellTargetId,
      spellCasterId,
    );
    const attackRoll = requireResultHole(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: attackAct.subject,
        fills: [targetFill],
      }),
      "attackRoll",
    );
    const attackFill = attackRollFill(attackRoll, {
      total: 18,
      naturalD20: 12,
      rollMode: "disadvantage",
    });
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: attackAct.subject,
        fills: [targetFill, attackFill],
      }),
      "rolledDice",
    );
    const penaltyRequest = resolveBattleSubject({
      state: targetTurn.state,
      subject: attackAct.subject,
      fills: [
        targetFill,
        attackFill,
        damageRollFillWithGroups(damageRoll, [[6]]),
      ],
    });
    const penaltyRoll = requireResultHole(penaltyRequest, "rolledDice");
    expect(penaltyRoll).toHaveProperty("sourceDamageRollPenalty");

    const reductionRequest = resolveBattleSubject({
      state: targetTurn.state,
      subject: attackAct.subject,
      fills: [
        targetFill,
        attackFill,
        damageRollFillWithGroups(damageRoll, [[6]]),
        damageRollFillWithGroups(penaltyRoll, [[4]]),
      ],
    });
    expect(reductionRequest).toMatchObject({ tag: "needsHoles" });
    if (reductionRequest.tag !== "needsHoles") {
      throw new Error("Expected Resistance reduction roll.");
    }
    const reductionRoll = requireSpellDamageReductionHole(
      battleResolutionHolesForTest(reductionRequest),
    );
    expect(reductionRoll.spellDamageReduction).toEqual(
      expect.objectContaining({
        targetId: spellCasterId,
        damageType: "slashing",
      }),
    );

    const concentrationRequest = resolveBattleSubject({
      state: targetTurn.state,
      subject: attackAct.subject,
      fills: [
        targetFill,
        attackFill,
        damageRollFillWithGroups(damageRoll, [[6]]),
        damageRollFillWithGroups(penaltyRoll, [[4]]),
        damageRollFillWithGroups(reductionRoll, [[1]]),
      ],
    });
    const concentration = requireResultHole(
      concentrationRequest,
      "concentrationSavingThrow",
    );
    expect(Number(concentration.damageAmount)).toBe(1);
    const resolved = resolveBattleSubject({
      state:
        concentrationRequest.tag === "needsHoles"
          ? concentrationRequest.state
          : targetTurn.state,
      subject: attackAct.subject,
      fills: [
        targetFill,
        attackFill,
        damageRollFillWithGroups(damageRoll, [[6]]),
        damageRollFillWithGroups(penaltyRoll, [[4]]),
        damageRollFillWithGroups(reductionRoll, [[1]]),
        {
          kind: "concentrationSavingThrow",
          holeId: concentration.holeId,
          value: { succeeded: true, withoutRoll: true as const },
        } satisfies Extract<
          BattleFill,
          { readonly kind: "concentrationSavingThrow" }
        >,
      ],
    });
    expect(resolved).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          { combatantId: spellCasterId, hp: 11 },
          { combatantId: spellTargetId },
        ],
      },
    });
  });

  test("failed save requests a separate penalty roll for spell attack sequence damage", () => {
    const spell = rayOfEnfeeblementSpell();
    const scorchingRay = spellRecord("scorching_ray");
    const baseSession = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      casterClassLevels: [{ className: "wizard", level: 3 }],
      targetPreparedSpells: [scorchingRay],
      targetSpellcasting: {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "wizard",
          abilityModifier: abilityModifier(3),
        },
        proficiencyBonus: proficiencyBonus(2),
        canCastSpells: true,
        cantrips: [],
        preparedSpells: [scorchingRay],
        featurePreparedSpells: [],
        spellAccesses: [],
        spellbookRitualSpellAccesses: [],
        invocationSpellAccesses: [],
        spellSlots: [{ spellLevel: 2, count: 1 }],
      },
    });
    const cast = resolveRayOfEnfeeblementCast({
      session: baseSession,
      succeeded: false,
    });
    expect(cast.tag).toBe("resolved");
    if (cast.tag !== "resolved") return;
    const targetTurn = endTurn({ state: cast.state, actorId: spellCasterId });
    expect(targetTurn.tag).toBe("resolved");
    if (targetTurn.tag !== "resolved") return;
    expect(
      requireCombatant(targetTurn.state, spellTargetId).activeEffects.some(
        (effect) => effect.kind === "sourceDamageRollPenalty",
      ),
    ).toBe(true);

    const act = spellAct({
      session: battleRuntimeSessionForTest({
        state: targetTurn.state,
        context: baseSession.context,
      }),
      spellId: "scorching_ray",
      slotLevel: 2,
    });
    expect(act.subject.actorId).toBe(spellTargetId);
    const targetFills = targetChoiceHoles(act.initialHoles).map((hole) =>
      spellTargetFill(hole, "scorching_ray", spellTargetId, spellCasterId),
    );
    const attackRoll = requireResultHole(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: act.subject,
        fills: targetFills,
      }),
      "attackRoll",
    );
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: act.subject,
        fills: [
          ...targetFills,
          attackRollFill(attackRoll, {
            total: 18,
            naturalD20: 12,
            rollMode: "normal",
          }),
        ],
      }),
      "rolledDice",
    );
    const penaltyRequest = resolveBattleSubject({
      state: targetTurn.state,
      subject: act.subject,
      fills: [
        ...targetFills,
        attackRollFill(attackRoll, {
          total: 18,
          naturalD20: 12,
          rollMode: "normal",
        }),
        damageRollFillWithGroups(damageRoll, [[3, 3]]),
      ],
    });
    const penaltyRoll = requireResultHole(penaltyRequest, "rolledDice");
    expect(penaltyRoll).toHaveProperty(
      "sourceDamageRollPenalty.affectedCombatantId",
      spellTargetId,
    );
    expect(penaltyRoll).toHaveProperty(
      "sourceDamageRollPenalty.damageRollHoleId",
      damageRoll.holeId,
    );
  });

  test("failed save subtracts the penalty before save-halved spell damage", () => {
    const spell = rayOfEnfeeblementSpell();
    const burningHands = spellRecord("burning_hands");
    const sacredFlame = spellRecord("sacred_flame");
    const baseSession = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      casterClassLevels: [{ className: "wizard", level: 3 }],
      targetPreparedSpells: [burningHands],
      targetSpellcasting: {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "wizard",
          abilityModifier: abilityModifier(3),
        },
        proficiencyBonus: proficiencyBonus(2),
        canCastSpells: true,
        cantrips: [sacredFlame],
        preparedSpells: [burningHands],
        featurePreparedSpells: [],
        spellAccesses: [],
        spellbookRitualSpellAccesses: [],
        invocationSpellAccesses: [],
        spellSlots: [{ spellLevel: 2, count: 1 }],
      },
    });
    const cast = resolveRayOfEnfeeblementCast({
      session: baseSession,
      succeeded: false,
    });
    expect(cast.tag).toBe("resolved");
    if (cast.tag !== "resolved") return;
    const targetTurn = endTurn({ state: cast.state, actorId: spellCasterId });
    expect(targetTurn.tag).toBe("resolved");
    if (targetTurn.tag !== "resolved") return;

    const act = spellAct({
      session: battleRuntimeSessionForTest({
        state: targetTurn.state,
        context: baseSession.context,
      }),
      spellId: "burning_hands",
      slotLevel: 2,
    });
    expect(act.subject.actorId).toBe(spellTargetId);
    const save = requireHole(act.initialHoles, "savingThrowOutcome");
    const saveFill = {
      kind: "savingThrowOutcome",
      holeId: save.holeId,
      value: {
        area: {
          originAnchorId: spellTargetId,
          affectedTargetIds: [spellCasterId],
        },
        outcomes: [
          {
            targetId: spellCasterId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ],
      },
    } satisfies Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>;
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: act.subject,
        fills: [saveFill],
      }),
      "rolledDice",
    );
    const penaltyRequest = resolveBattleSubject({
      state: targetTurn.state,
      subject: act.subject,
      fills: [saveFill, damageRollFillWithGroups(damageRoll, [[5, 5, 5, 5]])],
    });
    const penaltyRoll = requireResultHole(penaltyRequest, "rolledDice");
    expect(
      sourceDamageRollPenaltyHoles(
        penaltyRequest.tag === "needsHoles"
          ? battleResolutionHolesForTest(penaltyRequest)
          : [],
      ),
    ).toHaveLength(1);
    expect(penaltyRoll).toHaveProperty(
      "sourceDamageRollPenalty.damageRollHoleId",
      damageRoll.holeId,
    );
    const noDamageAct = spellAct({
      session: battleRuntimeSessionForTest({
        state: targetTurn.state,
        context: baseSession.context,
      }),
      spellId: "sacred_flame",
    });
    expect(noDamageAct.subject.actorId).toBe(spellTargetId);
    const noDamageTarget = requireHole(
      noDamageAct.initialHoles,
      "targetChoice",
    );
    const noDamageTargetFill = spellTargetFill(
      noDamageTarget,
      "sacred_flame",
      spellTargetId,
      spellCasterId,
    );
    const noDamageSave = requireResultHole(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: noDamageAct.subject,
        fills: [noDamageTargetFill],
      }),
      "savingThrowOutcome",
    );
    const stalePenaltyOnNoDamage = resolveBattleSubject({
      state: targetTurn.state,
      subject: noDamageAct.subject,
      fills: [
        noDamageTargetFill,
        savingThrowOutcomeFill(noDamageSave, [
          {
            targetId: spellCasterId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
        damageRollFillWithGroups(penaltyRoll, [[4]]),
      ],
    });
    expect(stalePenaltyOnNoDamage).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Save-gate spell damage can only be filled when at least one target takes damage.",
    });
    const concentrationRequest = resolveBattleSubject({
      state: targetTurn.state,
      subject: act.subject,
      fills: [
        saveFill,
        damageRollFillWithGroups(damageRoll, [[5, 5, 5, 5]]),
        damageRollFillWithGroups(penaltyRoll, [[4]]),
      ],
    });
    const concentration = requireResultHole(
      concentrationRequest,
      "concentrationSavingThrow",
    );
    expect(Number(concentration.damageAmount)).toBe(8);
    const resolved = resolveBattleSubject({
      state: targetTurn.state,
      subject: act.subject,
      fills: [
        saveFill,
        damageRollFillWithGroups(damageRoll, [[5, 5, 5, 5]]),
        damageRollFillWithGroups(penaltyRoll, [[4]]),
        {
          kind: "concentrationSavingThrow",
          holeId: concentration.holeId,
          value: { succeeded: true, withoutRoll: true as const },
        } satisfies Extract<
          BattleFill,
          { readonly kind: "concentrationSavingThrow" }
        >,
      ],
    });
    expect(resolved.tag).toBe("resolved");
    if (resolved.tag !== "resolved") return;
    expect(Number(requireCombatant(resolved.state, spellCasterId).hp)).toBe(4);
  });

  test("failed save composes save-gated damage with target-side Resistance reduction", () => {
    const spell = rayOfEnfeeblementSpell();
    const burningHands = spellRecord("burning_hands");
    const baseSession = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      casterClassLevels: [{ className: "wizard", level: 3 }],
      targetPreparedSpells: [burningHands],
      targetSpellcasting: {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "wizard",
          abilityModifier: abilityModifier(3),
        },
        proficiencyBonus: proficiencyBonus(2),
        canCastSpells: true,
        cantrips: [],
        preparedSpells: [burningHands],
        featurePreparedSpells: [],
        spellAccesses: [],
        spellbookRitualSpellAccesses: [],
        invocationSpellAccesses: [],
        spellSlots: [{ spellLevel: 2, count: 1 }],
      },
    });
    const cast = resolveRayOfEnfeeblementCast({
      session: baseSession,
      succeeded: false,
    });
    expect(cast.tag).toBe("resolved");
    if (cast.tag !== "resolved") return;
    const stateWithReduction = withResistanceEffect(
      cast.state,
      spellCasterId,
      "fire",
      false,
    );
    const targetTurn = endTurn({
      state: stateWithReduction,
      actorId: spellCasterId,
    });
    expect(targetTurn.tag).toBe("resolved");
    if (targetTurn.tag !== "resolved") return;

    const act = spellAct({
      session: battleRuntimeSessionForTest({
        state: targetTurn.state,
        context: baseSession.context,
      }),
      spellId: "burning_hands",
      slotLevel: 2,
    });
    expect(act.subject.actorId).toBe(spellTargetId);
    const save = requireHole(act.initialHoles, "savingThrowOutcome");
    const saveFill = {
      kind: "savingThrowOutcome",
      holeId: save.holeId,
      value: {
        area: {
          originAnchorId: spellTargetId,
          affectedTargetIds: [spellCasterId],
        },
        outcomes: [
          {
            targetId: spellCasterId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ],
      },
    } satisfies Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>;
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: act.subject,
        fills: [saveFill],
      }),
      "rolledDice",
    );
    const penaltyRequest = resolveBattleSubject({
      state: targetTurn.state,
      subject: act.subject,
      fills: [saveFill, damageRollFillWithGroups(damageRoll, [[5, 5, 5, 5]])],
    });
    const penaltyRoll = requireResultHole(penaltyRequest, "rolledDice");
    const reductionRequest = resolveBattleSubject({
      state: targetTurn.state,
      subject: act.subject,
      fills: [
        saveFill,
        damageRollFillWithGroups(damageRoll, [[5, 5, 5, 5]]),
        damageRollFillWithGroups(penaltyRoll, [[4]]),
      ],
    });
    expect(reductionRequest).toMatchObject({ tag: "needsHoles" });
    if (reductionRequest.tag !== "needsHoles") {
      throw new Error("Expected Resistance reduction roll.");
    }
    const reductionRoll = requireSpellDamageReductionHole(
      battleResolutionHolesForTest(reductionRequest),
    );
    expect(reductionRoll.spellDamageReduction).toEqual(
      expect.objectContaining({
        targetId: spellCasterId,
        damageType: "fire",
      }),
    );

    const concentrationRequest = resolveBattleSubject({
      state: targetTurn.state,
      subject: act.subject,
      fills: [
        saveFill,
        damageRollFillWithGroups(damageRoll, [[5, 5, 5, 5]]),
        damageRollFillWithGroups(penaltyRoll, [[4]]),
        damageRollFillWithGroups(reductionRoll, [[3]]),
      ],
    });
    const concentration = requireResultHole(
      concentrationRequest,
      "concentrationSavingThrow",
    );
    expect(Number(concentration.damageAmount)).toBe(5);
    const resolved = resolveBattleSubject({
      state:
        concentrationRequest.tag === "needsHoles"
          ? concentrationRequest.state
          : targetTurn.state,
      subject: act.subject,
      fills: [
        saveFill,
        damageRollFillWithGroups(damageRoll, [[5, 5, 5, 5]]),
        damageRollFillWithGroups(penaltyRoll, [[4]]),
        damageRollFillWithGroups(reductionRoll, [[3]]),
        {
          kind: "concentrationSavingThrow",
          holeId: concentration.holeId,
          value: { succeeded: true, withoutRoll: true as const },
        } satisfies Extract<
          BattleFill,
          { readonly kind: "concentrationSavingThrow" }
        >,
      ],
    });
    expect(resolved.tag).toBe("resolved");
    if (resolved.tag !== "resolved") return;
    expect(Number(requireCombatant(resolved.state, spellCasterId).hp)).toBe(7);
    expect(
      requireCombatant(resolved.state, spellCasterId).activeEffects,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "spellDamageReduction",
          usedThisTurn: true,
        }),
      ]),
    );
  });

  test("failed save subtracts the penalty from direct object spell damage rolls", () => {
    const spell = rayOfEnfeeblementSpell();
    const starryWisp = spellRecord("starry_wisp");
    const objectId = battleObjectId("ray-weakened-starry-wisp-object");
    const baseSession = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      casterClassLevels: [{ className: "wizard", level: 3 }],
      targetSpellcasting: {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "wizard",
          abilityModifier: abilityModifier(3),
        },
        proficiencyBonus: proficiencyBonus(2),
        canCastSpells: true,
        cantrips: [starryWisp],
        preparedSpells: [],
        featurePreparedSpells: [],
        spellAccesses: [],
        spellbookRitualSpellAccesses: [],
        invocationSpellAccesses: [],
        spellSlots: [],
      },
    });
    const cast = resolveRayOfEnfeeblementCast({
      session: baseSession,
      succeeded: false,
    });
    expect(cast.tag).toBe("resolved");
    if (cast.tag !== "resolved") return;
    const targetTurn = endTurn({ state: cast.state, actorId: spellCasterId });
    expect(targetTurn.tag).toBe("resolved");
    if (targetTurn.tag !== "resolved") return;

    const act = spellAct({
      session: battleRuntimeSessionForTest({
        state: targetTurn.state,
        context: baseSession.context,
      }),
      spellId: "starry_wisp",
    });
    expect(act.subject.actorId).toBe(spellTargetId);
    const objectFill = spellObjectTargetFill({
      hole: requireHole(act.initialHoles, "objectTargetChoice"),
      objectId,
      spellId: "starry_wisp",
      casterId: spellTargetId,
      distanceFeet: movementFeet(30),
      enemies: [
        {
          enemyId: spellCasterId,
          distanceFeet: movementFeet(30),
          enemyCanSeeAttacker: true,
        },
      ],
      damageDisposition: { kind: "hitPoints", hitPoints: Hp(10) },
    });
    const attackRoll = requireResultHole(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: act.subject,
        fills: [objectFill],
      }),
      "attackRoll",
    );
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: act.subject,
        fills: [
          objectFill,
          attackRollFill(attackRoll, { total: 18, naturalD20: 12 }),
        ],
      }),
      "rolledDice",
    );
    const penaltyRequest = resolveBattleSubject({
      state: targetTurn.state,
      subject: act.subject,
      fills: [
        objectFill,
        attackRollFill(attackRoll, { total: 18, naturalD20: 12 }),
        damageRollFillWithGroups(damageRoll, [[8]]),
      ],
    });
    const penaltyRoll = requireResultHole(penaltyRequest, "rolledDice");
    expect(
      sourceDamageRollPenaltyHoles(
        penaltyRequest.tag === "needsHoles"
          ? battleResolutionHolesForTest(penaltyRequest)
          : [],
      ),
    ).toHaveLength(1);
    expect(penaltyRoll).toHaveProperty(
      "sourceDamageRollPenalty.damageRollHoleId",
      damageRoll.holeId,
    );

    const resolved = resolveBattleSubject({
      state: targetTurn.state,
      subject: act.subject,
      fills: [
        objectFill,
        attackRollFill(attackRoll, { total: 18, naturalD20: 12 }),
        damageRollFillWithGroups(damageRoll, [[8]]),
        damageRollFillWithGroups(penaltyRoll, [[4]]),
      ],
    });
    expect(resolved).toMatchObject({
      tag: "resolved",
      objectDamages: [
        {
          kind: "hitPoints",
          objectId,
          components: [
            { damageType: "radiant", rolledDamage: damageAmount(4) },
          ],
          rolledDamage: damageAmount(4),
          damageAfterImmunities: damageAmount(4),
          effectiveDamage: damageAmount(4),
          priorHitPoints: Hp(10),
          nextHitPoints: Hp(6),
          destroyed: false,
        },
      ],
    });
  });

  test("failed save rejects stale source-penalty fills on direct spell damage", () => {
    const spell = rayOfEnfeeblementSpell();
    const starryWisp = spellRecord("starry_wisp");
    const baseSession = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      casterClassLevels: [{ className: "wizard", level: 3 }],
      targetSpellcasting: {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "wizard",
          abilityModifier: abilityModifier(3),
        },
        proficiencyBonus: proficiencyBonus(2),
        canCastSpells: true,
        cantrips: [starryWisp],
        preparedSpells: [],
        featurePreparedSpells: [],
        spellAccesses: [],
        spellbookRitualSpellAccesses: [],
        invocationSpellAccesses: [],
        spellSlots: [],
      },
    });
    const cast = resolveRayOfEnfeeblementCast({
      session: baseSession,
      succeeded: false,
    });
    expect(cast.tag).toBe("resolved");
    if (cast.tag !== "resolved") return;
    const targetTurn = endTurn({ state: cast.state, actorId: spellCasterId });
    expect(targetTurn.tag).toBe("resolved");
    if (targetTurn.tag !== "resolved") return;

    const act = spellAct({
      session: battleRuntimeSessionForTest({
        state: targetTurn.state,
        context: baseSession.context,
      }),
      spellId: "starry_wisp",
    });
    expect(act.subject.actorId).toBe(spellTargetId);
    const targetFill = spellTargetFill(
      requireHole(act.initialHoles, "targetChoice"),
      "starry_wisp",
      spellTargetId,
      spellCasterId,
    );
    const attackRoll = requireResultHole(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "attackRoll",
    );
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: act.subject,
        fills: [
          targetFill,
          attackRollFill(attackRoll, { total: 18, naturalD20: 12 }),
        ],
      }),
      "rolledDice",
    );
    const penaltyRequest = resolveBattleSubject({
      state: targetTurn.state,
      subject: act.subject,
      fills: [
        targetFill,
        attackRollFill(attackRoll, { total: 18, naturalD20: 12 }),
        damageRollFillWithGroups(damageRoll, [[8]]),
      ],
    });
    const penaltyRoll = requireResultHole(penaltyRequest, "rolledDice");
    if (!("sourceDamageRollPenalty" in penaltyRoll)) {
      throw new Error("Expected Ray of Enfeeblement damage penalty hole.");
    }
    const stalePenalty = sourceDamageRollPenaltyRollHole({
      effectRef: penaltyRoll.sourceDamageRollPenalty.effectRef,
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        String(rayOfEnfeeblementUnitId),
      ),
      sourceCombatantId: spellCasterId,
      affectedCombatantId: spellTargetId,
      damageRollHoleId: holeId("battle:test:direct-spell-stale-source-penalty"),
      amount: { dice: 1, dieSize: 8 },
    });

    expect(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: act.subject,
        fills: [
          targetFill,
          attackRollFill(attackRoll, { total: 18, naturalD20: 12 }),
          damageRollFillWithGroups(damageRoll, [[8]]),
          damageRollFillWithGroups(penaltyRoll, [[4]]),
          damageRollFillWithGroups(stalePenalty, [[1]]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Source damage roll penalty does not match an active source-side damage penalty.",
    });
  });

  test("failed save subtracts one shared penalty from save-gated object damage rolls", () => {
    const spell = rayOfEnfeeblementSpell();
    const shatter = spellRecord("shatter");
    const objectId = battleObjectId("ray-weakened-shatter-object");
    const baseSession = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      casterClassLevels: [{ className: "wizard", level: 3 }],
      targetPreparedSpells: [shatter],
      targetSpellcasting: {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "wizard",
          abilityModifier: abilityModifier(3),
        },
        proficiencyBonus: proficiencyBonus(2),
        canCastSpells: true,
        cantrips: [],
        preparedSpells: [shatter],
        featurePreparedSpells: [],
        spellAccesses: [],
        spellbookRitualSpellAccesses: [],
        invocationSpellAccesses: [],
        spellSlots: [{ spellLevel: 2, count: 1 }],
      },
    });
    const cast = resolveRayOfEnfeeblementCast({
      session: baseSession,
      succeeded: false,
    });
    expect(cast.tag).toBe("resolved");
    if (cast.tag !== "resolved") return;
    const targetTurn = endTurn({ state: cast.state, actorId: spellCasterId });
    expect(targetTurn.tag).toBe("resolved");
    if (targetTurn.tag !== "resolved") return;

    const act = spellAct({
      session: battleRuntimeSessionForTest({
        state: targetTurn.state,
        context: baseSession.context,
      }),
      spellId: "shatter",
      slotLevel: 2,
    });
    expect(act.subject.actorId).toBe(spellTargetId);
    const save = requireHole(act.initialHoles, "savingThrowOutcome");
    const saveFill = {
      kind: "savingThrowOutcome",
      holeId: save.holeId,
      value: {
        area: {
          kind: "pointOriginSphereObjectDamageArea",
          originAnchor: { kind: "combatant", combatantId: spellTargetId },
          affectedTargetIds: [spellCasterId],
          nonmagicalUnattendedObjectDamageFacts: [
            {
              objectId,
              disposition: { kind: "hitPoints", hitPoints: Hp(20) },
            },
          ],
        },
        outcomes: [
          {
            targetId: spellCasterId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ],
      },
    } satisfies Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>;
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: act.subject,
        fills: [saveFill],
      }),
      "rolledDice",
    );
    const penaltyRequest = resolveBattleSubject({
      state: targetTurn.state,
      subject: act.subject,
      fills: [saveFill, damageRollFillWithGroups(damageRoll, [[5, 5, 5]])],
    });
    const penaltyRoll = requireResultHole(penaltyRequest, "rolledDice");
    expect(
      sourceDamageRollPenaltyHoles(
        penaltyRequest.tag === "needsHoles"
          ? battleResolutionHolesForTest(penaltyRequest)
          : [],
      ),
    ).toHaveLength(1);
    expect(penaltyRoll).toHaveProperty(
      "sourceDamageRollPenalty.damageRollHoleId",
      damageRoll.holeId,
    );
    const concentrationRequest = resolveBattleSubject({
      state: targetTurn.state,
      subject: act.subject,
      fills: [
        saveFill,
        damageRollFillWithGroups(damageRoll, [[5, 5, 5]]),
        damageRollFillWithGroups(penaltyRoll, [[4]]),
      ],
    });
    const concentration = requireResultHole(
      concentrationRequest,
      "concentrationSavingThrow",
    );
    expect(Number(concentration.damageAmount)).toBe(11);

    const resolved = resolveBattleSubject({
      state: targetTurn.state,
      subject: act.subject,
      fills: [
        saveFill,
        damageRollFillWithGroups(damageRoll, [[5, 5, 5]]),
        damageRollFillWithGroups(penaltyRoll, [[4]]),
        {
          kind: "concentrationSavingThrow",
          holeId: concentration.holeId,
          value: { succeeded: true, withoutRoll: true as const },
        } satisfies Extract<
          BattleFill,
          { readonly kind: "concentrationSavingThrow" }
        >,
      ],
    });
    expect(resolved).toMatchObject({
      tag: "resolved",
      objectDamages: [
        {
          kind: "hitPoints",
          objectId,
          components: [
            { damageType: "thunder", rolledDamage: damageAmount(11) },
          ],
          rolledDamage: damageAmount(11),
          damageAfterImmunities: damageAmount(11),
          effectiveDamage: damageAmount(11),
          priorHitPoints: Hp(20),
          nextHitPoints: Hp(9),
          destroyed: false,
        },
      ],
    });
  });

  test("failed save requests one penalty hole for multi-target object-contact damage rolls", () => {
    const spell = rayOfEnfeeblementSpell();
    const heatMetal = spellRecord(heatMetalUnitId);
    const secondContactTargetId = combatantId(
      "ray-heat-metal-second-contact-target",
    );
    const objectId = battleObjectId("ray-weakened-heat-metal-object");
    const baseSession = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      casterClassLevels: [{ className: "wizard", level: 3 }],
      extraTargetIds: [secondContactTargetId],
      targetPreparedSpells: [heatMetal],
      targetSpellcasting: {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "wizard",
          abilityModifier: abilityModifier(3),
        },
        proficiencyBonus: proficiencyBonus(2),
        canCastSpells: true,
        cantrips: [],
        preparedSpells: [heatMetal],
        featurePreparedSpells: [],
        spellAccesses: [],
        spellbookRitualSpellAccesses: [],
        invocationSpellAccesses: [],
        spellSlots: [{ spellLevel: 2, count: 1 }],
      },
    });
    const cast = resolveRayOfEnfeeblementCast({
      session: baseSession,
      succeeded: false,
    });
    expect(cast.tag).toBe("resolved");
    if (cast.tag !== "resolved") return;
    const targetTurn = endTurn({ state: cast.state, actorId: spellCasterId });
    expect(targetTurn.tag).toBe("resolved");
    if (targetTurn.tag !== "resolved") return;

    const act = spellAct({
      session: battleRuntimeSessionForTest({
        state: targetTurn.state,
        context: baseSession.context,
      }),
      spellId: heatMetalUnitId,
      slotLevel: 2,
    });
    expect(act.subject.actorId).toBe(spellTargetId);
    const objectFill = spellManufacturedMetalObjectTargetFill({
      hole: requireHole(act.initialHoles, "objectTargetChoice"),
      objectId,
      spellId: heatMetalUnitId,
      casterId: spellTargetId,
    });
    const contactHole = requireResultHole(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: act.subject,
        fills: [objectFill],
      }),
      "objectContactTargets",
    );
    const contactFill = spellObjectContactTargetsFill({
      hole: contactHole,
      targetIds: [spellCasterId, secondContactTargetId],
      holdingOrWearing: new Map([
        [spellCasterId, "wearing"],
        [secondContactTargetId, "wearing"],
      ]),
    });
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: act.subject,
        fills: [objectFill, contactFill],
      }),
      "rolledDice",
    );
    const penaltyRequest = resolveBattleSubject({
      state: targetTurn.state,
      subject: act.subject,
      fills: [
        objectFill,
        contactFill,
        damageRollFillWithGroups(damageRoll, [[4, 5]]),
      ],
    });
    const penaltyHoles = sourceDamageRollPenaltyHoles(
      penaltyRequest.tag === "needsHoles"
        ? battleResolutionHolesForTest(penaltyRequest)
        : [],
    );
    expect(penaltyHoles).toHaveLength(1);
    expect(penaltyHoles[0]).toHaveProperty(
      "sourceDamageRollPenalty.damageRollHoleId",
      damageRoll.holeId,
    );
    const penaltyHole = penaltyHoles[0];
    if (
      penaltyHole === undefined ||
      !("sourceDamageRollPenalty" in penaltyHole)
    ) {
      throw new Error("Expected Ray of Enfeeblement damage penalty hole.");
    }
    const stalePenaltyHole = sourceDamageRollPenaltyRollHole({
      effectRef: penaltyHole.sourceDamageRollPenalty.effectRef,
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        String(rayOfEnfeeblementUnitId),
      ),
      sourceCombatantId: spellCasterId,
      affectedCombatantId: spellTargetId,
      damageRollHoleId: holeId("battle:test:stale-source-penalty-damage-roll"),
      amount: { dice: 1, dieSize: 8 },
    });
    const extraPenaltyFill = resolveBattleSubject({
      state: targetTurn.state,
      subject: act.subject,
      fills: [
        objectFill,
        contactFill,
        damageRollFillWithGroups(damageRoll, [[4, 5]]),
        damageRollFillWithGroups(penaltyHole, [[3]]),
        damageRollFillWithGroups(stalePenaltyHole, [[1]]),
      ],
    });
    expect(extraPenaltyFill).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Source damage roll penalty does not match an active source-side damage penalty.",
    });

    const noContactFill = spellObjectContactTargetsFill({
      hole: contactHole,
      targetIds: [],
      holdingOrWearing: new Map(),
    });
    const stalePenaltyWithoutDamage = resolveBattleSubject({
      state: targetTurn.state,
      subject: act.subject,
      fills: [
        objectFill,
        noContactFill,
        damageRollFillWithGroups(stalePenaltyHole, [[1]]),
      ],
    });
    expect(stalePenaltyWithoutDamage).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Object-contact damage fills are not valid when no contact creatures are selected.",
    });
  });
});

function targetChoiceHoles(
  holes: readonly BattleHole[],
): Extract<BattleHole, { readonly kind: "targetChoice" }>[] {
  return holes.filter(
    (hole): hole is Extract<BattleHole, { readonly kind: "targetChoice" }> =>
      hole.kind === "targetChoice",
  );
}

function sourceDamageRollPenaltyHoles(
  holes: readonly BattleHole[],
): readonly Extract<BattleHole, { readonly kind: "rolledDice" }>[] {
  return holes.filter(
    (hole): hole is Extract<BattleHole, { readonly kind: "rolledDice" }> =>
      hole.kind === "rolledDice" && "sourceDamageRollPenalty" in hole,
  );
}
