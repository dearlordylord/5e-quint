import { finiteConcentrationForTest } from "./finite-concentration.test-support.ts";
import type { ConditionActiveEffectEndingBy } from "./battle-state-execution.ts";
import { withDerivedConditions } from "./condition-ledger.test-support.ts";
import { givesCondition } from "./active-effect/condition-ledger.ts";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SRDINV29B color_spray
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SRDINV29C entangle
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SRDINV38A sleep
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-SPELL-BLINDNESS-DEAFNESS blindness_deafness
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-SPELL-HOLD-PERSON hold_person
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L19E-02-L5-SAVE-CONDITION-CONTROL hold_monster
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L19E-02-L5-SAVE-CONDITION-CONTROL contagion
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-SPELL-LESSER-RESTORATION lesser_restoration
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-condition-save spell.invocation-sleep-target-admission spell.invocation-direct-condition-removal
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CONDITION_REMOVAL_AND_PROTECTION
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SAVE_GATED_CONDITION_LIFECYCLE
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { PositiveInteger } from "@dnd/shared/types";
import { decodeCreatureImmunityDeclarationSync } from "@dnd/surface/surface/schema";
import type { StatBlockRecord } from "@dnd/surface/surface/types";
import { Schema } from "effect";
import * as Result from "effect/Result";
import { describe, expect, test } from "vitest";
import {
  type ActionSpellAct,
  blindnessDeafnessUnitId,
  colorSprayUnitId,
  contagionUnitId,
  entangleUnitId,
  heroismUnitId,
  holdMonsterDurationTicks,
  holdMonsterUnitId,
  holdPersonDurationTicks,
  holdPersonUnitId,
  lesserRestorationUnitId,
  sleepUnitId,
  spellCasterId,
  spellTargetId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import { HEIGHTENED_METAMAGIC_EFFECT_KIND } from "./battle-reducer/metamagic.ts";
import {
  requireCombatant,
  damageRollFillWithGroups,
  requireHole,
  requireResultHole,
  statBlockWithCreatureType,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { tickDurationEffects } from "./battle-reducer/turn-boundary-lifecycle.ts";
import {
  declineTargetReadiedSpellAfterFailedSave,
  spellBattle,
  spellBattleWithTargetReadiedRay,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  abilityChoiceFill,
  savingThrowOutcomeFill,
  spellConditionChoiceFill,
  spellAct,
  spellHoleInvocation,
  spellTargetFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  spellAdmissionSource,
  spellRecord,
} from "./unit-profile-admission-spell-record.test-support.ts";
import {
  BattleFillSchema,
  BattleHoleSchema,
  breakBattleConcentration,
  combatantId,
  discoverBattleActs,
  endTurn,
  snapshotBattle,
  type BattleFill,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import {
  applyCondition,
  battleCreatureStateWithKnockOutPreservedConditions,
  hasCondition,
  resourceCount,
  selectFailedSaveConditionEffect,
  spellSlotInvocationRef,
  spellSlotLevel,
  supportedPreparedSaveGateConditionProfile,
} from "./unit-profile-admission.test-support.ts";
import {
  assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest,
  battleStateWithAllSpellSlotsExpended,
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectOccurrencesForTest,
  requireCharacterSpellProcedureRefForTest,
  requireOrdinaryFrontier,
  resolveBattleSubject,
} from "./battle-runtime.test-support.ts";

function humanoidImmuneTo(
  condition: "paralyzed" | "poisoned",
): StatBlockRecord {
  const humanoid = statBlockWithCreatureType("humanoid");
  return {
    ...humanoid,
    statBlock: {
      ...humanoid.statBlock,
      hp: { kind: "literal", value: PositiveInteger(50) },
      immunities: decodeCreatureImmunityDeclarationSync({
        conditions: [condition],
      }),
    },
  };
}

function failedSaveFill(
  hole: Parameters<typeof savingThrowOutcomeFill>[0],
): BattleFill {
  return savingThrowOutcomeFill(hole, [
    { targetId: spellTargetId, succeeded: false, withoutRoll: true },
  ]);
}

describe("QMBT14 deterministic save-condition Spell Unit admission", () => {
  test("hold_person is admitted with Humanoid filtering, Paralyzed lifecycle, and Concentration cleanup", () => {
    const spell = spellRecord(holdPersonUnitId);
    const beastId = combatantId("unit-profile-hold-person-beast");
    const secondHumanoidId = combatantId("unit-profile-hold-person-humanoid-2");
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 3, count: 1 }],
      extraTargetIds: [secondHumanoidId],
      statBlockTargets: [
        {
          combatantId: beastId,
          statBlock: statBlockWithCreatureType("beast"),
          initiative: 8,
        },
      ],
    });
    const act = spellAct({
      session,
      spellId: holdPersonUnitId,
      slotLevel: 3,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        spellCasterId,
        spellSlotInvocationRef("hold_person", 3, "saveGatedCondition"),
      ),
      mode: { tag: "cast" },
    });
    const targetHole = requireHole(act.initialHoles, "spellTargetList");
    expect(targetHole).toEqual(
      expect.objectContaining({
        minTargets: 1,
        maxTargets: 2,
      }),
    );
    expect(targetHole.choices).toEqual(
      expect.arrayContaining([spellTargetId, secondHumanoidId]),
    );
    expect(targetHole.choices).not.toContain(beastId);
    expect(spellHoleInvocation(session, [targetHole])).toEqual(
      expect.objectContaining({
        procedure: "saveGatedCondition",
        resource: {
          tag: "spellSlot",
          slotPool: "spellcasting",
          slotLevel: 3,
        },
        ability: "wis",
        targeting: { kind: "targetList", minTargets: 1, maxTargets: 2 },
        targetCreatureTypes: ["humanoid"],
        effect: {
          kind: "fixed",
          condition: "paralyzed",
          expiresAt: {
            kind: "concentration",
            durationTicks: holdPersonDurationTicks,
          },
          escape: null,
          turnStartDamage: null,
          repeatSave: {
            ability: "wis",
            dc: { kind: "caster_spell_save_dc" },
          },
        },
        rangeFeet: 60,
      }),
    );

    const targetFill = spellTargetListFill(
      targetHole,
      spellCasterId,
      holdPersonUnitId,
      [spellTargetId, secondHumanoidId],
    );
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "savingThrowOutcome",
    );
    expect(savingThrow).toEqual(
      expect.objectContaining({
        ability: "wis",
        dc: { kind: "fixed", dc: 13 },
      }),
    );
    const resolved = resolveBattleSubject({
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
          {
            targetId: secondHumanoidId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Hold Person to resolve.");
    }
    expect(
      withDerivedConditions(resolved.state.combatants.get(spellTargetId)),
    ).toMatchObject({
      conditions: expect.objectContaining({ paralyzed: true }),
      activeEffects: [
        expect.objectContaining({
          kind: "condition",
          sourceProcedureRef: act.subject.procedureRef,
          sourceCombatantId: spellCasterId,
          conditions: ["paralyzed"],
          end: expect.objectContaining({
            kind: "endTurnSave",
            save: { ability: "wis", dc: { kind: "caster_spell_save_dc" } },
          }),
          expiresAt: {
            kind: "concentration",
            combatantId: spellCasterId,
            durationTicks: holdPersonDurationTicks,
          },
        }),
      ],
    });
    expect(
      withDerivedConditions(resolved.state.combatants.get(secondHumanoidId)),
    ).toMatchObject({
      conditions: expect.not.objectContaining({ paralyzed: true }),
      activeEffects: [],
    });
    expect(resolved.state.combatants.get(spellCasterId)?.concentration).toEqual(
      {
        sourceProcedureRef: act.subject.procedureRef,
        effectKind: "spellEffect",
      },
    );

    const concentrationBroken = breakBattleConcentration(
      resolved.state,
      spellCasterId,
    );
    expect(
      withDerivedConditions(concentrationBroken.combatants.get(spellTargetId)),
    ).toMatchObject({
      conditions: expect.not.objectContaining({ paralyzed: true }),
      activeEffects: [],
    });

    const paralyzedTarget = requireCombatant(resolved.state, spellTargetId);
    const nearlyExpiredCombatants = new Map(resolved.state.combatants).set(
      spellTargetId,
      {
        ...paralyzedTarget,
        activeEffects: paralyzedTarget.activeEffects.map((effect) =>
          effect.kind === "condition" &&
          effect.end.kind === "endTurnSave" &&
          effect.sourceCombatantId === spellCasterId &&
          effect.expiresAt.kind === "concentration"
            ? {
                ...effect,
                expiresAt: {
                  ...effect.expiresAt,
                  durationTicks: elapsedTimeTicks(1),
                },
              }
            : effect,
        ),
      },
    );
    const expiredCombatants = tickDurationEffects(
      nearlyExpiredCombatants,
    ).value;
    expect(expiredCombatants.get(spellCasterId)?.concentration).toBeNull();
    expect(
      withDerivedConditions(expiredCombatants.get(spellTargetId)),
    ).toMatchObject({
      conditions: expect.not.objectContaining({ paralyzed: true }),
      activeEffects: [],
    });

    const targetTurn = endTurn({
      state: resolved.state,
      actorId: spellCasterId,
    });
    expect(targetTurn).toMatchObject({ tag: "resolved" });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected caster End Turn to resolve.");
    }
    const repeatSave = requireResultHole(
      endTurn({ state: targetTurn.state, actorId: spellTargetId }),
      "savingThrowOutcome",
    );
    expect(repeatSave).toEqual(
      expect.objectContaining({
        conditionEndTurnSave: expect.objectContaining({
          targetId: spellTargetId,
          sourceProcedureRef: act.subject.procedureRef,
          conditions: ["paralyzed"],
        }),
        ability: "wis",
      }),
    );
    const maintained = endTurn({
      state: targetTurn.state,
      actorId: spellTargetId,
      fills: [
        savingThrowOutcomeFill(repeatSave, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    expect(maintained).toMatchObject({ tag: "resolved" });
    if (maintained.tag !== "resolved") {
      throw new Error("Expected failed Hold Person repeat save to resolve.");
    }
    expect(
      withDerivedConditions(maintained.state.combatants.get(spellTargetId)),
    ).toMatchObject({
      conditions: expect.objectContaining({ paralyzed: true }),
      activeEffects: [
        expect.objectContaining({
          kind: "condition",
          conditions: ["paralyzed"],
          end: expect.objectContaining({ kind: "endTurnSave" }),
        }),
      ],
    });
    expect(
      maintained.state.combatants.get(spellCasterId)?.concentration,
    ).not.toBe(null);
    expect(snapshotBattle(maintained.state).currentActorId).toBe(
      secondHumanoidId,
    );
    const ended = endTurn({
      state: targetTurn.state,
      actorId: spellTargetId,
      fills: [
        savingThrowOutcomeFill(repeatSave, [
          {
            targetId: spellTargetId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    expect(ended).toMatchObject({ tag: "resolved" });
    if (ended.tag !== "resolved") {
      throw new Error(
        "Expected successful Hold Person repeat save to resolve.",
      );
    }
    expect(
      withDerivedConditions(ended.state.combatants.get(spellTargetId)),
    ).toMatchObject({
      conditions: expect.not.objectContaining({ paralyzed: true }),
      activeEffects: [],
    });
    expect(ended.state.combatants.get(spellCasterId)?.concentration).toBeNull();
  });

  test("a failed Hold Person save opens the target's readied-spell Reaction", () => {
    const spell = spellRecord(holdPersonUnitId);
    const session = spellBattleWithTargetReadiedRay({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      casterClassLevels: [{ className: "wizard", level: 3 }],
    });
    const act = spellAct({
      session,
      spellId: holdPersonUnitId,
      slotLevel: 2,
    });
    const targetHole = requireHole(act.initialHoles, "spellTargetList");
    const targetFill = spellTargetListFill(
      targetHole,
      spellCasterId,
      holdPersonUnitId,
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
      withDerivedConditions(requireCombatant(declined.state, spellTargetId)),
    ).toMatchObject({
      conditions: expect.objectContaining({ paralyzed: true }),
      activeEffects: [
        expect.objectContaining({
          kind: "condition",
          conditions: ["paralyzed"],
          end: expect.objectContaining({ kind: "endTurnSave" }),
        }),
      ],
    });
  });

  test("Heightened Hold Person requests its target before the saving throw", () => {
    const secondHumanoidId = combatantId("heightened-hold-person-humanoid-2");
    const session = heightenedHoldPersonSession({
      slotLevel: 3,
      targetIds: [spellTargetId, secondHumanoidId],
    });
    const act = heightenedSaveGatedConditionAct(session, holdPersonUnitId);
    const targetHole = requireHole(act.initialHoles, "spellTargetList");
    const targetFill = spellTargetListFill(
      targetHole,
      spellCasterId,
      holdPersonUnitId,
      [spellTargetId, secondHumanoidId],
    );

    const needsHeightenedTarget = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [targetFill],
    });

    expect(needsHeightenedTarget).toMatchObject({ tag: "needsHoles" });
    if (needsHeightenedTarget.tag !== "needsHoles") {
      throw new Error("Expected Heightened Hold Person target hole.");
    }
    expect(battleResolutionHolesForTest(needsHeightenedTarget)).toHaveLength(1);
    expect(
      battleResolutionHolesForTest(needsHeightenedTarget)[0],
    ).toMatchObject({
      kind: "targetChoice",
      label: "Spell Heightened Spell target",
      choices: expect.arrayContaining([spellTargetId, secondHumanoidId]),
    });
    expect(
      battleResolutionHolesForTest(needsHeightenedTarget).some(
        (hole) => hole.kind === "savingThrowOutcome",
      ),
    ).toBe(false);
  });

  test("Heightened hold_person carries Disadvantage only to the selected failed target repeat save", () => {
    const secondHumanoidId = combatantId("heightened-hold-person-humanoid-2");
    const cast = castHeightenedHoldPerson({
      slotLevel: 3,
      targetIds: [spellTargetId, secondHumanoidId],
      heightenedTargetId: spellTargetId,
      failedTargetIds: [spellTargetId, secondHumanoidId],
    });

    expect(requireCombatant(cast, spellTargetId).activeEffects).toContainEqual(
      expect.objectContaining({
        kind: "condition",
        end: expect.objectContaining({
          kind: "endTurnSave",
          heightenedSpellTargetDisadvantage: {
            kind: "heightenedSpellTargetDisadvantage",
          },
        }),
      }),
    );
    expect(
      requireCombatant(cast, secondHumanoidId).activeEffects,
    ).toContainEqual(
      expect.objectContaining({
        kind: "condition",
        end: expect.objectContaining({
          kind: "endTurnSave",
          heightenedSpellTargetDisadvantage: null,
          damageSave: null,
        }),
      }),
    );

    const selectedTurn = endTurn({ state: cast, actorId: spellCasterId });
    if (selectedTurn.tag !== "resolved") {
      throw new Error("Expected caster End Turn to resolve.");
    }
    const selectedRepeatSave = requireResultHole(
      endTurn({ state: selectedTurn.state, actorId: spellTargetId }),
      "savingThrowOutcome",
    );
    expect(selectedRepeatSave.targetRollModes).toContainEqual({
      targetId: spellTargetId,
      rollMode: "disadvantage",
    });
    const selectedEnded = endTurn({
      state: selectedTurn.state,
      actorId: spellTargetId,
      fills: [
        savingThrowOutcomeFill(selectedRepeatSave, [
          {
            targetId: spellTargetId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    if (selectedEnded.tag !== "resolved") {
      throw new Error("Expected selected Hold Person repeat save to resolve.");
    }
    expect(
      withDerivedConditions(
        requireCombatant(selectedEnded.state, spellTargetId),
      ),
    ).toMatchObject({
      conditions: expect.not.objectContaining({ paralyzed: true }),
      activeEffects: [],
    });

    const unselectedRepeatSave = requireResultHole(
      endTurn({ state: selectedEnded.state, actorId: secondHumanoidId }),
      "savingThrowOutcome",
    );
    expect(unselectedRepeatSave.targetRollModes).not.toContainEqual({
      targetId: secondHumanoidId,
      rollMode: "disadvantage",
    });
    const unselectedEnded = endTurn({
      state: selectedEnded.state,
      actorId: secondHumanoidId,
      fills: [
        savingThrowOutcomeFill(unselectedRepeatSave, [
          {
            targetId: secondHumanoidId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    if (unselectedEnded.tag !== "resolved") {
      throw new Error(
        "Expected unselected Hold Person repeat save to resolve.",
      );
    }
    expect(
      withDerivedConditions(
        requireCombatant(unselectedEnded.state, secondHumanoidId),
      ),
    ).toMatchObject({
      conditions: expect.not.objectContaining({ paralyzed: true }),
      activeEffects: [],
    });
  });

  test("hold_person self-target failed save spends resources then immediately breaks Concentration", () => {
    const spell = spellRecord(holdPersonUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const act = spellAct({
      session,
      spellId: holdPersonUnitId,
      slotLevel: 2,
    });
    const targetHole = requireHole(act.initialHoles, "spellTargetList");
    expect(targetHole.choices).toContain(spellCasterId);
    const targetFill = spellTargetListFill(
      targetHole,
      spellCasterId,
      holdPersonUnitId,
      [spellCasterId],
    );
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "savingThrowOutcome",
    );
    const resolved = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        targetFill,
        savingThrowOutcomeFill(savingThrow, [
          {
            targetId: spellCasterId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected self-target Hold Person to resolve.");
    }
    const caster = requireCombatant(resolved.state, spellCasterId);
    expect(withDerivedConditions(caster)).toMatchObject({
      concentration: null,
      conditions: expect.not.objectContaining({ paralyzed: true }),
      activeEffects: [],
    });
    expect(caster.origin.kind).toBe("character");
    if (caster.origin.kind !== "character") {
      throw new Error("Expected Hold Person caster to be a character.");
    }
    expect(caster.origin.spellcasting?.spellSlots).toEqual([
      { slotPool: "spellcasting", spellLevel: 2, count: 1, expended: 1 },
    ]);
    expect(resolved.state.currentTurnResources.actionResources).toEqual([]);
  });

  test("hold_person failed save breaks target Concentration while keeping Paralyzed", () => {
    const spell = spellRecord(holdPersonUnitId);
    const baseSession = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const baseState = baseSession.state;
    const target = requireCombatant(baseState, spellTargetId);
    const targetConcentration = {
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        String(heroismUnitId),
      ),
      effectKind: "spellEffect" as const,
    };
    const concentratingState: BattleState = {
      ...baseState,
      combatants: new Map(baseState.combatants).set(spellTargetId, {
        ...target,
        concentration: targetConcentration,
      }),
    };
    const state = battleStateWithAllocatedEffectOccurrencesForTest({
      state: concentratingState,
      occurrences: [
        {
          kind: "activeEffect",
          ownerId: spellTargetId,
          effect: {
            kind: "turnStartTemporaryHitPoints" as const,
            sourceProcedureRef: battleProcedureExecutionRefForTest(
              String(heroismUnitId),
            ),
            sourceCombatantId: spellTargetId,
            amount: 3,
            expiresAt: finiteConcentrationForTest(spellTargetId, {
              unit: "minute",
              amount: 1,
            }),
          },
        },
      ],
    }).state;
    const session = battleRuntimeSessionForTest({
      state,
      context: baseSession.context,
    });
    const act = spellAct({
      session,
      spellId: holdPersonUnitId,
      slotLevel: 2,
    });
    const targetHole = requireHole(act.initialHoles, "spellTargetList");
    const targetFill = spellTargetListFill(
      targetHole,
      spellCasterId,
      holdPersonUnitId,
      [spellTargetId],
    );
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "savingThrowOutcome",
    );
    const resolved = resolveBattleSubject({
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
    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected target-concentrating Hold Person to resolve.");
    }
    expect(resolved.state.combatants.get(spellCasterId)?.concentration).toEqual(
      {
        sourceProcedureRef: act.subject.procedureRef,
        effectKind: "spellEffect",
      },
    );
    expect(
      withDerivedConditions(resolved.state.combatants.get(spellTargetId)),
    ).toMatchObject({
      concentration: null,
      conditions: expect.objectContaining({ paralyzed: true }),
      activeEffects: [
        expect.objectContaining({
          kind: "condition",
          end: expect.objectContaining({ kind: "endTurnSave" }),
          sourceProcedureRef: act.subject.procedureRef,
        }),
      ],
    });
    expect(
      resolved.state.combatants
        .get(spellTargetId)
        ?.activeEffects.some(
          (effect) =>
            (effect.kind === "conditionImmunity" ||
              effect.kind === "turnStartTemporaryHitPoints") &&
            effect.sourceCombatantId === spellCasterId,
        ),
    ).toBe(false);
  });

  test("hold_person all-success initial save spends resources without stale Concentration", () => {
    const spell = spellRecord(holdPersonUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const act = spellAct({
      session,
      spellId: holdPersonUnitId,
      slotLevel: 2,
    });
    const targetHole = requireHole(act.initialHoles, "spellTargetList");
    const targetFill = spellTargetListFill(
      targetHole,
      spellCasterId,
      holdPersonUnitId,
      [spellTargetId],
    );
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "savingThrowOutcome",
    );
    const resolved = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        targetFill,
        savingThrowOutcomeFill(savingThrow, [
          {
            targetId: spellTargetId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected all-success Hold Person to resolve.");
    }
    const caster = requireCombatant(resolved.state, spellCasterId);
    expect(caster.concentration).toBeNull();
    expect(caster.origin.kind).toBe("character");
    if (caster.origin.kind !== "character") {
      throw new Error("Expected Hold Person caster to be a character.");
    }
    expect(caster.origin.spellcasting?.spellSlots).toEqual([
      { slotPool: "spellcasting", spellLevel: 2, count: 1, expended: 1 },
    ]);
    expect(resolved.state.currentTurnResources.actionResources).toEqual([]);
    expect(
      withDerivedConditions(resolved.state.combatants.get(spellTargetId)),
    ).toMatchObject({
      conditions: expect.not.objectContaining({ paralyzed: true }),
      activeEffects: [],
    });
  });

  test("hold_monster is admitted as a level-5 creature Paralyzed lifecycle without Humanoid filtering", () => {
    const spell = spellRecord(holdMonsterUnitId);
    const beastId = combatantId("unit-profile-hold-monster-beast");
    const undeadId = combatantId("unit-profile-hold-monster-undead");
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 5, count: 1 }],
      statBlockTargets: [
        {
          combatantId: beastId,
          statBlock: statBlockWithCreatureType("beast"),
          initiative: 8,
        },
        {
          combatantId: undeadId,
          statBlock: statBlockWithCreatureType("undead"),
          initiative: 7,
        },
      ],
    });
    const act = spellAct({
      session,
      spellId: holdMonsterUnitId,
      slotLevel: 5,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        spellCasterId,
        spellSlotInvocationRef(holdMonsterUnitId, 5, "saveGatedCondition"),
      ),
      mode: { tag: "cast" },
    });
    const targetHole = requireHole(act.initialHoles, "spellTargetList");
    expect(targetHole).toEqual(
      expect.objectContaining({
        minTargets: 1,
        maxTargets: 1,
      }),
    );
    expect(targetHole.choices).toEqual(
      expect.arrayContaining([spellTargetId, beastId, undeadId]),
    );
    expect(spellHoleInvocation(session, [targetHole])).toEqual(
      expect.objectContaining({
        procedure: "saveGatedCondition",
        resource: {
          tag: "spellSlot",
          slotPool: "spellcasting",
          slotLevel: 5,
        },
        ability: "wis",
        targeting: { kind: "targetList", minTargets: 1, maxTargets: 1 },
        targetCreatureTypes: null,
        effect: {
          kind: "fixed",
          condition: "paralyzed",
          expiresAt: {
            kind: "concentration",
            durationTicks: holdMonsterDurationTicks,
          },
          escape: null,
          turnStartDamage: null,
          repeatSave: {
            ability: "wis",
            dc: { kind: "caster_spell_save_dc" },
          },
        },
        rangeFeet: 90,
      }),
    );

    const sixthLevelSession = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 6, count: 1 }],
    });
    const sixthLevelAct = spellAct({
      session: sixthLevelSession,
      spellId: holdMonsterUnitId,
      slotLevel: 6,
    });
    expect(requireHole(sixthLevelAct.initialHoles, "spellTargetList")).toEqual(
      expect.objectContaining({ minTargets: 1, maxTargets: 2 }),
    );
  });

  test("contagion is admitted as touch save damage with counted Poisoned lifecycle", () => {
    const spell = spellRecord(contagionUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 5, count: 1 }],
      casterClassLevels: [{ className: "cleric", level: 9 }],
    });
    const act = spellAct({
      session,
      spellId: contagionUnitId,
      slotLevel: 5,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        spellCasterId,
        spellSlotInvocationRef(contagionUnitId, 5, "saveGatedDamage"),
      ),
      mode: { tag: "cast" },
    });
    const targetHole = requireHole(act.initialHoles, "targetChoice");
    const abilityHole = requireHole(act.initialHoles, "abilityChoice");
    expect(abilityHole.choices).toEqual([
      "str",
      "dex",
      "con",
      "int",
      "wis",
      "cha",
    ]);
    expect(spellHoleInvocation(session, [abilityHole])).toEqual(
      expect.objectContaining({
        procedure: "saveGatedDamage",
        resource: {
          tag: "spellSlot",
          slotPool: "spellcasting",
          slotLevel: 5,
        },
        castingTime: { kind: "action" },
        ability: "con",
        targeting: { kind: "singleCombatant" },
        damage: {
          expr: { dice: 11, dieSize: 8 },
          damageType: "necrotic",
        },
        successDamage: "none",
        rangeFeet: 5,
        failedSaveConditionEffects: [
          {
            kind: "fixed",
            condition: "poisoned",
            expiresAt: { kind: "duration", durationTicks: 100800 },
            escape: null,
            turnStartDamage: null,
            repeatSave: {
              kind: "counted",
              save: { ability: "con", dc: { kind: "caster_spell_save_dc" } },
              successThreshold: 3,
              failureThreshold: 3,
              savingThrowDisadvantageAbilities: [
                "str",
                "dex",
                "con",
                "int",
                "wis",
                "cha",
              ],
            },
          },
        ],
        failedSaveAbilityChoices: ["str", "dex", "con", "int", "wis", "cha"],
      }),
    );

    const targetFill = spellTargetFill(
      targetHole,
      contagionUnitId,
      spellCasterId,
      spellTargetId,
    );
    expect(
      requireResultHole(
        resolveBattleSubject({
          state: session.state,
          subject: act.subject,
          fills: [targetFill],
        }),
        "abilityChoice",
      ),
    ).toEqual(abilityHole);
    const abilityFill = abilityChoiceFill(abilityHole, "wis");
    const needsSave = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [targetFill, abilityFill],
    });
    const initialSave = requireResultHole(needsSave, "savingThrowOutcome");
    const needsDamage = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        targetFill,
        abilityFill,
        savingThrowOutcomeFill(initialSave, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    const damage = requireResultHole(needsDamage, "rolledDice");
    const resolved = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        targetFill,
        abilityFill,
        savingThrowOutcomeFill(initialSave, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
        damageRollFillWithGroups(damage, [[1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]]),
      ],
    });
    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Contagion to resolve.");
    }

    const poisonedTarget = requireCombatant(resolved.state, spellTargetId);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, poisonedTarget),
        "poisoned",
      ),
    ).toBe(true);
    expect(poisonedTarget.activeEffects).toContainEqual(
      expect.objectContaining({
        kind: "condition",
        sourceProcedureRef: act.subject.procedureRef,
        sourceCombatantId: spellCasterId,
        conditions: ["poisoned"],
        end: expect.objectContaining({
          kind: "countedEndTurnSave",
          save: { ability: "con", dc: { kind: "caster_spell_save_dc" } },
          successes: 0,
          failures: 0,
          successThreshold: 3,
          failureThreshold: 3,
          savingThrowDisadvantageAbility: "wis",
          lockedIn: false,
        }),
        expiresAt: { kind: "duration", durationTicks: 100800 },
      }),
    );

    let successState = resolved.state;
    successState = advanceToContagionTargetTurn(successState);
    successState = resolveContagionTargetEndTurnSave(successState, true);
    expect(contagionEffect(successState)).toEqual(
      expect.objectContaining({
        end: expect.objectContaining({
          successes: 1,
          failures: 0,
          lockedIn: false,
        }),
      }),
    );
    successState = advanceToContagionTargetTurn(successState);
    successState = resolveContagionTargetEndTurnSave(successState, true);
    expect(contagionEffect(successState)).toEqual(
      expect.objectContaining({
        end: expect.objectContaining({
          successes: 2,
          failures: 0,
          lockedIn: false,
        }),
      }),
    );
    successState = advanceToContagionTargetTurn(successState);
    successState = resolveContagionTargetEndTurnSave(successState, true);
    expect(
      hasCondition(
        combatantConditions(
          BATTLE_WITHOUT_AURAS,
          requireCombatant(successState, spellTargetId),
        ),
        "poisoned",
      ),
    ).toBe(false);
    expect(contagionEffect(successState)).toBeUndefined();
  });

  test("hold_person doesn't paralyze a creature whose Stat Block is immune", () => {
    const session = spellBattle({
      preparedSpells: [spellRecord(holdPersonUnitId)],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      targetStatBlock: humanoidImmuneTo("paralyzed"),
    });
    const act = spellAct({
      session,
      spellId: holdPersonUnitId,
      slotLevel: 2,
    });
    const targetFill = spellTargetListFill(
      requireHole(act.initialHoles, "spellTargetList"),
      spellCasterId,
      holdPersonUnitId,
      [spellTargetId],
    );
    const cast = (...fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill, ...fills],
      });
    const resolved = cast(
      failedSaveFill(requireResultHole(cast(), "savingThrowOutcome")),
    );

    if (resolved.tag !== "resolved") {
      throw new Error("Expected Hold Person to resolve.");
    }
    expect(
      requireCombatant(resolved.state, spellTargetId).activeEffects,
    ).toEqual([]);
  });

  test("contagion damages but doesn't poison a creature whose Stat Block is immune", () => {
    const session = spellBattle({
      preparedSpells: [spellRecord(contagionUnitId)],
      spellSlots: [{ spellLevel: 5, count: 1 }],
      casterClassLevels: [{ className: "cleric", level: 9 }],
      targetStatBlock: humanoidImmuneTo("poisoned"),
    });
    const act = spellAct({ session, spellId: contagionUnitId, slotLevel: 5 });
    const choices = [
      spellTargetFill(
        requireHole(act.initialHoles, "targetChoice"),
        contagionUnitId,
        spellCasterId,
        spellTargetId,
      ),
      abilityChoiceFill(requireHole(act.initialHoles, "abilityChoice"), "wis"),
    ];
    const cast = (...fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [...choices, ...fills],
      });
    const save = failedSaveFill(
      requireResultHole(cast(), "savingThrowOutcome"),
    );
    const resolved = cast(
      save,
      damageRollFillWithGroups(requireResultHole(cast(save), "rolledDice"), [
        [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      ]),
    );

    if (resolved.tag !== "resolved") {
      throw new Error("Expected Contagion to resolve.");
    }
    expect(requireCombatant(resolved.state, spellTargetId)).toMatchObject({
      hp: 39,
      activeEffects: [],
    });
  });

  test("contagion requests its failed-save ability choice before the Saving Throw", () => {
    const spell = spellRecord(contagionUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 5, count: 1 }],
      casterClassLevels: [{ className: "cleric", level: 9 }],
    });
    const act = spellAct({
      session,
      spellId: contagionUnitId,
      slotLevel: 5,
    });
    const targetHole = requireHole(act.initialHoles, "targetChoice");
    const targetFill = spellTargetFill(
      targetHole,
      contagionUnitId,
      spellCasterId,
      spellTargetId,
    );

    const awaitingAbilityChoice = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [targetFill],
    });

    expect(awaitingAbilityChoice).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [expect.objectContaining({ kind: "abilityChoice" })],
      },
    });
  });

  test("contagion locks in after three failed repeated saves", () => {
    const spell = spellRecord(contagionUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 5, count: 1 }],
    });
    const act = spellAct({
      session,
      spellId: contagionUnitId,
      slotLevel: 5,
    });
    const targetHole = requireHole(act.initialHoles, "targetChoice");
    const abilityHole = requireHole(act.initialHoles, "abilityChoice");
    const targetFill = spellTargetFill(
      targetHole,
      contagionUnitId,
      spellCasterId,
      spellTargetId,
    );
    const abilityFill = abilityChoiceFill(abilityHole, "con");
    const initialSave = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill, abilityFill],
      }),
      "savingThrowOutcome",
    );
    const needsDamage = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        targetFill,
        abilityFill,
        savingThrowOutcomeFill(initialSave, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    const damage = requireResultHole(needsDamage, "rolledDice");
    const cast = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        targetFill,
        abilityFill,
        savingThrowOutcomeFill(initialSave, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
        damageRollFillWithGroups(damage, [[1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]]),
      ],
    });
    if (cast.tag !== "resolved") {
      throw new Error("Expected Contagion to resolve.");
    }

    let lockedState = cast.state;
    lockedState = advanceToContagionTargetTurn(lockedState);
    lockedState = resolveContagionTargetEndTurnSave(lockedState, false);
    lockedState = advanceToContagionTargetTurn(lockedState);
    lockedState = resolveContagionTargetEndTurnSave(lockedState, false);
    lockedState = advanceToContagionTargetTurn(lockedState);
    lockedState = resolveContagionTargetEndTurnSave(lockedState, false);

    expect(contagionEffect(lockedState)).toEqual(
      expect.objectContaining({
        end: expect.objectContaining({
          successes: 0,
          failures: 3,
          lockedIn: true,
        }),
      }),
    );
    expect(
      hasCondition(
        combatantConditions(
          BATTLE_WITHOUT_AURAS,
          requireCombatant(lockedState, spellTargetId),
        ),
        "poisoned",
      ),
    ).toBe(true);
    const nextTargetTurn = endTurn({
      state: advanceToContagionTargetTurn(lockedState),
      actorId: spellTargetId,
    });
    expect(nextTargetTurn).toMatchObject({ tag: "resolved" });
  });

  test("blindness_deafness is admitted with condition choice and end-turn save lifecycle", () => {
    const spell = spellRecord(blindnessDeafnessUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const act = spellAct({
      session,
      spellId: blindnessDeafnessUnitId,
      slotLevel: 2,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        spellCasterId,
        spellSlotInvocationRef("blindness_deafness", 2, "saveGatedCondition"),
      ),
      mode: { tag: "cast" },
    });
    const targetHole = requireHole(act.initialHoles, "spellTargetList");
    const conditionHole = requireHole(act.initialHoles, "conditionChoice");
    const initialResolution = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [],
    });
    if (initialResolution.tag !== "needsHoles") {
      throw new Error("Expected Blindness/Deafness casting holes.");
    }
    assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
      snapshot: initialResolution.snapshot,
      subject: act.subject,
      holes: battleResolutionHolesForTest(initialResolution),
    });
    expect(targetHole).toEqual(
      expect.objectContaining({
        minTargets: 1,
        maxTargets: 1,
      }),
    );
    expect(conditionHole).toEqual(
      expect.objectContaining({
        choices: ["blinded", "deafened"],
      }),
    );
    expect(spellHoleInvocation(session, [targetHole])).toEqual(
      expect.objectContaining({
        procedure: "saveGatedCondition",
        resource: {
          tag: "spellSlot",
          slotPool: "spellcasting",
          slotLevel: 2,
        },
        ability: "con",
        targeting: { kind: "targetList", minTargets: 1, maxTargets: 1 },
        effect: {
          kind: "choice",
          choices: ["blinded", "deafened"],
          expiresAt: { kind: "duration", durationTicks: 10 },
          escape: null,
          turnStartDamage: null,
          repeatSave: {
            ability: "con",
            dc: { kind: "caster_spell_save_dc" },
          },
        },
        rangeFeet: 120,
      }),
    );

    const targetFill = spellTargetListFill(
      targetHole,
      spellCasterId,
      blindnessDeafnessUnitId,
      [spellTargetId],
    );
    const conditionFill = spellConditionChoiceFill(conditionHole, "deafened");
    expect(
      Result.isSuccess(
        Schema.decodeUnknownResult(BattleHoleSchema)(conditionHole),
      ),
    ).toBe(true);
    expect(
      Result.isSuccess(
        Schema.decodeUnknownResult(BattleFillSchema)(conditionFill),
      ),
    ).toBe(true);
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill, conditionFill],
      }),
      "savingThrowOutcome",
    );
    const resolved = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        targetFill,
        conditionFill,
        savingThrowOutcomeFill(savingThrow, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Blindness/Deafness to resolve.");
    }
    expect(
      withDerivedConditions(resolved.state.combatants.get(spellTargetId)),
    ).toMatchObject({
      conditions: expect.objectContaining({ deafened: true }),
      activeEffects: [
        expect.objectContaining({
          kind: "condition",
          sourceProcedureRef: act.subject.procedureRef,
          sourceCombatantId: spellCasterId,
          conditions: ["deafened"],
          end: expect.objectContaining({
            kind: "endTurnSave",
            save: { ability: "con", dc: { kind: "caster_spell_save_dc" } },
          }),
          expiresAt: { kind: "duration", durationTicks: 10 },
        }),
      ],
    });

    const targetTurn = endTurn({
      state: resolved.state,
      actorId: spellCasterId,
    });
    expect(targetTurn).toMatchObject({ tag: "resolved" });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected caster End Turn to resolve.");
    }
    const repeatSave = requireResultHole(
      endTurn({ state: targetTurn.state, actorId: spellTargetId }),
      "savingThrowOutcome",
    );
    expect(repeatSave).toEqual(
      expect.objectContaining({
        conditionEndTurnSave: expect.objectContaining({
          targetId: spellTargetId,
          sourceProcedureRef: act.subject.procedureRef,
          conditions: ["deafened"],
        }),
        ability: "con",
      }),
    );
    expect(
      Result.isSuccess(
        Schema.decodeUnknownResult(BattleHoleSchema)(repeatSave),
      ),
    ).toBe(true);
    const ended = endTurn({
      state: targetTurn.state,
      actorId: spellTargetId,
      fills: [
        savingThrowOutcomeFill(repeatSave, [
          {
            targetId: spellTargetId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    expect(ended).toMatchObject({ tag: "resolved" });
    if (ended.tag !== "resolved") {
      throw new Error("Expected successful repeat save to resolve.");
    }
    expect(
      withDerivedConditions(ended.state.combatants.get(spellTargetId)),
    ).toMatchObject({
      conditions: expect.not.objectContaining({ deafened: true }),
      activeEffects: [],
    });
  });

  test("save-gated condition selection rejects a condition outside the authored choices", () => {
    const spell = spellRecord(blindnessDeafnessUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      casterClassLevels: [{ className: "wizard", level: 3 }],
    });
    const act = spellAct({
      session,
      spellId: blindnessDeafnessUnitId,
      slotLevel: 2,
    });
    const conditionHole = requireHole(act.initialHoles, "conditionChoice");
    const invocation = spellHoleInvocation(session, [conditionHole]);
    if (invocation.procedure !== "saveGatedCondition") {
      throw new Error("Expected a save-gated condition invocation.");
    }
    if (invocation.effect.kind !== "choice") {
      throw new Error("Expected a choice condition effect.");
    }

    expect(
      selectFailedSaveConditionEffect(invocation.effect, "poisoned"),
    ).toEqual({
      tag: "invalidConditionChoice",
      message: "Condition choice is not available for this spell.",
    });
  });

  test("color_spray is admitted as a self-origin Cone save-gated slot condition spell", () => {
    const spell = spellRecord(colorSprayUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    });
    const act = spellAct({
      session,
      spellId: colorSprayUnitId,
      slotLevel: 1,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      invocation: spellSlotInvocationRef(
        "color_spray",
        1,
        "saveGatedCondition",
      ),
      mode: { tag: "cast" },
    });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");
    expect(savingThrow).toEqual(
      expect.objectContaining({
        label: "Spell self-origin Cone Saving Throw outcomes",
        ability: "con",
        dc: { kind: "fixed", dc: 13 },
      }),
    );
    expect(spellHoleInvocation(session, [savingThrow])).toEqual(
      expect.objectContaining({
        procedure: "saveGatedCondition",
        resource: {
          tag: "spellSlot",
          slotPool: "spellcasting",
          slotLevel: 1,
        },
        ability: "con",
        targeting: { kind: "selfOriginCone", lengthFeet: 15 },
        effect: {
          kind: "fixed",
          condition: "blinded",
          expiresAt: "endOfCasterNextTurn",
          escape: null,
          turnStartDamage: null,
          repeatSave: null,
        },
        rangeFeet: 0,
      }),
    );
    expect(act.initialHoles).toEqual([
      expect.objectContaining({
        kind: "savingThrowOutcome",
        areaChoices: [],
      }),
    ]);
  });
  test("entangle is admitted as a point-origin Cube save-gated slot condition spell", () => {
    const spell = spellRecord(entangleUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    });
    const act = spellAct({
      session,
      spellId: entangleUnitId,
      slotLevel: 1,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      invocation: spellSlotInvocationRef("entangle", 1, "saveGatedCondition"),
      mode: { tag: "cast" },
    });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");
    expect(savingThrow).toEqual(
      expect.objectContaining({
        label: "Spell point-origin Cube Saving Throw outcomes",
        ability: "str",
        dc: { kind: "fixed", dc: 13 },
      }),
    );
    expect(spellHoleInvocation(session, [savingThrow])).toEqual(
      expect.objectContaining({
        procedure: "saveGatedCondition",
        resource: {
          tag: "spellSlot",
          slotPool: "spellcasting",
          slotLevel: 1,
        },
        ability: "str",
        targeting: { kind: "pointOriginCubeExcludingCaster", sideFeet: 20 },
        effect: {
          kind: "fixed",
          condition: "restrained",
          expiresAt: {
            kind: "concentration",
            durationTicks: 10,
          },
          escape: {
            kind: "abilityCheck",
            ability: "str",
            skill: "athletics",
            allowedActor: "target",
            successEnds: "condition",
          },
          turnStartDamage: null,
          repeatSave: null,
        },
        rangeFeet: 90,
      }),
    );
    expect(act.initialHoles).toEqual([
      expect.objectContaining({
        kind: "savingThrowOutcome",
        areaChoices: [],
      }),
    ]);
  });
  test("sleep is admitted as point-origin Sphere target admission", () => {
    const spell = spellRecord(sleepUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    });
    const act = spellAct({
      session,
      spellId: sleepUnitId,
      slotLevel: 1,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      invocation: spellSlotInvocationRef("sleep", 1, "stagedSaveCondition"),
      mode: { tag: "cast" },
    });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");
    expect(savingThrow).toEqual(
      expect.objectContaining({
        label: "Spell point-origin Sphere Saving Throw outcomes",
        ability: "wis",
        dc: { kind: "fixed", dc: 13 },
      }),
    );
    expect(spellHoleInvocation(session, [savingThrow])).toEqual(
      expect.objectContaining({
        procedure: "stagedSaveCondition",
        resource: {
          tag: "spellSlot",
          slotPool: "spellcasting",
          slotLevel: 1,
        },
        ability: "wis",
        targeting: { kind: "pointOriginSphere", radiusFeet: 5 },
        rangeFeet: 60,
      }),
    );
    expect(act.initialHoles).toEqual([
      expect.objectContaining({
        kind: "savingThrowOutcome",
        areaChoices: [],
      }),
    ]);
  });
  test("Sleep rejects pre-resolution admission when its Spell Slot is expended", () => {
    const spell = spellRecord(sleepUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    });
    const act = spellAct({
      session,
      spellId: sleepUnitId,
      slotLevel: 1,
    });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");
    const staleState = battleStateWithAllSpellSlotsExpended(
      session.state,
      spellCasterId,
    );

    expect(
      resolveBattleSubject({
        state: staleState,
        subject: act.subject,
        fills: [
          savingThrowOutcomeFill(savingThrow, [
            {
              targetId: spellTargetId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message:
        "Action-time spell act no longer has its required runtime spell resource.",
    });
  });
  test("a failed Sleep save opens the target's readied-spell Reaction", () => {
    const spell = spellRecord(sleepUnitId);
    const session = spellBattleWithTargetReadiedRay({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    });
    const act = spellAct({
      session,
      spellId: sleepUnitId,
      slotLevel: 1,
    });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");
    const awaitingReaction = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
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
      withDerivedConditions(requireCombatant(declined.state, spellTargetId)),
    ).toMatchObject({
      conditions: expect.objectContaining({ directIncapacitated: true }),
      activeEffects: [
        expect.objectContaining({
          kind: "condition",
          conditions: ["incapacitated"],
          end: expect.objectContaining({
            kind: "shake",
            followUpSave: expect.anything(),
          }),
        }),
      ],
    });
  });
  test("sleep is not admitted through the generic save-gated condition projection", () => {
    const spell = spellRecord(sleepUnitId);
    const spellSlots = [
      {
        slotPool: "spellcasting",
        spellLevel: spellSlotLevel(1),
        count: resourceCount(1),
        expended: resourceCount(0),
        payment: { tag: "slot" as const, slotPool: "spellcasting" as const },
      },
    ];

    expect(
      supportedPreparedSaveGateConditionProfile(
        spellAdmissionSource(spell),
        spellSlots,
      ),
    ).toEqual([]);
  });

  test("lesser_restoration is admitted as Bonus Action direct condition removal", () => {
    const spell = spellRecord(lesserRestorationUnitId);
    const baseSession = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const baseState = baseSession.state;
    const target = requireCombatant(baseState, spellTargetId);
    const paralyzedEffectTemplate = {
      kind: "condition" as const,
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        String(holdPersonUnitId),
      ),
      sourceCombatantId: spellCasterId,
      conditions: ["paralyzed"] as const,
      end: {
        kind: "endTurnSave" as const,
        save: {
          ability: "wis" as const,
          dc: { kind: "caster_spell_save_dc" as const },
        },
        heightenedSpellTargetDisadvantage: null,
        damageSave: null,
      },
      expiresAt: {
        kind: "duration" as const,
        durationTicks: elapsedTimeTicks(10),
      },
      turnStartDamage: null,
      turnRestriction: null,
      speed: null,
    };
    const poisonedEffectTemplate = {
      kind: "condition" as const,
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        String("synthetic_poison_spell"),
      ),
      sourceCombatantId: spellCasterId,
      conditions: ["poisoned"] as const,
      end: {
        kind: "endTurnSave" as const,
        save: {
          ability: "con" as const,
          dc: { kind: "caster_spell_save_dc" as const },
        },
        heightenedSpellTargetDisadvantage: null,
        damageSave: null,
      },
      expiresAt: {
        kind: "duration" as const,
        durationTicks: elapsedTimeTicks(10),
      },
      turnStartDamage: null,
      turnRestriction: null,
      speed: null,
    };
    const affectedTarget = battleCreatureStateWithKnockOutPreservedConditions(
      {
        ...target,
      },
      applyCondition(
        applyCondition(target.standaloneConditions, "paralyzed"),
        "poisoned",
      ),
    );
    const conditionedState: BattleState = {
      ...baseState,
      combatants: new Map(baseState.combatants).set(
        spellTargetId,
        affectedTarget,
      ),
    };
    const allocated = battleStateWithAllocatedEffectOccurrencesForTest({
      state: conditionedState,
      occurrences: [paralyzedEffectTemplate, poisonedEffectTemplate].map(
        (effect) => ({
          kind: "activeEffect" as const,
          ownerId: spellTargetId,
          effect,
        }),
      ),
    });
    const [paralyzedOccurrence, poisonedOccurrence] = allocated.occurrences;
    if (
      paralyzedOccurrence?.kind !== "activeEffect" ||
      paralyzedOccurrence.effect.kind !== "condition" ||
      paralyzedOccurrence.effect.end.kind !== "endTurnSave" ||
      poisonedOccurrence?.kind !== "activeEffect" ||
      poisonedOccurrence.effect.kind !== "condition" ||
      poisonedOccurrence.effect.end.kind !== "endTurnSave"
    ) {
      throw new Error("Expected the allocated condition occurrences.");
    }
    const paralyzedEffect = paralyzedOccurrence.effect;
    const poisonedEffect = poisonedOccurrence.effect;
    const state = allocated.state;
    const session = battleRuntimeSessionForTest({ ...baseSession, state });
    const act = bonusSpellAct({
      session,
      spellId: lesserRestorationUnitId,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "bonusActionSpell",
      actorId: spellCasterId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        spellCasterId,
        spellSlotInvocationRef(
          lesserRestorationUnitId,
          2,
          "directConditionRemoval",
        ),
      ),
      mode: { tag: "cast" },
    });
    const targetHole = requireHole(act.initialHoles, "targetChoice");
    const conditionHole = requireHole(act.initialHoles, "conditionChoice");
    expect(conditionHole.choices).toEqual([
      "blinded",
      "deafened",
      "paralyzed",
      "poisoned",
    ]);
    expect(spellHoleInvocation(session, [conditionHole])).toEqual(
      expect.objectContaining({
        procedure: "directConditionRemoval",
        actionCost: "bonusAction",
        resource: {
          tag: "spellSlot",
          slotPool: "spellcasting",
          slotLevel: 2,
        },
        targeting: { kind: "targetList", minTargets: 1, maxTargets: 1 },
        conditionChoices: ["blinded", "deafened", "paralyzed", "poisoned"],
        rangeFeet: 5,
      }),
    );

    const resolved = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        spellTargetFill(
          targetHole,
          lesserRestorationUnitId,
          spellCasterId,
          spellTargetId,
        ),
        spellConditionChoiceFill(conditionHole, "paralyzed"),
      ],
    });
    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Lesser Restoration to resolve.");
    }
    const cleansed = requireCombatant(resolved.state, spellTargetId);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, cleansed),
        "paralyzed",
      ),
    ).toBe(false);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, cleansed),
        "poisoned",
      ),
    ).toBe(true);
    expect(cleansed.activeEffects).not.toContainEqual(paralyzedEffect);
    expect(cleansed.activeEffects).toContainEqual(poisonedEffect);
    const caster = requireCombatant(resolved.state, spellCasterId);
    expect(caster.origin.kind).toBe("character");
    if (caster.origin.kind !== "character") {
      throw new Error("Expected Lesser Restoration caster to be a character.");
    }
    expect(caster.origin.spellcasting?.spellSlots).toEqual([
      { slotPool: "spellcasting", spellLevel: 2, count: 1, expended: 1 },
    ]);
    expect(resolved.state.currentTurnResources.currentHasBonusAction).toBe(
      false,
    );
    expect(resolved.snapshot.turn.bonusActionQuotaAvailable).toBe(false);
  });

  test("lesser_restoration clears source Concentration when removing the last concentration condition effect", () => {
    const spell = spellRecord(lesserRestorationUnitId);
    const baseSession = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const baseState = baseSession.state;
    const caster = requireCombatant(baseState, spellCasterId);
    const target = requireCombatant(baseState, spellTargetId);
    const paralyzedEffectTemplate = {
      kind: "condition" as const,
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        String(holdPersonUnitId),
      ),
      sourceCombatantId: spellCasterId,
      conditions: ["paralyzed"] as const,
      end: {
        kind: "endTurnSave" as const,
        save: {
          ability: "wis" as const,
          dc: { kind: "caster_spell_save_dc" as const },
        },
        heightenedSpellTargetDisadvantage: null,
        damageSave: null,
      },
      expiresAt: {
        kind: "concentration" as const,
        combatantId: spellCasterId,
        durationTicks: holdPersonDurationTicks,
      },
      turnStartDamage: null,
      turnRestriction: null,
      speed: null,
    };
    const affectedTarget = battleCreatureStateWithKnockOutPreservedConditions(
      {
        ...target,
      },
      applyCondition(target.standaloneConditions, "paralyzed"),
    );
    const concentratingState: BattleState = {
      ...baseState,
      combatants: new Map(baseState.combatants)
        .set(spellCasterId, {
          ...caster,
          concentration: {
            sourceProcedureRef: battleProcedureExecutionRefForTest(
              String(holdPersonUnitId),
            ),
            effectKind: "spellEffect" as const,
          },
        })
        .set(spellTargetId, affectedTarget),
    };
    const allocated = battleStateWithAllocatedEffectOccurrencesForTest({
      state: concentratingState,
      occurrences: [
        {
          kind: "activeEffect",
          ownerId: spellTargetId,
          effect: paralyzedEffectTemplate,
        },
      ],
    });
    const paralyzedOccurrence = allocated.occurrences[0];
    if (
      paralyzedOccurrence?.kind !== "activeEffect" ||
      paralyzedOccurrence.effect.kind !== "condition" ||
      paralyzedOccurrence.effect.end.kind !== "endTurnSave"
    ) {
      throw new Error("Expected the allocated Paralyzed occurrence.");
    }
    const paralyzedEffect = paralyzedOccurrence.effect;
    const state = allocated.state;
    const session = battleRuntimeSessionForTest({
      state,
      context: baseSession.context,
    });
    const act = bonusSpellAct({
      session,
      spellId: lesserRestorationUnitId,
    });
    const targetHole = requireHole(act.initialHoles, "targetChoice");
    const conditionHole = requireHole(act.initialHoles, "conditionChoice");

    const resolved = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        spellTargetFill(
          targetHole,
          lesserRestorationUnitId,
          spellCasterId,
          spellTargetId,
        ),
        spellConditionChoiceFill(conditionHole, "paralyzed"),
      ],
    });
    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Lesser Restoration to resolve.");
    }

    const cleansed = requireCombatant(resolved.state, spellTargetId);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, cleansed),
        "paralyzed",
      ),
    ).toBe(false);
    expect(cleansed.activeEffects).not.toContainEqual(paralyzedEffect);
    expect(
      requireCombatant(resolved.state, spellCasterId).concentration,
    ).toBeNull();
  });
});

