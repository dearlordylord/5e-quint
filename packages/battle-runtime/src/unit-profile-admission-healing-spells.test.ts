import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection QMBT25 healing_word
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection QMBT32 cure_wounds mass_healing_word
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection QMBT34 mass_cure_wounds
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  requireCharacterSpellProcedureRefForTest,
  requireOrdinaryFrontier,
} from "./battle-runtime.test-support.ts";
import { describe, expect, test } from "vitest";
import cureWoundsInput from "../../surface/content/cure_wounds.json";
import massCureWoundsInput from "../../surface/content/mass_cure_wounds.json";
import {
  cureWoundsUnitId,
  healingWordUnitId,
  massCureWoundsUnitId,
  massHealingTargetIds,
  massHealingWordUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  requireHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  spellAct,
  spellHoleInvocation,
  spellTargetFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  decodeSpellRecordForTest,
  spellRecord,
} from "./unit-profile-admission-spell-record.test-support.ts";
import {
  applyBattleHitPointDamage,
  battleAreaId,
  hasCondition,
  inspectRegisteredSpellMechanicsForTest,
  movementFeet,
  resolveBattleSubject,
  spellSlotInvocationRef,
} from "./unit-profile-admission.test-support.ts";

function syntheticHealingSpellWithTargetSelection(
  input: typeof cureWoundsInput | typeof massCureWoundsInput,
  id: string,
  targetKinds: readonly string[],
) {
  const freshInput = structuredClone(input);
  return decodeSpellRecordForTest({
    ...freshInput,
    id,
    name: id,
    provenance: { kind: "synthetic-test", section: id },
    mechanics: {
      ...freshInput.mechanics,
      phases: freshInput.mechanics.phases.map((phase) => ({
        ...phase,
        attachment: {
          ...phase.attachment,
          value: {
            ...phase.attachment.value,
            selection: {
              ...phase.attachment.value.selection,
              targetKinds,
            },
          },
        },
      })),
    },
  });
}

describe("QMBT25 deterministic Spell Unit admission re-triage", () => {
  test("healing_word is admitted through catalog spell access and projected as a Bonus Action healing spell", () => {
    const spell = spellRecord(healingWordUnitId);
    const state = spellBattle({ preparedSpells: [spell] });
    const act = bonusSpellAct({
      session: state,
      spellId: healingWordUnitId,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "bonusActionSpell",
      actorId: spellCasterId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        state,
        spellCasterId,
        spellSlotInvocationRef("healing_word", 1, "directHitPointRestoration"),
      ),
      mode: { tag: "cast" },
    });
    expect(act.initialHoles).toEqual([
      expect.objectContaining({
        kind: "targetChoice",
        choices: [spellCasterId, spellTargetId],
      }),
    ]);
    const targetHole = requireHole(act.initialHoles, "targetChoice");
    const awaitingHealingRoll = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        spellTargetFill(
          targetHole,
          healingWordUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ],
    });
    expect(awaitingHealingRoll).toMatchObject({ tag: "needsHoles" });
    if (awaitingHealingRoll.tag !== "needsHoles") {
      throw new Error("Expected Healing Word healing roll hole.");
    }

    expect(
      spellHoleInvocation(
        state,
        battleResolutionHolesForTest(awaitingHealingRoll),
      ),
    ).toEqual(
      expect.objectContaining({
        procedure: "directHitPointRestoration",
        resource: { tag: "spellSlot", slotPool: "spellcasting", slotLevel: 1 },
        healing: {
          expr: { dice: 2, dieSize: 4, flat: 3 },
        },
        rangeFeet: 60,
      }),
    );
  });

  test("Healing Word restores a positive-HP Unconscious target through the public procedure", () => {
    const spell = spellRecord(healingWordUnitId);
    const session = spellBattle({ preparedSpells: [spell] });
    const target = session.state.combatants.get(spellTargetId);
    if (target === undefined) {
      throw new Error("Expected Healing Word target.");
    }
    const knockedOutState = applyBattleHitPointDamage({
      saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
      state: session.state,
      target,
      damageAmount: Number(target.hp),
      damageTypes: ["slashing"],
      deathFailuresAtZeroHp: 1,
      damageDisposition: { kind: "knockOut" },
    });
    const knockedOutSession = battleRuntimeSessionForTest({
      ...session,
      state: knockedOutState,
    });
    const act = bonusSpellAct({
      session: knockedOutSession,
      spellId: healingWordUnitId,
    });
    const targetHole = requireHole(act.initialHoles, "targetChoice");
    const targetFill = spellTargetFill(
      targetHole,
      healingWordUnitId,
      spellCasterId,
      spellTargetId,
    );
    const awaitingHealingRoll = resolveBattleSubject({
      state: knockedOutSession.state,
      subject: act.subject,
      fills: [targetFill],
    });
    if (awaitingHealingRoll.tag !== "needsHoles") {
      throw new Error("Expected Healing Word healing roll hole.");
    }
    const healingRoll = requireHole(
      battleResolutionHolesForTest(awaitingHealingRoll),
      "rolledDice",
    );
    const resolved = resolveBattleSubject({
      state: awaitingHealingRoll.state,
      subject: requireOrdinaryFrontier(awaitingHealingRoll).replaySubject,
      fills: [targetFill, damageRollFillWithGroups(healingRoll, [[1, 1]])],
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Healing Word to restore the target.");
    }
    const restored = resolved.state.combatants.get(spellTargetId);
    if (restored === undefined) {
      throw new Error("Expected restored Healing Word target.");
    }

    expect(Number(restored.hp)).toBe(6);
    expect(Number(restored.maxHp)).toBe(Number(target.maxHp));
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, restored),
        "unconscious",
      ),
    ).toBe(false);
    expect(restored.positiveHpUnconscious).toBeNull();
    expect(restored.zeroHpLifecycle).toEqual(target.zeroHpLifecycle);
  });
});

