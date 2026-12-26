import { BATTLE_WITHOUT_AURAS } from "./condition-ledger.test-support.ts";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest,
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
} from "./battle-runtime.test-support.ts";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3-FOLLOWUP-SLOW-ACTIVE-PENALTIES-RUNTIME slow
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3-FOLLOWUP-SLOW-TURN-AND-SOMATIC-RUNTIME slow
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L3-FOLLOWUP-SLOW-ACTIVE-PENALTIES-RUNTIME slow
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L3-FOLLOWUP-SLOW-TURN-AND-SOMATIC-RUNTIME slow
// UNIT-IDENTITY-REPLAY: L3-FOLLOWUP-SLOW-ACTIVE-PENALTIES-RUNTIME slow doReplaySlowActivePenalties
// UNIT-IDENTITY-REPLAY: L3-FOLLOWUP-SLOW-TURN-AND-SOMATIC-RUNTIME slow doReplaySlowTurnAndSomatic
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-slow-active-penalties
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SLOW_ACTIVE_PENALTIES_LIFECYCLE
import {
  canSpendAction,
  canSpendBonusAction,
} from "@dnd/shared-algebras/action-economy-algebra";
import { abilityModifier } from "@dnd/shared-algebras/armor-class-algebra";
import { proficiencyBonus, Round } from "@dnd/shared/types";
import { Schema } from "effect";
import * as Result from "effect/Result";
import { describe, expect, test } from "vitest";
import { collectedArmorClass } from "./battle-reducer/armor-class-collector.ts";
import { combatantCanTakeReactions } from "./battle-reducer/creature-state.ts";
import { SAVE_GATED_TURN_CONSTRAINT_SOMATIC_FAILURE_PERCENT } from "./battle-reducer/domain-constants.ts";
import { effectiveWalkSpeed } from "./battle-reducer/movement-speed.ts";
import {
  AGAINST_NONMAGICAL_EFFECT,
  savingThrowTargetModifiers,
} from "./battle-reducer/saving-throw-modifier-collector.ts";
import {
  attackRollFill,
  attackTargetFill,
  combatantId,
  commandUnitId,
  discoverBattleActCandidates,
  discoverBattleActs,
  elapsedTimeTicks,
  endTurn,
  expeditiousRetreatUnitId,
  extraAttackBattleUnitRef,
  flamingSphereAreaId,
  flamingSphereRepositionAct,
  flamingSphereRepositionMovementFill,
  greaseUnitId,
  maybeSpellAct,
  requireCombatant,
  requireHole,
  requireResultHole,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  singleTargetSavingThrowOutcomeFill,
  slowUnitId,
  snapshotBattle,
  spellAct,
  spellCasterId,
  spellSlotInvocationRef,
  spellTargetId,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission.test-support.ts";
import type {
  AvailableBattleAct,
  BattleFill,
  BattleHole,
  BattleRuntimeSession,
  BattleSpellSavingThrowOutcomeHole,
  BattleState,
  CombatantId,
} from "./unit-profile-admission.test-support.ts";
import {
  requireCharacterSpellProcedureRefForTest,
  requireOrdinaryFrontier,
  monsterMultiattackStatBlock,
} from "./battle-runtime.test-support.ts";
import {
  withRetainedSpellCastingForTest,
  spellBattle,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  flamingSphereUnitId,
  shillelaghUnitId,
  spiritualWeaponUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import type { BattleSourcedEffectOccurrenceTemplate } from "./effect-execution-ref.ts";
import { BattleCheckpointFrontierEnvelopeSchema } from "./index.ts";

const slowExtraTargetId = combatantId("unit-profile-slow-extra-target");
const slowMultiattackTargetId = combatantId(
  "unit-profile-slow-multiattack-target",
);

describe("Task 12 deterministic Slow active-penalties admission", () => {
  test("Slow admits level-3+ Magic Action casting and applies failed-save active penalties", () => {
    const spell = spellRecord(slowUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [
        { spellLevel: 2, count: 1 },
        { spellLevel: 3, count: 1 },
      ],
      extraTargetIds: [slowExtraTargetId],
    });

    expect(
      maybeSpellAct({ session: state, spellId: slowUnitId, slotLevel: 2 }),
    ).toBe(undefined);
    const act = spellAct({
      session: state,
      spellId: slowUnitId,
      slotLevel: 3,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        state,
        spellCasterId,
        spellSlotInvocationRef(slowUnitId, 3, "saveGatedTurnConstraintBundle"),
      ),
      mode: { tag: "cast" },
    });

    const savingThrow = requireSpellSavingThrowOutcomeHole(act.initialHoles);
    expect(savingThrow).toEqual(
      expect.objectContaining({
        label: "Spell point-origin Cube Saving Throw outcomes",
        ability: "wis",
        dc: { kind: "fixed", dc: 13 },
      }),
    );
    expect(savingThrow).toMatchObject({ outcomeTargeting: "area" });
    expect("spell" in savingThrow).toBe(false);

    const baseTarget = requireCombatant(state.state, spellTargetId);
    const baseArmorClass = Number(collectedArmorClass(state.state, baseTarget));
    const cast = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        slowSavingThrowOutcomeFill(savingThrow, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
          {
            targetId: slowExtraTargetId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    if (cast.tag !== "resolved") {
      throw new Error(`Expected Slow cast to resolve: ${JSON.stringify(cast)}`);
    }

    const target = requireCombatant(cast.state, spellTargetId);
    const savedTarget = requireCombatant(cast.state, slowExtraTargetId);
    expect(target.activeEffects).toEqual([
      expect.objectContaining({
        kind: "saveGatedTurnConstraintBundle",
        sourceProcedureRef: act.subject.procedureRef,
        sourceCombatantId: spellCasterId,
        expiresAt: {
          kind: "concentration",
          combatantId: spellCasterId,
          durationTicks: elapsedTimeTicks(10),
        },
      }),
    ]);
    expect(savedTarget.activeEffects).toEqual([]);
    expect(Number(effectiveWalkSpeed(cast.state, target))).toBe(15);
    expect(Number(collectedArmorClass(cast.state, target))).toBe(
      baseArmorClass - 2,
    );
    expect(
      savingThrowTargetModifiers(
        cast.state,
        { ability: "dex", against: AGAINST_NONMAGICAL_EFFECT },
        "everyCombatant",
      ).targetBonuses,
    ).toEqual([
      {
        kind: "effect",
        targetId: spellTargetId,
        sourceCombatantId: spellCasterId,
        sourceProcedureRef: act.subject.procedureRef,
        bonus: -2,
      },
    ]);
    expect(
      savingThrowTargetModifiers(
        cast.state,
        { ability: "wis", against: AGAINST_NONMAGICAL_EFFECT },
        "everyCombatant",
      ).targetBonuses,
    ).toEqual([]);
    expect(combatantCanTakeReactions(BATTLE_WITHOUT_AURAS, target)).toBe(false);
    expect(requireCombatant(cast.state, spellCasterId).concentration).toEqual({
      sourceProcedureRef: act.subject.procedureRef,
      effectKind: "spellEffect",
    });
  });

  test("Slow rejects generic area save fills without Cube and chosen-creature witnesses", () => {
    const state = spellBattle({
      preparedSpells: [spellRecord(slowUnitId)],
      spellSlots: [{ spellLevel: 3, count: 1 }],
    });
    const act = spellAct({ session: state, spellId: slowUnitId, slotLevel: 3 });
    const savingThrow = requireSpellSavingThrowOutcomeHole(act.initialHoles);

    const cast = resolveBattleSubject({
      state: state.state,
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

    expect(cast).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });
  });

  test("successful end-of-target-turn save removes Slow penalties and clears Concentration", () => {
    const cast = castFailedSlow(
      spellBattle({
        preparedSpells: [spellRecord(slowUnitId)],
        spellSlots: [{ spellLevel: 3, count: 1 }],
      }),
    );
    const slowed = requireCombatant(cast, spellTargetId);
    const slowEffect = slowed.activeEffects.find(
      (effect) => effect.kind === "saveGatedTurnConstraintBundle",
    );
    expect(slowEffect).toBeDefined();
    expect(Number(effectiveWalkSpeed(cast, slowed))).toBe(15);
    expect(combatantCanTakeReactions(BATTLE_WITHOUT_AURAS, slowed)).toBe(false);

    const casterTurnEnded = endTurn({ state: cast, actorId: spellCasterId });
    if (casterTurnEnded.tag !== "resolved") {
      throw new Error("Expected Slow caster End Turn to resolve.");
    }
    const targetTurnNeedsSave = endTurn({
      state: casterTurnEnded.state,
      actorId: spellTargetId,
    });
    expect(targetTurnNeedsSave).toMatchObject({ tag: "needsHoles" });
    if (targetTurnNeedsSave.tag !== "needsHoles") {
      throw new Error("Expected Slow target End Turn to request a save.");
    }
    assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
      snapshot: targetTurnNeedsSave.snapshot,
      subject: requireOrdinaryFrontier(targetTurnNeedsSave).replaySubject,
      holes: battleResolutionHolesForTest(targetTurnNeedsSave),
    });
    const repeatSave = requireSlowEndTurnSaveHole(
      battleResolutionHolesForTest(targetTurnNeedsSave),
    );
    expect(repeatSave).toEqual(
      expect.objectContaining({
        ability: "wis",
        dc: { kind: "fixed", dc: 13 },
        turnConstraintEndTurnSave: {
          targetId: spellTargetId,
          sourceProcedureRef: slowEffect?.sourceProcedureRef,
          sourceCombatantId: spellCasterId,
          save: { ability: "wis", dc: { kind: "caster_spell_save_dc" } },
        },
      }),
    );

    const maintained = endTurn({
      state: casterTurnEnded.state,
      actorId: spellTargetId,
      fills: [
        singleTargetSavingThrowOutcomeFill(repeatSave, spellTargetId, false),
      ],
    });
    if (maintained.tag !== "resolved") {
      throw new Error(
        `Expected failed Slow repeat save to resolve: ${JSON.stringify(maintained)}`,
      );
    }
    const maintainedTarget = requireCombatant(maintained.state, spellTargetId);
    expect(maintainedTarget.activeEffects).toContainEqual(
      expect.objectContaining({ kind: "saveGatedTurnConstraintBundle" }),
    );
    expect(Number(effectiveWalkSpeed(maintained.state, maintainedTarget))).toBe(
      15,
    );
    expect(
      requireCombatant(maintained.state, spellCasterId).concentration,
    ).not.toBeNull();
    expect(snapshotBattle(maintained.state).currentActorId).toBe(spellCasterId);

    const saved = endTurn({
      state: casterTurnEnded.state,
      actorId: spellTargetId,
      fills: [
        singleTargetSavingThrowOutcomeFill(repeatSave, spellTargetId, true),
      ],
    });
    if (saved.tag !== "resolved") {
      throw new Error(
        `Expected Slow repeat save to resolve: ${JSON.stringify(saved)}`,
      );
    }

    const target = requireCombatant(saved.state, spellTargetId);
    expect(target.activeEffects).toEqual([]);
    expect(Number(effectiveWalkSpeed(saved.state, target))).toBe(30);
    expect(combatantCanTakeReactions(BATTLE_WITHOUT_AURAS, target)).toBe(true);
    expect(
      savingThrowTargetModifiers(
        saved.state,
        { ability: "dex", against: AGAINST_NONMAGICAL_EFFECT },
        "everyCombatant",
      ).targetBonuses,
    ).toEqual([]);
    expect(
      requireCombatant(saved.state, spellCasterId).concentration,
    ).toBeNull();
  });

  test("slowed target turn can spend either an Action or a Bonus Action, not both", () => {
    const targetTurn = targetTurnAfterFailedSlow(
      spellBattle({
        preparedSpells: [spellRecord(slowUnitId)],
        spellSlots: [{ spellLevel: 3, count: 1 }],
      }),
    );

    expect(
      targetTurn.state.currentTurnResources.actionOrBonusActionExclusion,
    ).toEqual({
      kind: "restricted",
      choice: "notChosen",
    });
    expect(canSpendAction(targetTurn.state.currentTurnResources, "dodge")).toBe(
      true,
    );
    expect(canSpendBonusAction(targetTurn.state.currentTurnResources)).toBe(
      true,
    );

    const dodge = actionAct(targetTurn, spellTargetId, "dodge");
    const dodged = resolveBattleSubject({
      state: targetTurn.state,
      subject: dodge.subject,
      fills: [],
    });
    if (dodged.tag !== "resolved") {
      throw new Error(
        `Expected slowed Dodge to resolve: ${JSON.stringify(dodged)}`,
      );
    }

    expect(dodged.state.currentTurnResources.actionResources).toEqual([]);
    expect(dodged.state.currentTurnResources.currentHasBonusAction).toBe(true);
    expect(
      dodged.state.currentTurnResources.actionOrBonusActionExclusion,
    ).toEqual({
      kind: "restricted",
      choice: "action",
    });
    expect(canSpendAction(dodged.state.currentTurnResources, "attack")).toBe(
      false,
    );
    expect(canSpendBonusAction(dodged.state.currentTurnResources)).toBe(false);
  });

  test("Slow applied to the current actor immediately reconciles prior Action spending", () => {
    const state = spellBattle({
      preparedSpells: [spellRecord(slowUnitId)],
      spellSlots: [{ spellLevel: 3, count: 1 }],
    });
    const act = spellAct({ session: state, spellId: slowUnitId, slotLevel: 3 });
    const savingThrow = requireSpellSavingThrowOutcomeHole(act.initialHoles);

    const cast = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        slowSavingThrowOutcomeFill(savingThrow, [
          {
            targetId: spellCasterId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    if (cast.tag !== "resolved") {
      throw new Error(
        `Expected self-targeted Slow cast to resolve: ${JSON.stringify(cast)}`,
      );
    }

    expect(requireCombatant(cast.state, spellCasterId).activeEffects).toEqual([
      expect.objectContaining({ kind: "saveGatedTurnConstraintBundle" }),
    ]);
    expect(cast.state.currentTurnResources.actionResources).toEqual([]);
    expect(cast.state.currentTurnResources.currentHasBonusAction).toBe(true);
    expect(
      cast.state.currentTurnResources.actionOrBonusActionExclusion,
    ).toEqual({
      kind: "restricted",
      choice: "action",
    });
    expect(canSpendAction(cast.state.currentTurnResources, "attack")).toBe(
      false,
    );
    expect(canSpendBonusAction(cast.state.currentTurnResources)).toBe(false);
    expect(
      discoverBattleActCandidates(cast.state).some(
        (candidate) =>
          candidate.subject.actorId === spellCasterId &&
          (candidate.subject.tag === "action" ||
            candidate.subject.tag === "bonusAction"),
      ),
    ).toBe(false);
  });

  test("slowed target Attack action does not open an Extra Attack slot", () => {
    const targetTurn = targetTurnAfterFailedSlow(
      spellBattle({
        preparedSpells: [spellRecord(slowUnitId)],
        spellSlots: [{ spellLevel: 3, count: 1 }],
        targetAttack: zeroAbilityWeaponAttack("weapon_club"),
        targetUnitRefs: [extraAttackBattleUnitRef()],
      }),
    );

    const attack = actionAct(targetTurn, spellTargetId, "attack", "Club");
    const targetHole = requireResultHole(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: attack.subject,
        fills: [],
      }),
      "targetChoice",
    );
    const targetFill = attackTargetFill(
      targetHole,
      spellTargetId,
      spellCasterId,
    );
    const attackRoll = requireResultHole(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: attack.subject,
        fills: [targetFill],
      }),
      "attackRoll",
    );
    const attacked = resolveBattleSubject({
      state: targetTurn.state,
      subject: attack.subject,
      fills: [
        targetFill,
        attackRollFill(attackRoll, { total: 1, naturalD20: 1 }),
      ],
    });
    if (attacked.tag !== "resolved") {
      throw new Error(
        `Expected slowed Attack action to resolve: ${JSON.stringify(attacked)}`,
      );
    }

    expect(
      attacked.state.currentTurnResources.actionResources.filter(
        (resource) => resource.source === "classFeatureExtraAttack",
      ),
    ).toEqual([]);
    expect(canSpendAction(attacked.state.currentTurnResources, "attack")).toBe(
      false,
    );
  });

  test("slowed Stat Block Multiattack allows one chosen listed dispatch", () => {
    const targetTurn = statBlockTargetTurnAfterFailedSlow();

    const multiattack = actionAct(
      targetTurn,
      slowMultiattackTargetId,
      "multiattack",
    );
    const resolved = resolveBattleSubject({
      state: targetTurn.state,
      subject: multiattack.subject,
      fills: [],
    });
    if (resolved.tag !== "resolved") {
      throw new Error(
        `Expected slowed Stat Block Multiattack to resolve: ${JSON.stringify(resolved)}`,
      );
    }

    const [multiattackChoiceResource] =
      resolved.state.currentTurnResources.actionResources.filter(
        (resource) => resource.source === "statBlockMultiattack",
      );
    expect(multiattackChoiceResource).toMatchObject({
      dispatch: { kind: "oneListedChoice" },
    });
    expect(
      multiattackChoiceResource?.source === "statBlockMultiattack" &&
        multiattackChoiceResource.dispatch.kind === "oneListedChoice"
        ? multiattackChoiceResource.dispatch.attackProcedureRefs
        : [],
    ).toHaveLength(3);
    expect(canSpendAction(resolved.state.currentTurnResources, "attack")).toBe(
      true,
    );
    expect(canSpendBonusAction(resolved.state.currentTurnResources)).toBe(
      false,
    );
    const activated = battleRuntimeSessionForTest({
      ...targetTurn,
      state: resolved.state,
    });
    expect(
      discoverBattleActs(activated).some(
        (candidate) =>
          candidate.subject.tag === "action" &&
          candidate.subject.actorId === slowMultiattackTargetId &&
          candidate.subject.action === "attack",
      ),
    ).toBe(true);
    const selectedDispatch = actionAct(
      activated,
      slowMultiattackTargetId,
      "attack",
      "Shortbow",
    );
    const targetHole = requireResultHole(
      resolveBattleSubject({
        state: activated.state,
        subject: selectedDispatch.subject,
        fills: [],
      }),
      "targetChoice",
    );
    const targetFill = attackTargetFill(
      targetHole,
      slowMultiattackTargetId,
      spellCasterId,
    );
    const attackRoll = requireResultHole(
      resolveBattleSubject({
        state: activated.state,
        subject: selectedDispatch.subject,
        fills: [targetFill],
      }),
      "attackRoll",
    );
    const dispatched = resolveBattleSubject({
      state: activated.state,
      subject: selectedDispatch.subject,
      fills: [
        targetFill,
        attackRollFill(attackRoll, { total: 1, naturalD20: 1 }),
      ],
    });
    if (dispatched.tag !== "resolved") {
      throw new Error(
        `Expected one chosen slowed Multiattack dispatch to resolve: ${JSON.stringify(dispatched)}`,
      );
    }
    expect(
      dispatched.state.currentTurnResources.actionResources.filter(
        (resource) => resource.source === "statBlockMultiattack",
      ),
    ).toEqual([]);
    expect(
      discoverBattleActCandidates(dispatched.state).some(
        (candidate) =>
          candidate.subject.tag === "action" &&
          candidate.subject.actorId === slowMultiattackTargetId &&
          candidate.subject.action === "attack",
      ),
    ).toBe(false);
  });

  test("a slowed target's low-level Flaming Sphere interaction prevents a later Action", () => {
    const slowedTargetTurn = targetTurnAfterFailedSlow(
      spellBattle({
        preparedSpells: [spellRecord(slowUnitId)],
        spellSlots: [{ spellLevel: 3, count: 1 }],
        targetClassLevels: [{ className: "wizard", level: 3 }],
        targetSpellcasting: {
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "wizard",
            abilityModifier: abilityModifier(3),
          },
          proficiencyBonus: proficiencyBonus(2),
          canCastSpells: true,
          cantrips: [],
          preparedSpells: [spellRecord(flamingSphereUnitId)],
          featurePreparedSpells: [],
          spellAccesses: [],
          spellbookRitualSpellAccesses: [],
          invocationSpellAccesses: [],
          spellSlots: [{ spellLevel: 2, count: 1 }],
        },
      }),
    );
    const persistentAreaSaveDamage =
      syntheticTargetOwnedFlamingSphereInteraction(
        requireCharacterSpellProcedureRefForTest(
          slowedTargetTurn,
          spellTargetId,
          spellSlotInvocationRef(
            flamingSphereUnitId,
            2,
            "persistentAreaSaveDamage",
          ),
        ),
      );
    const slowedTarget = requireCombatant(
      slowedTargetTurn.state,
      spellTargetId,
    );
    const stateWithConcentration = {
      ...slowedTargetTurn.state,
      combatants: new Map(slowedTargetTurn.state.combatants).set(
        spellTargetId,
        {
          ...slowedTarget,
          concentration: {
            sourceProcedureRef: persistentAreaSaveDamage.sourceProcedureRef,
            effectKind: "spellEffect" as const,
          },
        },
      ),
    };
    const targetTurn = battleRuntimeSessionForTest({
      ...slowedTargetTurn,
      state: battleStateWithAllocatedEffectForTest({
        state: stateWithConcentration,
        ownerId: spellTargetId,
        effect: persistentAreaSaveDamage,
      }),
    });

    const reposition = flamingSphereRepositionAct(targetTurn, spellTargetId);
    const movement = requireHole(
      reposition.initialHoles,
      "movableZoneRepositionMovement",
    );
    const moved = resolveBattleSubject({
      state: targetTurn.state,
      subject: reposition.subject,
      fills: [flamingSphereRepositionMovementFill(movement)],
    });
    if (moved.tag !== "resolved") {
      throw new Error(
        `Expected slowed Flaming Sphere reposition to resolve: ${JSON.stringify(moved)}`,
      );
    }

    expect(moved.state.currentTurnResources.actionResources).toEqual([
      { kind: "action", source: "turn" },
    ]);
    expect(moved.state.currentTurnResources.currentHasBonusAction).toBe(false);
    expect(
      moved.state.currentTurnResources.actionOrBonusActionExclusion,
    ).toEqual({
      kind: "restricted",
      choice: "bonusAction",
    });
    expect(canSpendAction(moved.state.currentTurnResources, "dodge")).toBe(
      false,
    );
    expect(canSpendBonusAction(moved.state.currentTurnResources)).toBe(false);
    expect(
      discoverBattleActCandidates(moved.state).some(
        (candidate) =>
          candidate.subject.tag === "action" &&
          candidate.subject.actorId === spellTargetId,
      ),
    ).toBe(false);
  });

  test("slowed Somatic spell cast asks for chance outcome and a failed outcome spends only cast resources", () => {
    const targetTurn = targetTurnAfterFailedSlow(
      spellBattle({
        preparedSpells: [spellRecord(slowUnitId)],
        spellSlots: [{ spellLevel: 3, count: 1 }],
        targetPreparedSpells: [spellRecord(expeditiousRetreatUnitId)],
      }),
    );

    const act = spellActForActor(
      targetTurn,
      spellTargetId,
      expeditiousRetreatUnitId,
    );
    const slowChance = requireSlowSomaticSpellFailureHole(act.initialHoles);
    const slowEffect = requireCombatant(
      targetTurn.state,
      spellTargetId,
    ).activeEffects.find(
      (effect) => effect.kind === "saveGatedTurnConstraintBundle",
    );
    expect(slowEffect).toBeDefined();
    expect(slowChance).toEqual(
      expect.objectContaining({
        actorId: spellTargetId,
        sourceProcedureRef: act.subject.procedureRef,
        failurePercent: SAVE_GATED_TURN_CONSTRAINT_SOMATIC_FAILURE_PERCENT,
        activeEffectSources: [
          {
            sourceProcedureRef: slowEffect?.sourceProcedureRef,
            sourceCombatantId: spellCasterId,
          },
        ],
      }),
    );
    const snapshot = snapshotBattle(targetTurn.state);
    const focusedEnvelope = {
      checkpoint: snapshot,
      frontier: {
        kind: "acts" as const,
        acts: [{ subject: act.subject, initialHoles: act.initialHoles }],
      },
    };
    assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
      snapshot,
      subject: act.subject,
      holes: act.initialHoles,
    });
    const wrongOwnerHoles = act.initialHoles.map((hole) =>
      hole.kind === "turnConstraintSomaticSpellFailureOutcome"
        ? {
            ...hole,
            activeEffectSources: hole.activeEffectSources.map((source) => ({
              ...source,
              sourceCombatantId: spellTargetId,
            })),
          }
        : hole,
    );
    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(BattleCheckpointFrontierEnvelopeSchema)({
          ...Schema.encodeSync(BattleCheckpointFrontierEnvelopeSchema)(
            focusedEnvelope,
          ),
          frontier: {
            ...focusedEnvelope.frontier,
            acts: focusedEnvelope.frontier.acts.map((candidate) => ({
              ...candidate,
              initialHoles: wrongOwnerHoles,
            })),
          },
        }),
      ),
    ).toBe(true);

    const failed = resolveBattleSubject({
      state: targetTurn.state,
      subject: act.subject,
      fills: [slowSomaticSpellFailureFill(slowChance, true)],
    });
    if (failed.tag !== "resolved") {
      throw new Error(
        `Expected failed slowed Somatic spell cast to resolve: ${JSON.stringify(failed)}`,
      );
    }

    const target = requireCombatant(failed.state, spellTargetId);
    expect(target.activeEffects).toEqual([
      expect.objectContaining({ kind: "saveGatedTurnConstraintBundle" }),
    ]);
    expect(failed.state.currentTurnResources.actionResources).toEqual([
      { kind: "action", source: "turn" },
    ]);
    expect(failed.state.currentTurnResources.currentHasBonusAction).toBe(false);
    expect(
      failed.state.currentTurnResources.actionOrBonusActionExclusion,
    ).toEqual({
      kind: "restricted",
      choice: "bonusAction",
    });
    expect(
      failed.state.currentTurnResources.spellSlotUsesThisTurn,
    ).toContainEqual({
      kind: "committed",
      combatantId: spellTargetId,
    });
  });

  test("the Slow Somatic outcome gates a Shillelagh weapon override", () => {
    const targetTurn = targetTurnAfterFailedSlow(
      spellBattle({
        preparedSpells: [spellRecord(slowUnitId)],
        spellSlots: [{ spellLevel: 3, count: 1 }],
        casterClassLevels: [{ className: "wizard", level: 5 }],
        targetAttack: zeroAbilityWeaponAttack("weapon_quarterstaff"),
        targetClassLevels: [{ className: "druid", level: 1 }],
        targetSpellcasting: {
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "druid",
            abilityModifier: abilityModifier(3),
          },
          proficiencyBonus: proficiencyBonus(2),
          canCastSpells: true,
          cantrips: [spellRecord(shillelaghUnitId)],
          preparedSpells: [],
          featurePreparedSpells: [],
          spellAccesses: [],
          spellbookRitualSpellAccesses: [],
          invocationSpellAccesses: [],
          spellSlots: [],
        },
      }),
    );
    const act = spellActForActor(targetTurn, spellTargetId, shillelaghUnitId);
    const slowChance = requireSlowSomaticSpellFailureHole(act.initialHoles);

    const failed = resolveBattleSubject({
      state: targetTurn.state,
      subject: act.subject,
      fills: [slowSomaticSpellFailureFill(slowChance, true)],
    });

    if (failed.tag !== "resolved") {
      throw new Error("Expected failed slowed Shillelagh to resolve.");
    }
    expect(
      requireCombatant(failed.state, spellTargetId).activeEffects,
    ).not.toContainEqual(
      expect.objectContaining({ kind: "spellWeaponAttackOverride" }),
    );
    expect(failed.state.currentTurnResources.currentHasBonusAction).toBe(false);

    expect(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: act.subject,
        fills: [
          slowSomaticSpellFailureFill(slowChance, true),
          {
            kind: "targetChoice",
            holeId: slowChance.holeId,
            value: spellCasterId,
          },
        ],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });

    const resolved = resolveBattleSubject({
      state: targetTurn.state,
      subject: act.subject,
      fills: [slowSomaticSpellFailureFill(slowChance, false)],
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected slowed Shillelagh to resolve after success.");
    }
    expect(
      requireCombatant(resolved.state, spellTargetId).activeEffects,
    ).toContainEqual(
      expect.objectContaining({ kind: "spellWeaponAttackOverride" }),
    );
  });

  test("a failed Slow Somatic outcome stops an Action spell before its target holes", () => {
    const targetTurn = targetTurnAfterFailedSlow(
      spellBattle({
        preparedSpells: [spellRecord(slowUnitId)],
        spellSlots: [{ spellLevel: 3, count: 1 }],
        casterClassLevels: [{ className: "wizard", level: 5 }],
        targetClassLevels: [{ className: "wizard", level: 1 }],
        targetPreparedSpells: [spellRecord(greaseUnitId)],
      }),
    );
    const act = spellActForActor(targetTurn, spellTargetId, greaseUnitId);
    const slowChance = requireSlowSomaticSpellFailureHole(act.initialHoles);

    const failed = resolveBattleSubject({
      state: targetTurn.state,
      subject: act.subject,
      fills: [slowSomaticSpellFailureFill(slowChance, true)],
    });
    if (failed.tag !== "resolved") {
      throw new Error("Expected failed slowed Grease cast to resolve.");
    }
    expect(
      requireCombatant(failed.state, spellTargetId).activeEffects,
    ).not.toContainEqual(
      expect.objectContaining({ kind: "persistentAreaSaveCondition" }),
    );
    expect(failed.state.currentTurnResources.actionResources).toEqual([]);
    expect(
      failed.state.currentTurnResources.spellSlotUsesThisTurn,
    ).toContainEqual(
      expect.objectContaining({
        kind: "committed",
        combatantId: spellTargetId,
      }),
    );
  });

  test("a failed Slow Somatic outcome stops Spiritual Weapon before its target holes", () => {
    const targetTurn = targetTurnAfterFailedSlow(
      spellBattle({
        preparedSpells: [spellRecord(slowUnitId)],
        spellSlots: [{ spellLevel: 3, count: 1 }],
        casterClassLevels: [{ className: "wizard", level: 5 }],
        targetClassLevels: [{ className: "cleric", level: 3 }],
        targetSpellcasting: {
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "cleric",
            abilityModifier: abilityModifier(3),
          },
          proficiencyBonus: proficiencyBonus(2),
          canCastSpells: true,
          cantrips: [],
          preparedSpells: [spellRecord(spiritualWeaponUnitId)],
          featurePreparedSpells: [],
          spellAccesses: [],
          spellbookRitualSpellAccesses: [],
          invocationSpellAccesses: [],
          spellSlots: [{ spellLevel: 2, count: 1 }],
        },
      }),
    );
    const act = spellActForActor(
      targetTurn,
      spellTargetId,
      spiritualWeaponUnitId,
    );
    const slowChance = requireSlowSomaticSpellFailureHole(act.initialHoles);

    const failed = resolveBattleSubject({
      state: targetTurn.state,
      subject: act.subject,
      fills: [slowSomaticSpellFailureFill(slowChance, true)],
    });
    if (failed.tag !== "resolved") {
      throw new Error("Expected failed slowed Spiritual Weapon to resolve.");
    }
    expect(
      requireCombatant(failed.state, spellTargetId).activeEffects,
    ).not.toContainEqual(
      expect.objectContaining({ kind: "spatialMeleeSpellAttackProxy" }),
    );
    expect(failed.state.currentTurnResources.currentHasBonusAction).toBe(false);
    expect(
      failed.state.currentTurnResources.spellSlotUsesThisTurn,
    ).toContainEqual(
      expect.objectContaining({
        kind: "committed",
        combatantId: spellTargetId,
      }),
    );
  });

  test("slowed spell cast without an effective Somatic component does not ask for the Slow chance outcome", () => {
    const targetTurn = targetTurnAfterFailedSlow(
      spellBattle({
        preparedSpells: [spellRecord(slowUnitId)],
        spellSlots: [{ spellLevel: 3, count: 1 }],
        targetPreparedSpells: [spellRecord(commandUnitId)],
      }),
    );

    const act = spellActForActor(targetTurn, spellTargetId, commandUnitId);

    expect(
      act.initialHoles.some(
        (hole) => hole.kind === "turnConstraintSomaticSpellFailureOutcome",
      ),
    ).toBe(false);
  });

  test("Slow recast replaces its admitted occurrence and preserves a low-level unrelated occurrence", () => {
    const base = spellBattle({
      preparedSpells: [spellRecord(slowUnitId)],
      spellSlots: [{ spellLevel: 3, count: 2 }],
    });
    const firstAct = spellAct({
      session: base,
      spellId: slowUnitId,
      slotLevel: 3,
    });
    const firstSavingThrow = requireSpellSavingThrowOutcomeHole(
      firstAct.initialHoles,
    );
    const firstCast = resolveBattleSubject({
      state: base.state,
      subject: firstAct.subject,
      fills: [
        slowSavingThrowOutcomeFill(firstSavingThrow, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    if (firstCast.tag !== "resolved") {
      throw new Error("Expected initial Slow cast to resolve.");
    }
    const firstEffect = requireCombatant(
      firstCast.state,
      spellTargetId,
    ).activeEffects.find(
      (effect) => effect.kind === "saveGatedTurnConstraintBundle",
    );
    if (firstEffect?.kind !== "saveGatedTurnConstraintBundle") {
      throw new Error("Expected initial admitted Slow occurrence.");
    }
    const targetTurn = endTurn({
      state: firstCast.state,
      actorId: spellCasterId,
    });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected first Slow caster turn to end.");
    }
    const repeatSaveFrontier = endTurn({
      state: targetTurn.state,
      actorId: spellTargetId,
    });
    if (repeatSaveFrontier.tag !== "needsHoles") {
      throw new Error("Expected Slow repeat-save frontier.");
    }
    const repeatSave = requireSlowEndTurnSaveHole(
      battleResolutionHolesForTest(repeatSaveFrontier),
    );
    const casterTurn = endTurn({
      state: targetTurn.state,
      actorId: spellTargetId,
      fills: [
        singleTargetSavingThrowOutcomeFill(repeatSave, spellTargetId, false),
      ],
    });
    if (casterTurn.tag !== "resolved") {
      throw new Error("Expected failed Slow repeat save to resolve.");
    }
    const retained = withRetainedSpellCastingForTest(
      casterTurn.state,
      spellTargetId,
      spellRecord(slowUnitId),
      3,
    );
    const unrelatedSource = retained.sourceProcedureRef;
    const target = requireCombatant(retained.state, spellTargetId);
    const targetConcentratingState = {
      ...retained.state,
      combatants: new Map(retained.state.combatants).set(spellTargetId, {
        ...target,
        concentration: {
          sourceProcedureRef: unrelatedSource,
          effectKind: "spellEffect" as const,
        },
      }),
    };
    const stateWithUnrelated = battleStateWithAllocatedEffectForTest({
      state: targetConcentratingState,
      ownerId: spellTargetId,
      effect: {
        kind: "saveGatedTurnConstraintBundle",
        sourceProcedureRef: unrelatedSource,
        sourceCombatantId: spellTargetId,
        expiresAt: {
          kind: "concentration",
          combatantId: spellTargetId,
          durationTicks: elapsedTimeTicks(60),
        },
      },
    });
    const unrelatedEffect = requireCombatant(
      stateWithUnrelated,
      spellTargetId,
    ).activeEffects.find(
      (effect) =>
        effect.kind === "saveGatedTurnConstraintBundle" &&
        effect.sourceProcedureRef === unrelatedSource,
    );
    if (unrelatedEffect?.kind !== "saveGatedTurnConstraintBundle") {
      throw new Error("Expected unrelated synthetic Slow occurrence.");
    }
    const recastSession = battleRuntimeSessionForTest({
      ...base,
      state: stateWithUnrelated,
    });
    const act = spellAct({
      session: recastSession,
      spellId: slowUnitId,
      slotLevel: 3,
    });
    const savingThrow = requireSpellSavingThrowOutcomeHole(act.initialHoles);
    const resolved = resolveBattleSubject({
      state: recastSession.state,
      subject: act.subject,
      fills: [
        slowSavingThrowOutcomeFill(savingThrow, [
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
      throw new Error("Expected Slow recast to resolve.");
    }
    const effects = requireCombatant(
      resolved.state,
      spellTargetId,
    ).activeEffects;
    expect(effects).toHaveLength(2);
    const replacement = effects.find(
      (effect) =>
        effect.kind === "saveGatedTurnConstraintBundle" &&
        effect.sourceProcedureRef === act.subject.procedureRef,
    );
    expect(replacement?.effectRef).not.toBe(firstEffect.effectRef);
    expect(
      effects.some((effect) => effect.effectRef === unrelatedEffect.effectRef),
    ).toBe(true);
    expect(effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "saveGatedTurnConstraintBundle",
          sourceProcedureRef: unrelatedSource,
        }),
        expect.objectContaining({
          kind: "saveGatedTurnConstraintBundle",
          sourceProcedureRef: act.subject.procedureRef,
        }),
      ]),
    );
  });
});

function castFailedSlow(session: BattleRuntimeSession): BattleState {
  return castSlowWithOutcomes(session, [
    { targetId: spellTargetId, succeeded: false, withoutRoll: true as const },
  ]);
}

function castSlowWithOutcomes(
  session: BattleRuntimeSession,
  outcomes: readonly {
    readonly targetId: CombatantId;
    readonly succeeded: boolean;
    readonly withoutRoll: true;
  }[],
): BattleState {
  const act = spellAct({ session, spellId: slowUnitId, slotLevel: 3 });
  const savingThrow = requireSpellSavingThrowOutcomeHole(act.initialHoles);
  const cast = resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [slowSavingThrowOutcomeFill(savingThrow, outcomes)],
  });
  if (cast.tag !== "resolved") {
    throw new Error(`Expected Slow cast to resolve: ${JSON.stringify(cast)}`);
  }
  return cast.state;
}