type HeightenedHoldPersonSessionInput = {
  readonly slotLevel: 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  readonly targetIds: readonly [typeof spellTargetId, ...CombatantId[]];
};

function heightenedHoldPersonSession(
  input: HeightenedHoldPersonSessionInput,
): ReturnType<typeof spellBattle> {
  const spell = spellRecord(holdPersonUnitId);
  return spellBattle({
    preparedSpells: [spell],
    spellSlots: [{ spellLevel: input.slotLevel, count: 1 }],
    extraTargetIds: input.targetIds.filter(
      (targetId) => targetId !== spellTargetId,
    ),
    casterClassLevels: [{ className: "sorcerer", level: 5 }],
    casterResources: [
      {
        unit: unitLibrary.requireUnit("sorcerer_font_of_magic"),
        pointsRemaining: resourceCount(4),
      },
    ],
    casterMetamagic: {
      sorceryPointResourceUnitId: parseSharedUnitId("sorcerer_font_of_magic"),
      spellUseLimit: "one_per_spell_unless_option_allows_stacking",
      knownOptions: [
        {
          effectKind: HEIGHTENED_METAMAGIC_EFFECT_KIND,
          stackingMode: "one_per_spell",
          sorceryPointCost: resourceCount(2),
        },
      ],
    },
  });
}