describe("QMBT32 deterministic direct Hit Point restoration spell admission", () => {
  test("direct and area healing admission requires creature-only target selections", () => {
    const mutations = [
      {
        id: "synthetic_cure_wounds_object_targets",
        input: cureWoundsInput,
        targetKinds: ["object"],
        spellLevel: 1 as const,
      },
      {
        id: "synthetic_mass_cure_wounds_creature_object_targets",
        input: massCureWoundsInput,
        targetKinds: ["creature", "object"],
        spellLevel: 5 as const,
      },
    ] as const;

    for (const mutation of mutations) {
      const spell = syntheticHealingSpellWithTargetSelection(
        mutation.input,
        mutation.id,
        mutation.targetKinds,
      );

      expect(inspectRegisteredSpellMechanicsForTest(spell).tag).toBe(
        "rejected",
      );
    }
  });

  test("cure_wounds is admitted through catalog spell access and projected as a Magic Action healing spell", () => {
    const spell = spellRecord(cureWoundsUnitId);
    const state = spellBattle({ preparedSpells: [spell] });
    const act = spellAct({
      session: state,
      spellId: cureWoundsUnitId,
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
        spellSlotInvocationRef("cure_wounds", 1, "directHitPointRestoration"),
      ),
      mode: { tag: "cast" },
    });
    const targetHole = requireHole(act.initialHoles, "targetChoice");
    const awaitingHealingRoll = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        spellTargetFill(
          targetHole,
          cureWoundsUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ],
    });
    expect(awaitingHealingRoll).toMatchObject({ tag: "needsHoles" });
    if (awaitingHealingRoll.tag !== "needsHoles") {
      throw new Error("Expected Cure Wounds healing roll hole.");
    }
    expect(
      spellHoleInvocation(
        state,
        battleResolutionHolesForTest(awaitingHealingRoll),
      ),
    ).toEqual(
      expect.objectContaining({
        procedure: "directHitPointRestoration",
        actionCost: "magicAction",
        targeting: { kind: "targetList", minTargets: 1, maxTargets: 1 },
        resource: { tag: "spellSlot", slotPool: "spellcasting", slotLevel: 1 },
        healing: {
          expr: { dice: 2, dieSize: 8, flat: 3 },
        },
        rangeFeet: 5,
      }),
    );
  });

  test("mass_healing_word is admitted as up-to-six Bonus Action healing and rejects adjacent invalid target counts", () => {
    const spell = spellRecord(massHealingWordUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 3, count: 1 }],
      extraTargetIds: massHealingTargetIds.slice(1),
    });
    const act = bonusSpellAct({
      session: state,
      spellId: massHealingWordUnitId,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "bonusActionSpell",
      actorId: spellCasterId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        state,
        spellCasterId,
        spellSlotInvocationRef(
          "mass_healing_word",
          3,
          "directHitPointRestoration",
        ),
      ),
      mode: { tag: "cast" },
    });
    const targetListHole = requireHole(act.initialHoles, "spellTargetList");
    expect(targetListHole).toEqual(
      expect.objectContaining({
        minTargets: 1,
        maxTargets: 6,
      }),
    );
    expect(spellHoleInvocation(state, act.initialHoles)).toEqual(
      expect.objectContaining({
        procedure: "directHitPointRestoration",
        actionCost: "bonusAction",
        targeting: { kind: "targetList", minTargets: 1, maxTargets: 6 },
        resource: { tag: "spellSlot", slotPool: "spellcasting", slotLevel: 3 },
        healing: {
          expr: { dice: 2, dieSize: 4, flat: 3 },
        },
      }),
    );

    expect(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [
          spellTargetListFill(
            targetListHole,
            spellCasterId,
            massHealingWordUnitId,
            [],
          ),
        ],
      }),
    ).toMatchObject({ tag: "invalid" });
    expect(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [
          spellTargetListFill(
            targetListHole,
            spellCasterId,
            massHealingWordUnitId,
            massHealingTargetIds,
          ),
        ],
      }),
    ).toMatchObject({ tag: "invalid" });
  });

  test("mass_cure_wounds is admitted as up-to-six point-origin Sphere Magic Action healing", () => {
    const spell = spellRecord(massCureWoundsUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 5, count: 1 }],
      extraTargetIds: massHealingTargetIds.slice(1),
    });
    const act = spellAct({
      session: state,
      spellId: massCureWoundsUnitId,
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
          "mass_cure_wounds",
          5,
          "directHitPointRestoration",
        ),
      ),
      mode: { tag: "cast" },
    });
    const targetListHole = requireHole(act.initialHoles, "spellTargetList");
    expect(targetListHole).toEqual(
      expect.objectContaining({
        minTargets: 1,
        maxTargets: 6,
      }),
    );
    expect(spellHoleInvocation(state, act.initialHoles)).toEqual(
      expect.objectContaining({
        procedure: "directHitPointRestoration",
        actionCost: "magicAction",
        targeting: {
          kind: "pointOriginSphereTargetList",
          minTargets: 1,
          maxTargets: 6,
          area: { kind: "pointOriginSphere", radiusFeet: 30 },
        },
        resource: { tag: "spellSlot", slotPool: "spellcasting", slotLevel: 5 },
        healing: {
          expr: { dice: 5, dieSize: 8, flat: 3 },
        },
        rangeFeet: 60,
      }),
    );
  });

  test("mass_cure_wounds rejects target lists without one shared point-origin Sphere", () => {
    const spell = spellRecord(massCureWoundsUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 5, count: 1 }],
      extraTargetIds: massHealingTargetIds.slice(1),
    });
    const act = spellAct({
      session: state,
      spellId: massCureWoundsUnitId,
    });
    const targetListHole = requireHole(act.initialHoles, "spellTargetList");
    const targetIds = [spellTargetId, massHealingTargetIds[1]];

    expect(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [
          {
            kind: "spellTargetList",
            holeId: targetListHole.holeId,
            value: { targetIds },
            spatialFacts: [
              {
                kind: "spellTargetsInPointOriginSphere",
                casterId: spellCasterId,
                sourceProcedureRef: expect.any(String),
                areaId: battleAreaId("area-a"),
                radiusFeet: movementFeet(30),
                targetIds: [targetIds[0]],
              },
              {
                kind: "spellTargetsInPointOriginSphere",
                casterId: spellCasterId,
                sourceProcedureRef: expect.any(String),
                areaId: battleAreaId("area-b"),
                radiusFeet: movementFeet(30),
                targetIds: [targetIds[1]],
              },
            ],
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "Area healing targets must share one selected point-origin Sphere.",
    });
  });

  test("mass_cure_wounds level 6 slot scaling adds one healing die", () => {
    const spell = spellRecord(massCureWoundsUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 6, count: 1 }],
    });
    const act = spellAct({
      session: state,
      spellId: massCureWoundsUnitId,
      slotLevel: 6,
    });
    const targetListHole = requireHole(act.initialHoles, "spellTargetList");
    const awaitingHealingRoll = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        spellTargetListFill(
          targetListHole,
          spellCasterId,
          massCureWoundsUnitId,
          [spellTargetId],
        ),
      ],
    });

    expect(awaitingHealingRoll).toMatchObject({ tag: "needsHoles" });
    if (awaitingHealingRoll.tag !== "needsHoles") {
      throw new Error("Expected Mass Cure Wounds healing roll hole.");
    }
    expect(
      spellHoleInvocation(
        state,
        battleResolutionHolesForTest(awaitingHealingRoll),
      ),
    ).toEqual(
      expect.objectContaining({
        procedure: "directHitPointRestoration",
        resource: { tag: "spellSlot", slotPool: "spellcasting", slotLevel: 6 },
        healing: {
          expr: { dice: 6, dieSize: 8, flat: 3 },
        },
      }),
    );
  });
});