function statBlockTargetTurnAfterFailedSlow(): BattleRuntimeSession {
  const session = spellBattle({
    preparedSpells: [spellRecord(slowUnitId)],
    spellSlots: [{ spellLevel: 3, count: 1 }],
    statBlockTargets: [
      {
        combatantId: slowMultiattackTargetId,
        statBlock: monsterMultiattackStatBlock(),
        initiative: 15,
      },
    ],
  });
  const cast = castSlowWithOutcomes(session, [
    {
      targetId: slowMultiattackTargetId,
      succeeded: false,
      withoutRoll: true as const,
    },
  ]);
  const targetTurn = endTurn({ state: cast, actorId: spellCasterId });
  if (targetTurn.tag !== "resolved") {
    throw new Error("Expected Slow caster End Turn to resolve.");
  }
  return battleRuntimeSessionForTest({ ...session, state: targetTurn.state });
}

function targetTurnAfterFailedSlow(
  session: BattleRuntimeSession,
): BattleRuntimeSession {
  const cast = castFailedSlow(session);
  const targetTurn = endTurn({ state: cast, actorId: spellCasterId });
  if (targetTurn.tag !== "resolved") {
    throw new Error("Expected Slow caster End Turn to resolve.");
  }
  return battleRuntimeSessionForTest({ ...session, state: targetTurn.state });
}