function castHeightenedHoldPerson(
  input: HeightenedHoldPersonSessionInput & {
    readonly heightenedTargetId: CombatantId;
    readonly failedTargetIds: readonly CombatantId[];
  },
): BattleState {
  const session = heightenedHoldPersonSession(input);
  const state = session.state;
  const act = heightenedSaveGatedConditionAct(session, holdPersonUnitId);
  const targetHole = requireHole(act.initialHoles, "spellTargetList");
  const heightenedHole = requireHole(act.initialHoles, "targetChoice");
  const targetFill = spellTargetListFill(
    targetHole,
    spellCasterId,
    holdPersonUnitId,
    input.targetIds,
  );
  const heightenedFill = {
    kind: "targetChoice" as const,
    holeId: heightenedHole.holeId,
    value: input.heightenedTargetId,
  };
  const awaitingSave = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [targetFill, heightenedFill],
  });
  const savingThrow = requireResultHole(awaitingSave, "savingThrowOutcome");
  const resolved = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [
      targetFill,
      heightenedFill,
      savingThrowOutcomeFill(
        savingThrow,
        input.targetIds.map((targetId) => ({
          targetId,
          succeeded: !input.failedTargetIds.includes(targetId),
        })),
      ),
    ],
  });
  expect(resolved).toMatchObject({ tag: "resolved" });
  if (resolved.tag !== "resolved") {
    throw new Error("Expected Heightened Hold Person to resolve.");
  }
  return resolved.state;
}

