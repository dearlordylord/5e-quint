import { withMistCloudForm } from "./gaseous-form.test-support.ts";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  battleStateWithAllocatedEffectForTest,
  resolveBattleSubject,
  battleFrontierInterruptDecisionForState,
  interruptDecisionFill,
  requireCharacterSpellProcedureRefForTest,
  spellSlotInvocationRef,
  spellTargetAllocationFill,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  magicSuppressionEmanationEffectTemplateForTest,
  magicSuppressionEmanationMembershipForTest,
  type TestAntimagicFieldAuraMembership,
} from "./antimagic-field.test-support.ts";
import { battleActUnitPresentation } from "./battle-act-composition.ts";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-magic-suppression-action-interdiction
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.ANTIMAGIC_FIELD_ACTION_INTERDICTION
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { classLevel, Hp, movementFeet, Round } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  battleInitializationIssueMessage,
  removeBattleCombatants,
} from "./battle-reducer/api-lifecycle.ts";
import { isCharacterBattleCreatureState } from "./battle-reducer/creature-state.ts";
import { characterExecutionWithSpatialMeleeSpellAttackProxyRepeatAttack } from "./character-execution-admission.ts";
import {
  allocateBattleEffectExecutionRefForCreature,
  type BattleActiveEffectOccurrenceTemplate,
} from "./effect-execution-ref.ts";
import { type BattleProcedureExecutionRef } from "./identity.ts";
import {
  clericChannelDivinityUnitId,
  clericPreserveLifeUnitId,
  flameBladeUnitId,
  flamingSphereUnitId,
  healingWordUnitId,
  levitateUnitId,
  moonbeamUnitId,
  rayOfFrostUnitId,
  spellCasterId,
  spellTargetId,
  spiritualWeaponUnitId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  bonusSpellAct,
  flamingSphereAreaFill,
  flamingSphereRepositionAct,
  flamingSphereRepositionMovementFill,
  knownWillingSpellTargetFill,
  maybeBonusSpellAct,
  maybeSpellAct,
  moonbeamAreaFill,
  moonbeamRepositionAct,
  moonbeamRepositionMovementFill,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  characterCreature,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { characterBattleFeatureInitForTest } from "./battle-runtime.test-support.ts";
import {
  battleAreaId,
  battleId,
  battleTablePositionId,
  battleUnitRefWithSupportProfiles,
  combatantId,
  discoverBattleActs,
  resolveBattleInterrupt,
  SPELL_CAST_REACTION_FACTS_HOLE_ID,
  endTurn,
  startBattle,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
} from "./index.ts";
import { battleMagicActionHealingPoolSupportForUnit } from "./unit-feature-support.ts";
import { battleStateInitIssueMessage } from "./battle-reducer/domain-helpers.ts";
import { magicSuppressionOngoingSpellEffectRefForActiveEffect } from "./battle-reducer/magic-suppression-ongoing-effect.ts";

const antimagicFieldAreaId = battleAreaId(
  "unit-profile-antimagic-action-interdiction-area",
);
const secondTargetId = combatantId("antimagic-action-second-target");
const preserveLifeUnit = unitLibrary.requireUnit(clericPreserveLifeUnitId);
const channelDivinityUnit = unitLibrary.requireUnit(
  clericChannelDivinityUnitId,
);
const preserveLifeUnitRef = preserveLifeUnitRefWithSupport();

describe("Antimagic Field action interdiction", () => {
  test("origin-included aura blocks action and Bonus Action spell discovery", () => {
    const session = activeAntimagicAuraSession(
      spellInterdictionBattle(),
      magicSuppressionEmanationMembershipForTest({
        sourceCombatantId: spellCasterId,
        originIncluded: true,
        nonOriginCombatantIds: [],
      }),
    );

    expect(
      maybeSpellAct({ session, spellId: rayOfFrostUnitId }),
    ).toBeUndefined();
    expect(
      maybeBonusSpellAct({ session, spellId: healingWordUnitId }),
    ).toBeUndefined();
  });

  test("origin-excluded aura does not block the origin creature", () => {
    const session = activeAntimagicAuraSession(
      spellInterdictionBattle(),
      magicSuppressionEmanationMembershipForTest({
        sourceCombatantId: spellCasterId,
        originIncluded: false,
        nonOriginCombatantIds: [],
      }),
    );

    expect(maybeSpellAct({ session, spellId: rayOfFrostUnitId })).toBeDefined();
    expect(
      maybeBonusSpellAct({ session, spellId: healingWordUnitId }),
    ).toBeDefined();
  });

  test("origin-excluded aura does not block the origin creature's Magic action", () => {
    const session = activeAntimagicAuraSession(
      preserveLifeBattle(),
      magicSuppressionEmanationMembershipForTest({
        sourceCombatantId: spellCasterId,
        originIncluded: false,
        nonOriginCombatantIds: [],
      }),
    );

    const act = preserveLifeAct(session);
    requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [],
      }),
      "hitPointHealingDistribution",
    );
  });

  test("non-origin aura membership blocks the current actor without geometry state", () => {
    const session = activeAntimagicAuraSession(
      spellInterdictionBattle(),
      magicSuppressionEmanationMembershipForTest({
        sourceCombatantId: spellTargetId,
        originIncluded: false,
        nonOriginCombatantIds: [spellCasterId],
      }),
    );

    expect(
      maybeSpellAct({ session, spellId: rayOfFrostUnitId }),
    ).toBeUndefined();
  });

  test("stale spell subjects are rejected when refreshed membership puts the caster inside", () => {
    const base = spellInterdictionBattle();
    const act = spellAct({ session: base, spellId: rayOfFrostUnitId });
    const stale = activeAntimagicAuraSession(
      base,
      magicSuppressionEmanationMembershipForTest({
        sourceCombatantId: spellTargetId,
        originIncluded: false,
        nonOriginCombatantIds: [spellCasterId],
      }),
    );

    const result = resolveBattleSubject({
      state: stale.state,
      subject: act.subject,
      fills: [],
    });

    expect(result).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message: "Spellcasting is blocked inside a magic-suppression area.",
    });
  });

  test("interdicts non-spell Magic Action feature discovery and stale resolution", () => {
    const base = preserveLifeBattle();
    const act = preserveLifeAct(base);
    const stale = activeAntimagicAuraSession(
      base,
      magicSuppressionEmanationMembershipForTest({
        sourceCombatantId: spellTargetId,
        originIncluded: false,
        nonOriginCombatantIds: [spellCasterId],
      }),
    );

    expect(preserveLifeActOrUndefined(stale)).toBeUndefined();
    expect(
      resolveBattleSubject({
        state: stale.state,
        subject: act.subject,
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message: "Magic Action is blocked inside a magic-suppression area.",
    });
  });

  test("interdicts the Magic Action that ends a misty form", () => {
    const base = preserveLifeBattle();
    const misty = battleRuntimeSessionForTest({
      ...base,
      state: withMistCloudForm(base.state, spellCasterId),
    });
    const suppressed = activeAntimagicAuraSession(
      misty,
      magicSuppressionEmanationMembershipForTest({
        sourceCombatantId: spellTargetId,
        originIncluded: false,
        nonOriginCombatantIds: [spellCasterId],
      }),
    );
    const subject = {
      tag: "action",
      actorId: spellCasterId,
      action: "endMistCloudForm",
    } as const;

    expect(
      resolveBattleSubject({ state: misty.state, subject, fills: [] }).tag,
    ).toBe("resolved");
    expect(
      resolveBattleSubject({ state: suppressed.state, subject, fills: [] }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message: "Magic Action is blocked inside a magic-suppression area.",
    });
  });

  test("interdicts non-spell action-spell Magic Action discovery and stale resolution", () => {
    const base = flameBladeAttackBattle();
    const attack = spellAct({ session: base, spellId: flameBladeUnitId });
    const stale = activeAntimagicAuraSession(
      base,
      magicSuppressionEmanationMembershipForTest({
        sourceCombatantId: spellTargetId,
        originIncluded: false,
        nonOriginCombatantIds: [spellCasterId],
      }),
    );
    expect(
      maybeSpellAct({ session: stale, spellId: flameBladeUnitId }),
    ).toBeUndefined();
    expect(
      resolveBattleSubject({
        state: stale.state,
        subject: attack.subject,
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message: "Magic Action is blocked inside a magic-suppression area.",
    });
  });

  test("does not classify a suppressed non-spell Bonus Action effect as a Magic Action", () => {
    const base = spatialMeleeSpellAttackProxyRepeatBattle();
    const repeat = bonusSpellAct({
      session: base,
      spellId: spiritualWeaponUnitId,
    });
    const proxy = base.state.combatants
      .get(spellCasterId)
      ?.activeEffects.find(
        (effect) => effect.kind === "spatialMeleeSpellAttackProxy",
      );
    if (proxy === undefined || proxy.kind !== "spatialMeleeSpellAttackProxy") {
      throw new Error("Expected spatial melee spell-attack proxy effect.");
    }
    const stale = activeAntimagicAuraSession(
      base,
      magicSuppressionEmanationMembershipForTest({
        sourceCombatantId: spellTargetId,
        originIncluded: false,
        nonOriginCombatantIds: [spellCasterId],
      }),
      [magicSuppressionOngoingSpellEffectRefForActiveEffect(proxy)],
    );
    expect(
      maybeBonusSpellAct({
        session: stale,
        spellId: spiritualWeaponUnitId,
      }),
    ).toBeUndefined();
    expect(
      resolveBattleSubject({
        state: stale.state,
        subject: repeat.subject,
        fills: [],
      }),
    ).not.toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message: "Magic Action is blocked inside a magic-suppression area.",
    });
  });

  test("does not classify a collision-reposition Bonus Action as a Magic Action", () => {
    const initial = spellBattle({
      preparedSpells: [spellRecord(flamingSphereUnitId)],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const castAct = spellAct({
      session: initial,
      spellId: flamingSphereUnitId,
      slotLevel: 2,
    });
    const area = requireHole(castAct.initialHoles, "spellAreaChoice");
    const cast = resolveBattleSubject({
      state: initial.state,
      subject: castAct.subject,
      fills: [flamingSphereAreaFill(area)],
    });
    if (cast.tag !== "resolved") {
      throw new Error("Expected Flaming Sphere cast to resolve.");
    }
    const base = battleRuntimeSessionForTest({ ...initial, state: cast.state });
    const reposition = flamingSphereRepositionAct(base);
    const movement = requireHole(
      reposition.initialHoles,
      "movableZoneRepositionMovement",
    );
    const insideAura = activeAntimagicAuraSession(
      base,
      magicSuppressionEmanationMembershipForTest({
        sourceCombatantId: spellTargetId,
        originIncluded: false,
        nonOriginCombatantIds: [spellCasterId],
      }),
    );

    expect(
      discoverBattleActs(insideAura).some(
        (candidate) =>
          candidate.subject.tag === "runtimeCommand" &&
          candidate.subject.command === "movableZoneReposition" &&
          candidate.subject.effectRef === reposition.subject.effectRef,
      ),
    ).toBe(true);
    expect(
      resolveBattleSubject({
        state: insideAura.state,
        subject: reposition.subject,
        fills: [flamingSphereRepositionMovementFill(movement)],
      }),
    ).toMatchObject({ tag: "resolved" });
  });

  test("continues to interdict a directed-reposition Magic Action", () => {
    const initial = spellBattle({
      preparedSpells: [spellRecord(moonbeamUnitId)],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const castAct = spellAct({
      session: initial,
      spellId: moonbeamUnitId,
      slotLevel: 2,
    });
    const area = requireHole(castAct.initialHoles, "spellAreaChoice");
    const cast = resolveBattleSubject({
      state: initial.state,
      subject: castAct.subject,
      fills: [moonbeamAreaFill(area)],
    });
    if (cast.tag !== "resolved") {
      throw new Error("Expected Moonbeam cast to resolve.");
    }
    const targetTurn = endTurn({ state: cast.state, actorId: spellCasterId });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected caster End Turn to resolve.");
    }
    const casterTurn = endTurn({
      state: targetTurn.state,
      actorId: spellTargetId,
    });
    if (casterTurn.tag !== "resolved") {
      throw new Error("Expected target End Turn to resolve.");
    }
    const base = battleRuntimeSessionForTest({
      ...initial,
      state: casterTurn.state,
    });
    const reposition = moonbeamRepositionAct(base);
    const movement = requireHole(
      reposition.initialHoles,
      "movableZoneRepositionMovement",
    );
    const insideAura = activeAntimagicAuraSession(
      base,
      magicSuppressionEmanationMembershipForTest({
        sourceCombatantId: spellTargetId,
        originIncluded: false,
        nonOriginCombatantIds: [spellCasterId],
      }),
    );

    expect(
      resolveBattleSubject({
        state: insideAura.state,
        subject: reposition.subject,
        fills: [moonbeamRepositionMovementFill(movement, 30)],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message: "Magic Action is blocked inside a magic-suppression area.",
    });
  });

  test("interdicts runtime-command Magic Action discovery and stale resolution", () => {
    const base = levitateCasterControlBattle();
    const altitudeAct = controlledVerticalSuspensionAltitudeControlAct(base);
    const stale = activeAntimagicAuraSession(
      base,
      magicSuppressionEmanationMembershipForTest({
        sourceCombatantId: spellTargetId,
        originIncluded: false,
        nonOriginCombatantIds: [spellCasterId],
      }),
    );

    expect(
      discoverBattleActs(stale).some(
        (candidate) =>
          candidate.subject.tag === "runtimeCommand" &&
          candidate.subject.command ===
            "controlledVerticalSuspensionAltitudeControl",
      ),
    ).toBe(false);
    expect(
      resolveBattleSubject({
        state: stale.state,
        subject: altitudeAct.subject,
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message: "Magic Action is blocked inside a magic-suppression area.",
    });
  });

  test("interdicts an admitted Counterspell after its caster enters an Antimagic Field", () => {
    const session = spellBattle({
      preparedSpells: [spellRecord("magic_missile")],
      spellSlots: [{ spellLevel: 1, count: 1 }],
      targetSpellcasting: wizardSpellcasting({
        preparedSpells: [spellRecord("counterspell")],
        spellSlots: [{ spellLevel: 3, count: 1 }],
      }),
    });
    const subject = spellAct({
      session,
      spellId: "magic_missile",
      slotLevel: 1,
    }).subject;
    const allocationRequest = resolveBattleSubject({
      state: session.state,
      subject,
      fills: [],
    });
    if (allocationRequest.tag !== "needsHoles") {
      throw new Error("Expected the Magic Missile target allocation.");
    }
    const allocation = requireHole(
      battleResolutionHolesForTest(allocationRequest),
      "spellTargetAllocation",
    );
    const pendingCast = resolveBattleSubject({
      state: session.state,
      subject,
      fills: [
        spellTargetAllocationFill(
          allocation,
          [{ targetId: spellTargetId, count: 3 }],
          spellCasterId,
        ),
        {
          kind: "targetSpatialFacts",
          holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID,
          spatialFacts: [
            {
              kind: "spellCasterWithinReactionRange",
              reactorId: spellTargetId,
              casterId: spellCasterId,
              sourceProcedureRef: requireCharacterSpellProcedureRefForTest(
                session,
                spellTargetId,
                spellSlotInvocationRef(
                  "counterspell",
                  3,
                  "spellCastInterruptionReaction",
                ),
              ),
              rangeFeet: movementFeet(60),
              reactorCanSeeCaster: true,
            },
          ],
        },
      ],
    });
    if (pendingCast.tag !== "needsHoles")
      throw new Error("Expected the Counterspell trigger checkpoint.");
    const pending = battleFrontierInterruptDecisionForState(pendingCast.state);
    const choice = pending?.choices.find(
      (candidate) =>
        candidate.kind === "nestedProcedure" &&
        candidate.subject.command === "castTriggeredReactionSpell",
    );
    if (
      pending === null ||
      choice?.kind !== "nestedProcedure" ||
      choice.subject.command !== "castTriggeredReactionSpell"
    ) {
      throw new Error("Expected the admitted Counterspell reaction.");
    }
    const decision = interruptDecisionFill(pending.decisionHole, {
      kind: "resolve",
      responderId: spellTargetId,
      choice: {
        kind: "castTriggeredReactionSpell",
        procedureRef: choice.subject.procedureRef,
        fills: [],
      },
    });
    const control = resolveBattleInterrupt({
      state: pendingCast.state,
      fill: decision,
    });
    if (control.tag !== "needsHoles") {
      throw new Error("Expected the admitted Counterspell saving throw.");
    }
    expect(
      requireHole(battleResolutionHolesForTest(control), "savingThrowOutcome"),
    ).toMatchObject({ ability: "con" });

    const suppressed = activeAntimagicAuraSession(
      battleRuntimeSessionForTest({ ...session, state: pendingCast.state }),
      magicSuppressionEmanationMembershipForTest({
        sourceCombatantId: spellTargetId,
        originIncluded: true,
        nonOriginCombatantIds: [],
      }),
    );
    const result = resolveBattleInterrupt({
      state: suppressed.state,
      fill: decision,
    });
    expect(result).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message: "Spellcasting is blocked inside a magic-suppression area.",
    });
  });

  test("combatant removal prunes removed non-origin members without dropping the aura witness", () => {
    const session = activeAntimagicAuraSession(
      preserveLifeBattle(),
      magicSuppressionEmanationMembershipForTest({
        sourceCombatantId: spellCasterId,
        originIncluded: true,
        nonOriginCombatantIds: [spellTargetId, secondTargetId],
      }),
    );

    const removed = removeBattleCombatants({
      state: session.state,
      combatantIds: [spellTargetId],
    });

    expect(Result.isSuccess(removed)).toBe(true);
    if (Result.isFailure(removed)) {
      throw new Error(battleStateInitIssueMessage(removed.failure));
    }
    expect(
      removed.success.combatants.get(spellCasterId)?.activeEffects,
    ).toContainEqual(
      expect.objectContaining({
        kind: "magicSuppressionEmanation",
        auraMembership: {
          kind: "magicSuppressionEmanationMembership",
          originIncluded: true,
          nonOriginCombatantIds: [secondTargetId],
        },
      }),
    );
    expect(
      preserveLifeActOrUndefined(
        battleRuntimeSessionForTest({ ...session, state: removed.success }),
      ),
    ).toBeUndefined();
  });
});

function spellInterdictionBattle(): BattleRuntimeSession {
  return spellBattle({
    cantrips: [spellRecord(rayOfFrostUnitId)],
    preparedSpells: [spellRecord(healingWordUnitId)],
    spellSlots: [
      { spellLevel: 1, count: 1 },
      { spellLevel: 3, count: 1 },
    ],
  });
}

function flameBladeAttackBattle(): BattleRuntimeSession {
  const session = spellBattle({
    preparedSpells: [spellRecord(flameBladeUnitId)],
    spellSlots: [{ spellLevel: 2, count: 1 }],
    targetHp: 20,
    targetMaxHp: 20,
  });
  const cast = resolveBattleSubject({
    state: session.state,
    subject: bonusSpellAct({
      session,
      spellId: flameBladeUnitId,
      slotLevel: 2,
    }).subject,
    fills: [],
  });
  if (cast.tag !== "resolved") {
    throw new Error("Expected Flame Blade held object to resolve.");
  }
  return battleRuntimeSessionForTest({ ...session, state: cast.state });
}

function spatialMeleeSpellAttackProxyRepeatBattle(): BattleRuntimeSession {
  const session = spellBattle({
    preparedSpells: [spellRecord(spiritualWeaponUnitId)],
    spellSlots: [{ spellLevel: 2, count: 1 }],
  });
  const caster = session.state.combatants.get(spellCasterId);
  if (!isCharacterBattleCreatureState(caster)) {
    throw new Error("Expected Spiritual Weapon caster combatant.");
  }
  const sourceBinding = caster.origin.execution.procedureBindings.find(
    (binding) =>
      binding.procedure.kind === "spellInvocation" &&
      binding.procedure.execution.procedure === "spatialMeleeSpellAttackProxy",
  );
  if (
    sourceBinding?.procedure.kind !== "spellInvocation" ||
    sourceBinding.procedure.execution.procedure !==
      "spatialMeleeSpellAttackProxy"
  ) {
    throw new Error("Expected Spiritual Weapon source procedure binding.");
  }
  const effectAllocation = allocateBattleEffectExecutionRefForCreature({
    owner: caster,
  });
  const activeEffect = {
    ...spatialMeleeSpellAttackProxyActiveEffectTemplate(
      sourceBinding.procedureRef,
    ),
    effectRef: effectAllocation.effectRef,
  };
  expect(Number(effectAllocation.owner.nextEffectOrdinal)).toBe(
    Number(caster.nextEffectOrdinal) + 1,
  );
  const execution =
    characterExecutionWithSpatialMeleeSpellAttackProxyRepeatAttack(
      caster.origin.execution,
      {
        procedure: "spatialMeleeSpellAttackProxy",
        operation: "repositionAndAttack",
        activeEffectRef: activeEffect.effectRef,
        activeEffectSourceProcedureRef: sourceBinding.procedureRef,
      },
    );
  return battleRuntimeSessionForTest({
    ...session,
    state: {
      ...session.state,
      combatants: new Map(session.state.combatants).set(spellCasterId, {
        ...effectAllocation.owner,
        activeEffects: [...caster.activeEffects, activeEffect],
        origin: { ...caster.origin, execution },
      }),
    },
  });
}

function spatialMeleeSpellAttackProxyActiveEffectTemplate(
  sourceProcedureRef: BattleProcedureExecutionRef,
): Extract<
  BattleActiveEffectOccurrenceTemplate,
  { readonly kind: "spatialMeleeSpellAttackProxy" }
> {
  return {
    kind: "spatialMeleeSpellAttackProxy",
    repeatTargeting: { kind: "unrestricted" },
    sourceProcedureRef,
    sourceCombatantId: spellCasterId,
    forcePositionId: battleTablePositionId(
      "antimagic-action-spiritual-weapon-force",
    ),
    startedOn: {
      actorId: spellTargetId,
      round: Round(1),
    },
    expiresAt: {
      kind: "concentration",
      combatantId: spellCasterId,
      durationTicks: elapsedTimeTicks(600),
    },
  };
}

function levitateCasterControlBattle(): BattleRuntimeSession {
  const spell = spellRecord(levitateUnitId);
  const session = spellBattle({
    preparedSpells: [spell],
    spellSlots: [{ spellLevel: 2, count: 2 }],
  });
  const act = spellAct({
    session,
    spellId: levitateUnitId,
    slotLevel: 2,
  });
  const targetHole = requireHole(act.initialHoles, "targetChoice");
  const needsInitialRise = resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [
      knownWillingSpellTargetFill(
        targetHole,
        levitateUnitId,
        spellCasterId,
        spellTargetId,
      ),
    ],
  });
  if (needsInitialRise.tag !== "needsHoles") {
    throw new Error("Expected Levitate initial-rise hole.");
  }
  const initialRiseHole = requireHole(
    battleResolutionHolesForTest(needsInitialRise),
    "controlledVerticalSuspensionInitialRise",
  );
  const cast = resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [
      knownWillingSpellTargetFill(
        targetHole,
        levitateUnitId,
        spellCasterId,
        spellTargetId,
      ),
      controlledVerticalSuspensionInitialRiseFill(initialRiseHole, 20),
    ],
  });
  if (cast.tag !== "resolved") {
    throw new Error("Expected controlled vertical suspension to resolve.");
  }
  const targetTurn = endTurn({ state: cast.state, actorId: spellCasterId });
  if (targetTurn.tag !== "resolved") {
    throw new Error("Expected caster end turn.");
  }
  const nextCasterTurn = endTurn({
    state: targetTurn.state,
    actorId: spellTargetId,
  });
  if (nextCasterTurn.tag !== "resolved") {
    throw new Error("Expected target end turn.");
  }
  return battleRuntimeSessionForTest({
    ...session,
    state: nextCasterTurn.state,
  });
}