function syntheticTargetOwnedFlamingSphereInteraction(
  sourceProcedureRef: ReturnType<typeof battleProcedureExecutionRefForTest>,
): Extract<
  BattleSourcedEffectOccurrenceTemplate,
  { readonly kind: "persistentAreaSaveDamage" }
> {
  return {
    kind: "persistentAreaSaveDamage",
    lifecycle: "collisionReposition",
    sourceProcedureRef,
    sourceCombatantId: spellTargetId,
    castOn: { actorId: spellTargetId, round: Round(1) },
    areaId: flamingSphereAreaId,
    expiresAt: {
      kind: "concentration",
      combatantId: spellTargetId,
      durationTicks: elapsedTimeTicks(10),
    },
  };
}

function actionAct(
  session: BattleRuntimeSession,
  actorId: CombatantId,
  action: Extract<
    AvailableBattleAct["subject"],
    { readonly tag: "action" }
  >["action"],
  attackName?: string,
): AvailableBattleAct & {
  readonly subject: Extract<
    AvailableBattleAct["subject"],
    { readonly tag: "action" }
  >;
} {
  const act = discoverBattleActs(session).find(
    (
      candidate,
    ): candidate is AvailableBattleAct & {
      readonly subject: Extract<
        AvailableBattleAct["subject"],
        { readonly tag: "action" }
      >;
    } =>
      candidate.subject.tag === "action" &&
      candidate.subject.actorId === actorId &&
      candidate.subject.action === action &&
      (attackName === undefined ||
        (candidate.presentation.kind === "attack" &&
          candidate.presentation.name === attackName)),
  );
  if (act === undefined) {
    throw new Error(`Expected ${action} act for ${actorId}.`);
  }
  return act;
}