function heightenedSaveGatedConditionAct(
  session: ReturnType<typeof spellBattle>,
  spellId: string,
): ActionSpellAct {
  const act = discoverBattleActs(session).find(
    (candidate): candidate is ActionSpellAct =>
      candidate.subject.tag === "actionSpell" &&
      battleActSpellPresentation(candidate)?.invocation.spellId === spellId &&
      battleActSpellPresentation(candidate)?.invocation.procedure ===
        "saveGatedCondition" &&
      candidate.subject.metamagic?.some(
        (selection) =>
          selection.effectKind === HEIGHTENED_METAMAGIC_EFFECT_KIND,
      ) === true,
  );
  if (act === undefined) {
    throw new Error("Expected Heightened save-gated condition act.");
  }
  return act;
}

function advanceToContagionTargetTurn(state: BattleState): BattleState {
  const targetTurn = endTurn({ state, actorId: spellCasterId });
  expect(targetTurn).toMatchObject({ tag: "resolved" });
  if (targetTurn.tag !== "resolved") {
    throw new Error("Expected caster End Turn before Contagion target turn.");
  }
  return targetTurn.state;
}

function resolveContagionTargetEndTurnSave(
  state: BattleState,
  succeeded: boolean,
): BattleState {
  const activeEffect = contagionEffect(state);
  const needsSave = endTurn({ state, actorId: spellTargetId });
  if (needsSave.tag !== "needsHoles") {
    throw new Error("Expected Contagion counted repeat save.");
  }
  assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
    snapshot: needsSave.snapshot,
    subject: requireOrdinaryFrontier(needsSave).replaySubject,
    holes: battleResolutionHolesForTest(needsSave),
  });
  const repeatSave = requireResultHole(needsSave, "savingThrowOutcome");
  expect(repeatSave).toEqual(
    expect.objectContaining({
      conditionCountedEndTurnSave: expect.objectContaining({
        targetId: spellTargetId,
        sourceProcedureRef: activeEffect?.sourceProcedureRef,
        sourceCombatantId: spellCasterId,
        conditions: ["poisoned"],
      }),
      ability: "con",
    }),
  );
  if (
    activeEffect?.kind === "condition" &&
    activeEffect.end.kind === "countedEndTurnSave" &&
    activeEffect.end.savingThrowDisadvantageAbility === "con"
  ) {
    expect(repeatSave.targetRollModes).toContainEqual({
      targetId: spellTargetId,
      rollMode: "disadvantage",
    });
  } else {
    expect(repeatSave.targetRollModes).not.toContainEqual({
      targetId: spellTargetId,
      rollMode: "disadvantage",
    });
  }
  const ended = endTurn({
    state,
    actorId: spellTargetId,
    fills: [
      savingThrowOutcomeFill(repeatSave, [
        { targetId: spellTargetId, succeeded, withoutRoll: true as const },
      ]),
    ],
  });
  if (ended.tag !== "resolved") {
    throw new Error(
      `Expected Contagion target End Turn to resolve: ${JSON.stringify(ended)}`,
    );
  }
  return ended.state;
}

function contagionEffect(
  state: BattleState,
): ConditionActiveEffectEndingBy<"countedEndTurnSave"> | undefined {
  return requireCombatant(state, spellTargetId).activeEffects.find(
    (effect): effect is ConditionActiveEffectEndingBy<"countedEndTurnSave"> =>
      effect.kind === "condition" &&
      effect.end.kind === "countedEndTurnSave" &&
      effect.sourceCombatantId === spellCasterId &&
      givesCondition(effect, "poisoned"),
  );
}