function controlledVerticalSuspensionAltitudeControlAct(
  session: BattleRuntimeSession,
) {
  const act = discoverBattleActs(session).find(
    (candidate) =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command ===
        "controlledVerticalSuspensionAltitudeControl",
  );
  if (act === undefined) {
    throw new Error("Expected Levitate altitude control act.");
  }
  return act;
}

function controlledVerticalSuspensionInitialRiseFill(
  hole: Extract<
    BattleHole,
    { readonly kind: "controlledVerticalSuspensionInitialRise" }
  >,
  distanceFeet: number,
): Extract<
  BattleFill,
  { readonly kind: "controlledVerticalSuspensionInitialRise" }
> {
  return {
    kind: "controlledVerticalSuspensionInitialRise",
    holeId: hole.holeId,
    value: { distanceFeet: movementFeet(distanceFeet) },
  };
}

function activeAntimagicAuraSession(
  session: BattleRuntimeSession,
  aura: TestAntimagicFieldAuraMembership,
  suppressedOngoingSpellEffects: readonly import("./index.ts").BattleMagicSuppressionOngoingSpellEffectRef[] = [],
): BattleRuntimeSession {
  const sourceBefore = session.state.combatants.get(aura.sourceCombatantId);
  if (sourceBefore === undefined) {
    throw new Error("Antimagic Field test source must be in the battle.");
  }
  const state = battleStateWithAllocatedEffectForTest({
    state: session.state,
    ownerId: aura.sourceCombatantId,
    effect: magicSuppressionEmanationEffectTemplateForTest({
      areaId: antimagicFieldAreaId,
      aura,
      suppressedOngoingSpellEffects,
    }),
  });
  expect(
    Number(state.combatants.get(aura.sourceCombatantId)?.nextEffectOrdinal),
  ).toBe(Number(sourceBefore.nextEffectOrdinal) + 1);
  return battleRuntimeSessionForTest({
    ...session,
    state,
  });
}

