import { finiteConcentrationForTest } from "./finite-concentration.test-support.ts";
import { isSaveGatedConditionWithRepeatEffect } from "./battle-reducer/staged-condition-repeat-save.ts";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SRDINV84F hideous_laughter
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { resourceCount } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { HEIGHTENED_METAMAGIC_EFFECT_KIND } from "./battle-reducer/metamagic.ts";
import {
  fireBoltUnitId,
  heroismUnitId,
  saveGatedConditionWithRepeatDurationTicks,
  saveGatedConditionWithRepeatUnitId,
  spellCasterId,
  spellTargetId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  declineTargetReadiedSpellAfterFailedSave,
  spellBattle,
  spellBattleWithTargetReadiedRay,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  applyBattleHitPointDamage,
  discoverBattleActCandidates,
  discoverBattleActs,
  elapsedTimeTicks,
  endTurn,
  hasCondition,
  saveGatedConditionWithRepeatRepeatSavingThrowOutcomeHole,
  resolveBattleSubject,
  spellSlotInvocationRef,
} from "./unit-profile-admission.test-support.ts";
import type {
  BattleActiveEffect,
  BattleFill,
  BattleHole,
  BattleRuntimeSession,
  BattleState,
} from "./unit-profile-admission.test-support.ts";
import {
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
  battleStateWithAllocatedEffectOccurrencesForTest,
  requireCharacterSpellProcedureRefForTest,
} from "./battle-runtime.test-support.ts";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { saveGatedConditionDamageOccurrenceKeyForHole } from "./battle-reducer/staged-condition-repeat-save.ts";
import type { SaveGatedConditionWithRepeatEffect } from "./battle-reducer/staged-condition-repeat-save.ts";

function requireDamageSaveConditionEffect(
  effect: BattleActiveEffect,
): SaveGatedConditionWithRepeatEffect {
  if (!isSaveGatedConditionWithRepeatEffect(effect)) {
    throw new Error("Expected a Hideous Laughter condition effect.");
  }
  return effect;
}

function conditionEndTurnSaveHoles(
  result: ReturnType<typeof endTurn>,
): readonly Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>[] {
  if (result.tag !== "needsHoles") {
    throw new Error("Expected end-turn repeat save holes.");
  }
  return battleResolutionHolesForTest(result).filter(
    (
      hole,
    ): hole is Extract<BattleHole, { readonly kind: "savingThrowOutcome" }> =>
      hole.kind === "savingThrowOutcome" && "conditionEndTurnSave" in hole,
  );
}

function heightenedStagedConditionFixture() {
  const spell = spellRecord(saveGatedConditionWithRepeatUnitId);
  const session = spellBattle({
    preparedSpells: [spell],
    spellSlots: [{ spellLevel: 1, count: 1 }],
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
  const act = discoverBattleActs(session).find(
    (candidate) =>
      candidate.subject.tag === "actionSpell" &&
      battleActSpellPresentation(candidate)?.invocation.procedure ===
        "saveGatedConditionWithRepeat" &&
      candidate.subject.metamagic?.some(
        (selection) =>
          selection.effectKind === HEIGHTENED_METAMAGIC_EFFECT_KIND,
      ) === true,
  );
  if (act === undefined || act.subject.tag !== "actionSpell") {
    throw new Error("Expected Heightened Hideous Laughter act.");
  }
  const targetHole = requireHole(act.initialHoles, "spellTargetList");
  const heightenedHole = requireHole(act.initialHoles, "targetChoice");
  const targetFill = spellTargetListFill(
    targetHole,
    spellCasterId,
    saveGatedConditionWithRepeatUnitId,
    [spellTargetId],
  );
  const heightenedFill = targetChoiceFill(heightenedHole, spellTargetId);
  return { session, act, targetFill, heightenedFill };
}

function castHeightenedStagedCondition() {
  const { session, act, targetFill, heightenedFill } =
    heightenedStagedConditionFixture();
  const needsSave = resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [targetFill, heightenedFill],
  });
  const initialSave = requireResultHole(needsSave, "savingThrowOutcome");
  expect(initialSave.targetRollModes).toEqual([
    { targetId: spellTargetId, rollMode: "disadvantage" },
  ]);
  const resolved = resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [
      targetFill,
      heightenedFill,
      savingThrowOutcomeFill(initialSave, [
        {
          targetId: spellTargetId,
          succeeded: false,
          withoutRoll: true as const,
        },
      ]),
    ],
  });
  if (resolved.tag !== "resolved") {
    throw new Error("Expected Heightened Hideous Laughter cast to resolve.");
  }
  return resolved;
}