function spellActForActor(
  session: BattleRuntimeSession,
  actorId: CombatantId,
  unitId: string,
): AvailableBattleAct & {
  readonly subject: Extract<
    AvailableBattleAct["subject"],
    {
      readonly tag: "actionSpell" | "bonusActionSpell" | "bonusActionDashSpell";
    }
  >;
} {
  const act = discoverBattleActs(session).find(
    (
      candidate,
    ): candidate is AvailableBattleAct & {
      readonly subject: Extract<
        AvailableBattleAct["subject"],
        {
          readonly tag:
            | "actionSpell"
            | "bonusActionSpell"
            | "bonusActionDashSpell";
        }
      >;
    } =>
      (candidate.subject.tag === "actionSpell" ||
        candidate.subject.tag === "bonusActionSpell" ||
        candidate.subject.tag === "bonusActionDashSpell") &&
      candidate.subject.actorId === actorId &&
      battleActSpellPresentation(candidate)?.invocation.spellId === unitId,
  );
  if (act === undefined) {
    throw new Error(`Expected ${unitId} spell act for ${actorId}.`);
  }
  return act;
}

function slowSavingThrowOutcomeFill(
  hole: BattleSpellSavingThrowOutcomeHole,
  outcomes: readonly {
    readonly targetId: CombatantId;
    readonly succeeded: boolean;
    readonly withoutRoll: true;
  }[],
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    value: {
      area: {
        kind: "saveGatedTurnConstraintBundleArea",
        originAnchorId: spellCasterId,
        affectedTargetIds: outcomes.map((outcome) => outcome.targetId),
        cubeSideFeet: 40,
        affectedCreatureWitnesses: outcomes.map((outcome) => ({
          targetId: outcome.targetId,
          inCube: true,
          chosenByCaster: true,
        })),
      },
      outcomes,
    },
  };
}