function preserveLifeBattle(): BattleRuntimeSession {
  const result = startBattle({
    battleId: battleId("antimagic-field-preserve-life"),
    combatants: [
      characterCreature({
        combatantId: spellCasterId,
        displayName: "Life Cleric",
        initiative: 20,
        classLevels: [{ className: "cleric", level: classLevel(3) }],
        currentHp: Hp(20),
        maxHp: Hp(20),
        characterUnitRefs: [preserveLifeUnitRef],
        unitFeatures: [
          characterBattleFeatureInitForTest(preserveLifeUnit, [
            { className: "cleric", level: classLevel(3) },
          ]),
        ],
        resources: [{ unit: channelDivinityUnit, usesRemaining: 2 }],
      }),
      characterCreature({
        combatantId: spellTargetId,
        displayName: "Target",
        initiative: 10,
        currentHp: Hp(2),
        maxHp: Hp(20),
      }),
      characterCreature({
        combatantId: secondTargetId,
        displayName: "Second Target",
        initiative: 9,
        currentHp: Hp(3),
        maxHp: Hp(20),
      }),
    ],
  });
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success;
}

function preserveLifeAct(session: BattleRuntimeSession) {
  const act = preserveLifeActOrUndefined(session);
  if (act === undefined) {
    throw new Error("Expected Preserve Life act.");
  }
  return act;
}

function preserveLifeActOrUndefined(session: BattleRuntimeSession) {
  return discoverBattleActs(session).find(
    (act) =>
      act.subject.tag === "unitFeature" &&
      act.subject.actorId === spellCasterId &&
      battleActUnitPresentation(act)?.unitId === clericPreserveLifeUnitId,
  );
}

function preserveLifeUnitRefWithSupport() {
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: parseSharedUnitId(clericPreserveLifeUnitId) },
    unit: preserveLifeUnit,
    classLevels: [{ className: "cleric", level: classLevel(3) }],
  });
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  const support = battleMagicActionHealingPoolSupportForUnit(preserveLifeUnit);
  if (support === null || support === "unsupported") {
    throw new Error("Expected Preserve Life Magic Action support.");
  }
  expect(unitRef.success.supportProfiles).toContainEqual(support);
  return unitRef.success;
}