function targetChoiceFill(
  hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
  targetId: typeof spellTargetId,
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  return {
    kind: "targetChoice",
    holeId: hole.holeId,
    value: targetId,
    spatialFacts: [],
  };
}

describe("QMBT14 deterministic Hideous Laughter effects admission", () => {
  test("Hideous Laughter applies Prone and Incapacitated until a repeat save succeeds", () => {
    const spell = spellRecord(saveGatedConditionWithRepeatUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const act = spellAct({
      session: state,
      spellId: saveGatedConditionWithRepeatUnitId,
      slotLevel: 2,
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
        spellSlotInvocationRef(
          saveGatedConditionWithRepeatUnitId,
          2,
          "saveGatedConditionWithRepeat",
        ),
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
    const targetFill = spellTargetListFill(
      targetHole,
      spellCasterId,
      saveGatedConditionWithRepeatUnitId,
      [spellTargetId],
    );
    const needsSave = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [targetFill],
    });
    const initialSave = requireResultHole(needsSave, "savingThrowOutcome");
    const cast = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        targetFill,
        savingThrowOutcomeFill(initialSave, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    if (cast.tag !== "resolved") {
      throw new Error("Expected Hideous Laughter cast to resolve.");
    }
    const laughed = requireCombatant(cast.state, spellTargetId);
    expect(
      hasCondition(combatantConditions(BATTLE_WITHOUT_AURAS, laughed), "prone"),
    ).toBe(true);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, laughed),
        "incapacitated",
      ),
    ).toBe(true);
    expect(laughed.activeEffects).toEqual([
      expect.objectContaining({
        kind: "condition",
        conditions: ["prone", "incapacitated"],
        end: {
          kind: "endTurnSave",
          save: { ability: "wis", dc: { kind: "caster_spell_save_dc" } },
          heightenedSpellTargetDisadvantage: null,
          damageSave: { rollMode: "advantage" },
        },
        turnRestriction: { kind: "cannotEndProneOnItself" },
        sourceProcedureRef: expect.any(String),
        sourceCombatantId: spellCasterId,
        expiresAt: {
          kind: "concentration",
          combatantId: spellCasterId,
          durationTicks: saveGatedConditionWithRepeatDurationTicks,
        },
      }),
    ]);

    const targetTurn = endTurn({ state: cast.state, actorId: spellCasterId });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected caster End Turn to resolve.");
    }
    expect(
      discoverBattleActCandidates(targetTurn.state).some(
        (candidate) =>
          candidate.subject.tag === "runtimeCommand" &&
          candidate.subject.command === "standFromProne" &&
          candidate.subject.actorId === spellTargetId,
      ),
    ).toBe(false);

    const needsRepeatSave = resolveBattleSubject({
      state: targetTurn.state,
      subject: {
        tag: "runtimeCommand",
        actorId: spellTargetId,
        command: "endTurn",
      },
      fills: [],
    });
    const repeatSave = requireResultHole(needsRepeatSave, "savingThrowOutcome");
    expect(repeatSave).toEqual(
      expect.objectContaining({
        conditionEndTurnSave: expect.objectContaining({
          targetId: spellTargetId,
          conditions: ["prone", "incapacitated"],
        }),
        targetRollModes: [],
      }),
    );
    const cleared = resolveBattleSubject({
      state: targetTurn.state,
      subject: {
        tag: "runtimeCommand",
        actorId: spellTargetId,
        command: "endTurn",
      },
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
    if (cleared.tag !== "resolved") {
      throw new Error("Expected Hideous Laughter repeat save to resolve.");
    }
    const target = requireCombatant(cleared.state, spellTargetId);
    expect(
      hasCondition(combatantConditions(BATTLE_WITHOUT_AURAS, target), "prone"),
    ).toBe(false);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, target),
        "incapacitated",
      ),
    ).toBe(false);
    expect(target.activeEffects).toEqual([]);
    expect(
      requireCombatant(cleared.state, spellCasterId).concentration,
    ).toBeNull();

    const saveGatedConditionWithRepeatEffect = laughed.activeEffects.find(
      isSaveGatedConditionWithRepeatEffect,
    );
    if (saveGatedConditionWithRepeatEffect === undefined) {
      throw new Error("Expected Hideous Laughter active effect.");
    }
    const damageSaveHole =
      saveGatedConditionWithRepeatRepeatSavingThrowOutcomeHole(
        spellTargetId,
        requireDamageSaveConditionEffect(saveGatedConditionWithRepeatEffect),
        saveGatedConditionDamageOccurrenceKeyForHole(
          holeId("hideous-laughter-damage-save"),
        ),
      );
    expect(damageSaveHole.targetRollModes).toEqual([
      { targetId: spellTargetId, rollMode: "advantage" },
    ]);
    const laterDamageSaveHole =
      saveGatedConditionWithRepeatRepeatSavingThrowOutcomeHole(
        spellTargetId,
        requireDamageSaveConditionEffect(saveGatedConditionWithRepeatEffect),
        saveGatedConditionDamageOccurrenceKeyForHole(
          holeId("later-hideous-laughter-damage-save"),
        ),
      );
    expect(laterDamageSaveHole.holeId).not.toBe(damageSaveHole.holeId);
    const zeroDamage = applyBattleHitPointDamage({
      state: cast.state,
      target: laughed,
      damageAmount: 0,
      damageTypes: ["slashing"],
      deathFailuresAtZeroHp: 1,
      damageSourceId: spellCasterId,
      saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
    });
    const zeroDamageTarget = requireCombatant(zeroDamage, spellTargetId);
    expect(zeroDamageTarget.activeEffects).toContainEqual(
      saveGatedConditionWithRepeatEffect,
    );
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, zeroDamageTarget),
        "prone",
      ),
    ).toBe(true);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, zeroDamageTarget),
        "incapacitated",
      ),
    ).toBe(true);
    const damaged = applyBattleHitPointDamage({
      state: cast.state,
      target: laughed,
      damageAmount: 1,
      damageTypes: ["slashing"],
      deathFailuresAtZeroHp: 1,
      damageSourceId: spellCasterId,
      saveGatedConditionDamageRepeatSave: {
        kind: "repeatSave",
        fills: [
          savingThrowOutcomeFill(damageSaveHole, [
            {
              targetId: spellTargetId,
              succeeded: true,
              withoutRoll: true as const,
            },
          ]),
        ],
        occurrenceKey: saveGatedConditionDamageOccurrenceKeyForHole(
          holeId("hideous-laughter-damage-save"),
        ),
      },
    });
    const damagedTarget = requireCombatant(damaged, spellTargetId);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, damagedTarget),
        "prone",
      ),
    ).toBe(false);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, damagedTarget),
        "incapacitated",
      ),
    ).toBe(false);
    expect(damagedTarget.activeEffects).toEqual([]);
    expect(requireCombatant(damaged, spellCasterId).concentration).toBeNull();

    const expiringEffect = {
      ...saveGatedConditionWithRepeatEffect,
      expiresAt: {
        kind: "concentration" as const,
        combatantId: spellCasterId,
        durationTicks: elapsedTimeTicks(1),
      },
    };
    const expiringState: BattleState = {
      ...cast.state,
      combatants: new Map(cast.state.combatants)
        .set(spellCasterId, {
          ...requireCombatant(cast.state, spellCasterId),
          concentration: {
            sourceProcedureRef:
              saveGatedConditionWithRepeatEffect.sourceProcedureRef,
            effectKind: "spellEffect",
          },
        })
        .set(spellTargetId, {
          ...laughed,
          activeEffects: [expiringEffect],
        }),
    };
    const expiringTargetTurn = endTurn({
      state: expiringState,
      actorId: spellCasterId,
    });
    if (expiringTargetTurn.tag !== "resolved") {
      throw new Error("Expected caster End Turn to resolve.");
    }
    const [expiringRepeatSaveHole] = conditionEndTurnSaveHoles(
      endTurn({ state: expiringTargetTurn.state, actorId: spellTargetId }),
    );
    if (expiringRepeatSaveHole === undefined) {
      throw new Error("Expected Hideous Laughter end-turn repeat save.");
    }
    const expired = endTurn({
      state: expiringTargetTurn.state,
      actorId: spellTargetId,
      fills: [
        savingThrowOutcomeFill(expiringRepeatSaveHole, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    if (expired.tag !== "resolved") {
      throw new Error("Expected Hideous Laughter duration expiry to resolve.");
    }
    const expiredCaster = requireCombatant(expired.state, spellCasterId);
    const expiredTarget = requireCombatant(expired.state, spellTargetId);
    expect(expiredCaster.concentration).toBeNull();
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, expiredTarget),
        "prone",
      ),
    ).toBe(false);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, expiredTarget),
        "incapacitated",
      ),
    ).toBe(false);
    expect(
      expiredTarget.activeEffects.some(isSaveGatedConditionWithRepeatEffect),
    ).toBe(false);

    const fireBoltSpell = spellRecord(fireBoltUnitId);
    const spellDamageState = spellBattle({
      cantrips: [fireBoltSpell],
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    });
    const hideousAct = spellAct({
      session: spellDamageState,
      spellId: saveGatedConditionWithRepeatUnitId,
    });
    const hideousTarget = requireHole(
      hideousAct.initialHoles,
      "spellTargetList",
    );
    const hideousTargetFill = spellTargetListFill(
      hideousTarget,
      spellCasterId,
      saveGatedConditionWithRepeatUnitId,
      [spellTargetId],
    );
    const hideousInitialSave = requireResultHole(
      resolveBattleSubject({
        state: spellDamageState.state,
        subject: hideousAct.subject,
        fills: [hideousTargetFill],
      }),
      "savingThrowOutcome",
    );
    const hideousCast = resolveBattleSubject({
      state: spellDamageState.state,
      subject: hideousAct.subject,
      fills: [
        hideousTargetFill,
        savingThrowOutcomeFill(hideousInitialSave, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    if (hideousCast.tag !== "resolved") {
      throw new Error("Expected Hideous Laughter cast to resolve.");
    }
    const targetTurnForDamage = endTurn({
      state: hideousCast.state,
      actorId: spellCasterId,
    });
    if (targetTurnForDamage.tag !== "resolved") {
      throw new Error("Expected caster End Turn to resolve.");
    }
    const targetEndTurnNeedsSave = resolveBattleSubject({
      state: targetTurnForDamage.state,
      subject: {
        tag: "runtimeCommand",
        actorId: spellTargetId,
        command: "endTurn",
      },
      fills: [],
    });
    const targetEndTurnRepeatSave = requireResultHole(
      targetEndTurnNeedsSave,
      "savingThrowOutcome",
    );
    const casterTurn = resolveBattleSubject({
      state: targetTurnForDamage.state,
      subject: {
        tag: "runtimeCommand",
        actorId: spellTargetId,
        command: "endTurn",
      },
      fills: [
        savingThrowOutcomeFill(targetEndTurnRepeatSave, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    if (casterTurn.tag !== "resolved") {
      throw new Error("Expected target End Turn to resolve.");
    }
    const fireBoltAct = spellAct({
      session: battleSessionWithState(spellDamageState, casterTurn.state),
      spellId: fireBoltUnitId,
    });
    const fireBoltTarget = requireHole(
      fireBoltAct.initialHoles,
      "targetChoice",
    );
    const fireBoltTargetFill = spellTargetFill(
      fireBoltTarget,
      fireBoltUnitId,
      spellCasterId,
      spellTargetId,
    );
    const fireBoltAttack = requireResultHole(
      resolveBattleSubject({
        state: casterTurn.state,
        subject: fireBoltAct.subject,
        fills: [fireBoltTargetFill],
      }),
      "attackRoll",
    );
    const fireBoltDamage = requireResultHole(
      resolveBattleSubject({
        state: casterTurn.state,
        subject: fireBoltAct.subject,
        fills: [
          fireBoltTargetFill,
          attackRollFill(fireBoltAttack, {
            total: 18,
            naturalD20: 12,
            rollMode: fireBoltAttack.rollMode ?? "normal",
          }),
        ],
      }),
      "rolledDice",
    );
    const spellDamageNeedsRepeatSave = resolveBattleSubject({
      state: casterTurn.state,
      subject: fireBoltAct.subject,
      fills: [
        fireBoltTargetFill,
        attackRollFill(fireBoltAttack, {
          total: 18,
          naturalD20: 12,
          rollMode: fireBoltAttack.rollMode ?? "normal",
        }),
        damageRollFillWithGroups(fireBoltDamage, [[4]]),
      ],
    });
    const spellDamageRepeatSave = requireResultHole(
      spellDamageNeedsRepeatSave,
      "savingThrowOutcome",
    );
    expect(spellDamageRepeatSave).toEqual(
      expect.objectContaining({
        saveGatedConditionRepeatSave: expect.objectContaining({
          targetId: spellTargetId,
        }),
        targetRollModes: [{ targetId: spellTargetId, rollMode: "advantage" }],
      }),
    );
    expect(
      resolveBattleSubject({
        state: casterTurn.state,
        subject: fireBoltAct.subject,
        fills: [
          fireBoltTargetFill,
          attackRollFill(fireBoltAttack, {
            total: 18,
            naturalD20: 12,
            rollMode: fireBoltAttack.rollMode ?? "normal",
          }),
          damageRollFillWithGroups(fireBoltDamage, [[4]]),
          savingThrowOutcomeFill(spellDamageRepeatSave, [
            {
              targetId: spellCasterId,
              succeeded: true,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    expect(
      resolveBattleSubject({
        state: casterTurn.state,
        subject: fireBoltAct.subject,
        fills: [
          fireBoltTargetFill,
          attackRollFill(fireBoltAttack, {
            total: 18,
            naturalD20: 12,
            rollMode: fireBoltAttack.rollMode ?? "normal",
          }),
          damageRollFillWithGroups(fireBoltDamage, [[4]]),
          savingThrowOutcomeFill(spellDamageRepeatSave, [
            {
              targetId: spellTargetId,
              succeeded: false,
              withoutRoll: true as const,
            },
            {
              targetId: spellTargetId,
              succeeded: true,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("a failed Hideous Laughter save opens the target's readied-spell Reaction", () => {
    const spell = spellRecord(saveGatedConditionWithRepeatUnitId);
    const session = spellBattleWithTargetReadiedRay({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    });
    const act = spellAct({
      session,
      spellId: saveGatedConditionWithRepeatUnitId,
      slotLevel: 1,
    });
    const targetHole = requireHole(act.initialHoles, "spellTargetList");
    const targetFill = spellTargetListFill(
      targetHole,
      spellCasterId,
      saveGatedConditionWithRepeatUnitId,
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
    const target = requireCombatant(declined.state, spellTargetId);
    expect(
      hasCondition(combatantConditions(BATTLE_WITHOUT_AURAS, target), "prone"),
    ).toBe(true);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, target),
        "incapacitated",
      ),
    ).toBe(true);
    expect(target.activeEffects).toContainEqual(
      expect.objectContaining({
        kind: "condition",
        end: expect.objectContaining({
          kind: "endTurnSave",
          damageSave: { rollMode: "advantage" },
        }),
      }),
    );
  });

  test("Heightened Hideous Laughter carries Disadvantage from failed initial save to end-turn repeat save", () => {
    const resolved = castHeightenedStagedCondition();
    const laughed = requireCombatant(resolved.state, spellTargetId);
    const effect = laughed.activeEffects.find(
      isSaveGatedConditionWithRepeatEffect,
    );
    if (effect === undefined) {
      throw new Error("Expected Heightened Hideous Laughter active effect.");
    }
    expect(effect.end.heightenedSpellTargetDisadvantage).toEqual({
      kind: "heightenedSpellTargetDisadvantage",
    });

    const targetTurn = endTurn({
      state: resolved.state,
      actorId: spellCasterId,
    });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected caster End Turn to resolve.");
    }
    const needsRepeatSave = resolveBattleSubject({
      state: targetTurn.state,
      subject: {
        tag: "runtimeCommand",
        actorId: spellTargetId,
        command: "endTurn",
      },
      fills: [],
    });
    const repeatSave = requireResultHole(needsRepeatSave, "savingThrowOutcome");
    expect(repeatSave).toEqual(
      expect.objectContaining({
        conditionEndTurnSave: expect.objectContaining({
          targetId: spellTargetId,
          conditions: ["prone", "incapacitated"],
        }),
        targetRollModes: [
          { targetId: spellTargetId, rollMode: "disadvantage" },
        ],
      }),
    );
  });

  test("Heightened Hideous Laughter requests its target before the saving throw", () => {
    const { session, act, targetFill } = heightenedStagedConditionFixture();
    const needsHeightenedTarget = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [targetFill],
    });

    expect(needsHeightenedTarget).toMatchObject({ tag: "needsHoles" });
    if (needsHeightenedTarget.tag !== "needsHoles") {
      throw new Error("Expected Heightened Hideous Laughter target hole.");
    }
    expect(battleResolutionHolesForTest(needsHeightenedTarget)).toHaveLength(1);
    expect(
      battleResolutionHolesForTest(needsHeightenedTarget)[0],
    ).toMatchObject({
      kind: "targetChoice",
      label: "Spell Heightened Spell target",
      choices: expect.arrayContaining([spellTargetId]),
    });
    expect(
      battleResolutionHolesForTest(needsHeightenedTarget).some(
        (hole) => hole.kind === "savingThrowOutcome",
      ),
    ).toBe(false);
  });

  test("Heightened Hideous Laughter damage repeat save cancels damage Advantage to normal", () => {
    const resolved = castHeightenedStagedCondition();
    const laughed = requireCombatant(resolved.state, spellTargetId);
    const effect = laughed.activeEffects.find(
      isSaveGatedConditionWithRepeatEffect,
    );
    if (effect === undefined) {
      throw new Error("Expected Heightened Hideous Laughter active effect.");
    }

    const damageSaveHole =
      saveGatedConditionWithRepeatRepeatSavingThrowOutcomeHole(
        spellTargetId,
        requireDamageSaveConditionEffect(effect),
        saveGatedConditionDamageOccurrenceKeyForHole(
          holeId("heightened-hideous-laughter-damage-save"),
        ),
      );
    expect(damageSaveHole.targetRollModes).toEqual([
      { targetId: spellTargetId, rollMode: "normal" },
    ]);
  });
  test("Hideous Laughter does not leave Concentration after all initial saves succeed", () => {
    const spell = spellRecord(saveGatedConditionWithRepeatUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    });
    const act = spellAct({
      session: state,
      spellId: saveGatedConditionWithRepeatUnitId,
    });
    const targetHole = requireHole(act.initialHoles, "spellTargetList");
    const targetFill = spellTargetListFill(
      targetHole,
      spellCasterId,
      saveGatedConditionWithRepeatUnitId,
      [spellTargetId],
    );
    const initialSave = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "savingThrowOutcome",
    );
    const resolved = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        targetFill,
        savingThrowOutcomeFill(initialSave, [
          {
            targetId: spellTargetId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Hideous Laughter cast to resolve.");
    }
    const caster = requireCombatant(resolved.state, spellCasterId);
    const target = requireCombatant(resolved.state, spellTargetId);
    expect(caster.concentration).toBeNull();
    expect(
      hasCondition(combatantConditions(BATTLE_WITHOUT_AURAS, target), "prone"),
    ).toBe(false);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, target),
        "incapacitated",
      ),
    ).toBe(false);
    expect(
      target.activeEffects.some(isSaveGatedConditionWithRepeatEffect),
    ).toBe(false);
  });
  test("Hideous Laughter applies each condition independently of condition immunity", () => {
    const castWithConditionImmunity = (
      immuneCondition: "prone" | "incapacitated",
    ) => {
      const spell = spellRecord(saveGatedConditionWithRepeatUnitId);
      const baseState = spellBattle({ preparedSpells: [spell] });
      requireCombatant(baseState.state, spellTargetId);
      const allocatedState = battleStateWithAllocatedEffectForTest({
        state: baseState.state,
        ownerId: spellTargetId,
        effect: {
          kind: "conditionImmunity",
          sourceProcedureRef: battleProcedureExecutionRefForTest(
            String(heroismUnitId),
          ),
          sourceCombatantId: spellCasterId,
          condition: immuneCondition,
          expiresAt: {
            kind: "duration",
            durationTicks: elapsedTimeTicks(600),
          },
        },
      });
      const state: BattleRuntimeSession = battleRuntimeSessionForTest({
        ...baseState,
        state: allocatedState,
      });
      const act = spellAct({
        session: state,
        spellId: saveGatedConditionWithRepeatUnitId,
      });
      const targetHole = requireHole(act.initialHoles, "spellTargetList");
      const targetFill = spellTargetListFill(
        targetHole,
        spellCasterId,
        saveGatedConditionWithRepeatUnitId,
        [spellTargetId],
      );
      const initialSave = requireResultHole(
        resolveBattleSubject({
          state: state.state,
          subject: act.subject,
          fills: [targetFill],
        }),
        "savingThrowOutcome",
      );
      const resolved = resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [
          targetFill,
          savingThrowOutcomeFill(initialSave, [
            {
              targetId: spellTargetId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      });
      if (resolved.tag !== "resolved") {
        throw new Error("Expected Hideous Laughter cast to resolve.");
      }
      return requireCombatant(resolved.state, spellTargetId);
    };

    const proneImmuneTarget = castWithConditionImmunity("prone");
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, proneImmuneTarget),
        "prone",
      ),
    ).toBe(false);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, proneImmuneTarget),
        "incapacitated",
      ),
    ).toBe(true);
    expect(
      proneImmuneTarget.activeEffects.some(
        isSaveGatedConditionWithRepeatEffect,
      ),
    ).toBe(true);

    const incapacitatedImmuneTarget =
      castWithConditionImmunity("incapacitated");
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, incapacitatedImmuneTarget),
        "prone",
      ),
    ).toBe(true);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, incapacitatedImmuneTarget),
        "incapacitated",
      ),
    ).toBe(false);
    expect(
      incapacitatedImmuneTarget.activeEffects.some(
        isSaveGatedConditionWithRepeatEffect,
      ),
    ).toBe(true);
  });
  test("Hideous Laughter repeat saves clear only the saved effect", () => {
    const spell = spellRecord(saveGatedConditionWithRepeatUnitId);
    const baseState = spellBattle({
      preparedSpells: [spell],
      targetHp: 20,
      targetMaxHp: 20,
    });
    const sourceProcedureRef = requireCharacterSpellProcedureRefForTest(
      baseState,
      spellCasterId,
      spellSlotInvocationRef(
        saveGatedConditionWithRepeatUnitId,
        1,
        "saveGatedConditionWithRepeat",
      ),
    );
    const firstEffectTemplate = {
      kind: "condition",
      sourceProcedureRef,
      sourceCombatantId: spellCasterId,
      expiresAt: {
        kind: "concentration",
        combatantId: spellCasterId,
        durationTicks: saveGatedConditionWithRepeatDurationTicks,
      },
      conditions: ["prone", "incapacitated"],
      end: {
        kind: "endTurnSave",
        save: { ability: "wis", dc: { kind: "caster_spell_save_dc" } },
        heightenedSpellTargetDisadvantage: null,
        damageSave: { rollMode: "advantage" },
      },
      turnStartDamage: null,
      turnRestriction: { kind: "cannotEndProneOnItself" },
      speed: null,
    } as const;
    const secondEffectTemplate = {
      ...firstEffectTemplate,
      sourceCombatantId: spellCasterId,
      expiresAt: {
        kind: "concentration",
        combatantId: spellCasterId,
        durationTicks: saveGatedConditionWithRepeatDurationTicks,
      },
    } as const;
    const preparedState: BattleState = baseState.state;
    const allocated = battleStateWithAllocatedEffectOccurrencesForTest({
      state: preparedState,
      occurrences: [
        {
          kind: "activeEffect",
          ownerId: spellTargetId,
          effect: firstEffectTemplate,
        },
        {
          kind: "activeEffect",
          ownerId: spellTargetId,
          effect: secondEffectTemplate,
        },
      ],
    });
    const [firstOccurrence, secondOccurrence] = allocated.occurrences;
    if (
      firstOccurrence?.kind !== "activeEffect" ||
      !isSaveGatedConditionWithRepeatEffect(firstOccurrence.effect) ||
      secondOccurrence?.kind !== "activeEffect" ||
      !isSaveGatedConditionWithRepeatEffect(secondOccurrence.effect)
    ) {
      throw new Error("Expected two allocated Hideous Laughter occurrences.");
    }
    const firstEffect = firstOccurrence.effect;
    const secondEffect = secondOccurrence.effect;
    const state = allocated.state;

    const damageSaveHole =
      saveGatedConditionWithRepeatRepeatSavingThrowOutcomeHole(
        spellTargetId,
        requireDamageSaveConditionEffect(firstEffect),
        saveGatedConditionDamageOccurrenceKeyForHole(
          holeId("first-allocated-hideous-laughter-damage-save"),
        ),
      );
    const afterDamage = applyBattleHitPointDamage({
      state,
      target: requireCombatant(state, spellTargetId),
      damageAmount: 1,
      damageTypes: ["slashing"],
      deathFailuresAtZeroHp: 1,
      saveGatedConditionDamageRepeatSave: {
        kind: "repeatSave",
        fills: [
          savingThrowOutcomeFill(damageSaveHole, [
            {
              targetId: spellTargetId,
              succeeded: true,
              withoutRoll: true as const,
            },
          ]),
        ],
        occurrenceKey: saveGatedConditionDamageOccurrenceKeyForHole(
          holeId("first-allocated-hideous-laughter-damage-save"),
        ),
      },
    });
    const damageTarget = requireCombatant(afterDamage, spellTargetId);
    expect(
      damageTarget.activeEffects.filter(isSaveGatedConditionWithRepeatEffect),
    ).toEqual([expect.objectContaining({ sourceCombatantId: spellCasterId })]);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, damageTarget),
        "prone",
      ),
    ).toBe(true);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, damageTarget),
        "incapacitated",
      ),
    ).toBe(true);

    const secondDamageSaveHole =
      saveGatedConditionWithRepeatRepeatSavingThrowOutcomeHole(
        spellTargetId,
        requireDamageSaveConditionEffect(secondEffect),
        saveGatedConditionDamageOccurrenceKeyForHole(
          holeId("first-allocated-hideous-laughter-damage-save"),
        ),
      );
    const afterAllDamageSaves = applyBattleHitPointDamage({
      state,
      target: requireCombatant(state, spellTargetId),
      damageAmount: 1,
      damageTypes: ["slashing"],
      deathFailuresAtZeroHp: 1,
      saveGatedConditionDamageRepeatSave: {
        kind: "repeatSave",
        fills: [
          savingThrowOutcomeFill(damageSaveHole, [
            {
              targetId: spellTargetId,
              succeeded: true,
              withoutRoll: true as const,
            },
          ]),
          savingThrowOutcomeFill(secondDamageSaveHole, [
            {
              targetId: spellTargetId,
              succeeded: true,
              withoutRoll: true as const,
            },
          ]),
        ],
        occurrenceKey: saveGatedConditionDamageOccurrenceKeyForHole(
          holeId("first-allocated-hideous-laughter-damage-save"),
        ),
      },
    });
    const allDamageSavesTarget = requireCombatant(
      afterAllDamageSaves,
      spellTargetId,
    );
    expect(
      allDamageSavesTarget.activeEffects.some(
        isSaveGatedConditionWithRepeatEffect,
      ),
    ).toBe(false);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, allDamageSavesTarget),
        "prone",
      ),
    ).toBe(false);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, allDamageSavesTarget),
        "incapacitated",
      ),
    ).toBe(false);

    const targetTurn = endTurn({ state, actorId: spellCasterId });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected caster End Turn to resolve.");
    }
    const [firstEndTurnHole, secondEndTurnHole] = conditionEndTurnSaveHoles(
      endTurn({ state: targetTurn.state, actorId: spellTargetId }),
    );
    if (firstEndTurnHole === undefined || secondEndTurnHole === undefined) {
      throw new Error("Expected two Hideous Laughter end-turn repeat saves.");
    }
    const afterEndTurn = endTurn({
      state: targetTurn.state,
      actorId: spellTargetId,
      fills: [
        savingThrowOutcomeFill(firstEndTurnHole, [
          {
            targetId: spellTargetId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
        savingThrowOutcomeFill(secondEndTurnHole, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    if (afterEndTurn.tag !== "resolved") {
      throw new Error("Expected target End Turn to resolve.");
    }
    const endTurnTarget = requireCombatant(afterEndTurn.state, spellTargetId);
    expect(
      endTurnTarget.activeEffects.filter(isSaveGatedConditionWithRepeatEffect),
    ).toEqual([expect.objectContaining({ sourceCombatantId: spellCasterId })]);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, endTurnTarget),
        "prone",
      ),
    ).toBe(true);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, endTurnTarget),
        "incapacitated",
      ),
    ).toBe(true);
  });
  test("Hideous Laughter does not break Concentration when Incapacitated immunity prevents Incapacitated", () => {
    const spell = spellRecord(saveGatedConditionWithRepeatUnitId);
    const baseState = spellBattle({ preparedSpells: [spell] });
    const target = requireCombatant(baseState.state, spellTargetId);
    const targetConcentration = {
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        String(heroismUnitId),
      ),
      effectKind: "spellEffect" as const,
    };
    const concentratingState: BattleState = {
      ...baseState.state,
      combatants: new Map(baseState.state.combatants).set(spellTargetId, {
        ...target,
        concentration: targetConcentration,
      }),
    };
    const allocatedState = battleStateWithAllocatedEffectOccurrencesForTest({
      state: concentratingState,
      occurrences: [
        {
          kind: "activeEffect",
          ownerId: spellTargetId,
          effect: {
            kind: "conditionImmunity",
            sourceProcedureRef: battleProcedureExecutionRefForTest(
              String(heroismUnitId),
            ),
            sourceCombatantId: spellTargetId,
            condition: "incapacitated",
            expiresAt: {
              kind: "duration",
              durationTicks: elapsedTimeTicks(600),
            },
          },
        },
        {
          kind: "activeEffect",
          ownerId: spellTargetId,
          effect: {
            kind: "turnStartTemporaryHitPoints",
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
    const state: BattleRuntimeSession = battleRuntimeSessionForTest({
      ...baseState,
      state: allocatedState,
    });
    const act = spellAct({
      session: state,
      spellId: saveGatedConditionWithRepeatUnitId,
    });
    const targetHole = requireHole(act.initialHoles, "spellTargetList");
    const targetFill = spellTargetListFill(
      targetHole,
      spellCasterId,
      saveGatedConditionWithRepeatUnitId,
      [spellTargetId],
    );
    const initialSave = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "savingThrowOutcome",
    );
    const resolved = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        targetFill,
        savingThrowOutcomeFill(initialSave, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Hideous Laughter cast to resolve.");
    }
    const resolvedTarget = requireCombatant(resolved.state, spellTargetId);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, resolvedTarget),
        "prone",
      ),
    ).toBe(true);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, resolvedTarget),
        "incapacitated",
      ),
    ).toBe(false);
    expect(resolvedTarget.concentration).toEqual(targetConcentration);
    expect(
      resolvedTarget.activeEffects.some(
        (effect) => effect.kind === "turnStartTemporaryHitPoints",
      ),
    ).toBe(true);
  });
});

function battleSessionWithState(
  session: BattleRuntimeSession,
  state: BattleState,
): BattleRuntimeSession {
  return battleRuntimeSessionForTest({ ...session, state });
}