function requireSpellSavingThrowOutcomeHole(
  holes: readonly BattleHole[],
): BattleSpellSavingThrowOutcomeHole {
  const hole = requireHole(holes, "savingThrowOutcome");
  if (!("sourceProcedureRef" in hole)) {
    throw new Error("Expected a spell Saving Throw outcome projection.");
  }
  return hole;
}

defineSelectedIdentityReplayWitness({
  describeLabel:
    "L3-FOLLOWUP-SLOW-ACTIVE-PENALTIES-RUNTIME selected identity replay",
  taskId: "L3-FOLLOWUP-SLOW-ACTIVE-PENALTIES-RUNTIME",
  initialProjection: {
    unitId: slowUnitId,
    procedure: "initial",
    targetHasSlow: false,
    somaticFailureRequested: false,
  },
  units: [
    {
      unitId: slowUnitId,
      procedures: [
        {
          actionName: "doReplaySlowActivePenalties",
          projectionAfter: {
            unitId: slowUnitId,
            procedure: "saveGatedTurnConstraintBundle",
            targetHasSlow: true,
            somaticFailureRequested: false,
          },
          discover: () => {
            const state = castFailedSlow(
              spellBattle({
                preparedSpells: [spellRecord(slowUnitId)],
                spellSlots: [{ spellLevel: 3, count: 1 }],
              }),
            );
            return {
              unitId: slowUnitId,
              procedure: "saveGatedTurnConstraintBundle",
              targetHasSlow: requireCombatant(
                state,
                spellTargetId,
              ).activeEffects.some(
                (effect) =>
                  effect.kind === "saveGatedTurnConstraintBundle" &&
                  effect.sourceCombatantId === spellCasterId,
              ),
              somaticFailureRequested: false,
            };
          },
        },
        {
          actionName: "doReplaySlowTurnAndSomatic",
          projectionAfter: {
            unitId: slowUnitId,
            procedure: "slowTurnAndSomatic",
            targetHasSlow: true,
            somaticFailureRequested: true,
          },
          discover: () => {
            const targetTurn = targetTurnAfterFailedSlow(
              spellBattle({
                preparedSpells: [spellRecord(slowUnitId)],
                spellSlots: [{ spellLevel: 3, count: 1 }],
                targetPreparedSpells: [spellRecord(expeditiousRetreatUnitId)],
              }),
            );
            const act = spellActForActor(
              targetTurn,
              spellTargetId,
              expeditiousRetreatUnitId,
            );
            const slowChance = requireSlowSomaticSpellFailureHole(
              act.initialHoles,
            );
            const failed = resolveBattleSubject({
              state: targetTurn.state,
              subject: act.subject,
              fills: [slowSomaticSpellFailureFill(slowChance, true)],
            });
            if (failed.tag !== "resolved") {
              throw new Error("Expected selected Slow Somatic replay.");
            }
            return {
              unitId: slowUnitId,
              procedure: "slowTurnAndSomatic",
              targetHasSlow: requireCombatant(
                failed.state,
                spellTargetId,
              ).activeEffects.some(
                (effect) =>
                  effect.kind === "saveGatedTurnConstraintBundle" &&
                  effect.sourceCombatantId === spellCasterId,
              ),
              somaticFailureRequested: true,
            };
          },
        },
      ],
    },
  ],
});

function requireSlowEndTurnSaveHole(holes: readonly BattleHole[]): Extract<
  BattleHole,
  { readonly kind: "savingThrowOutcome" }
> & {
  readonly turnConstraintEndTurnSave: unknown;
} {
  const hole = requireHole(holes, "savingThrowOutcome");
  if (!("turnConstraintEndTurnSave" in hole)) {
    throw new Error("Expected Slow end-turn Saving Throw outcome hole.");
  }
  return hole;
}

function requireSlowSomaticSpellFailureHole(
  holes: readonly BattleHole[],
): Extract<
  BattleHole,
  { readonly kind: "turnConstraintSomaticSpellFailureOutcome" }
> {
  return requireHole(holes, "turnConstraintSomaticSpellFailureOutcome");
}

function slowSomaticSpellFailureFill(
  hole: Extract<
    BattleHole,
    { readonly kind: "turnConstraintSomaticSpellFailureOutcome" }
  >,
  spellFailed: boolean,
): Extract<
  BattleFill,
  { readonly kind: "turnConstraintSomaticSpellFailureOutcome" }
> {
  return {
    kind: "turnConstraintSomaticSpellFailureOutcome",
    holeId: hole.holeId,
    value: { spellFailed },
  };
}
