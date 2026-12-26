import { finiteConcentrationForTest } from "./finite-concentration.test-support.ts";
import { optionalCombatantConditions } from "./condition-ledger.test-support.ts";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { SpellCombiningKeySchema } from "./procedure-execution/spell-combining-key.ts";
import { spellProcedureExecution } from "./character-execution-admission.ts";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { unitId } from "@dnd/shared/game-facts";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { BattleHoleSchema, type BattleProcedureExecutionRef } from "./index.ts";
import type {
  BattleActiveEffect,
  BattleSpellSpeedModifierEffect,
} from "./active-effect/types.ts";
import aidInput from "../../surface/content/aid.json";
import falseLifeInput from "../../surface/content/false_life.json";
import heroismInput from "../../surface/content/heroism.json";
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SRDINV30A false_life longstrider shield_of_faith
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SRDINV30D heroism
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-SPELL-AID aid
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-SPELL-BARKSKIN barkskin
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-SPELL-SPIDER-CLIMB spider_climb
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L3-FOLLOWUP-FLY-END-FALL-WITNESS fly
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.scalar-buff spell.invocation-condition-immunity-turn-start-temporary-hit-points
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SCALAR_BUFF_ACTIVE_EFFECTS
import { defaultArmorClassState } from "@dnd/shared-algebras/armor-class-algebra";
import { PositiveInteger, spellSlotLevel } from "@dnd/shared/types";
import {
  spellActivationEffectPath,
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellMechanicsRootPath,
  spellOngoingAttachmentPath,
  spellOngoingAuthoredConditionalMechanicPath,
  spellOngoingOperationEffectPath,
  spellOngoingOperationPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { SpellMechanics, SpellRecord } from "@dnd/surface/surface/types";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";
import {
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
  battleStateWithAllocatedEffectOccurrencesForTest,
  battleFrontierInterruptDecisionForState,
  discoverBattleActCandidates,
  requireCharacterSpellProcedureRefForTest,
  characterSpellInvocationRefForProcedureRefForTest,
} from "./battle-runtime.test-support.ts";
import {
  aidUnitId,
  barkskinUnitId,
  falseLifeUnitId,
  flyUnitId,
  heroismUnitId,
  longstriderUnitId,
  shieldOfFaithUnitId,
  spellCasterId,
  spellTargetId,
  spiderClimbUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  knownWillingSpellTargetFill,
  knownWillingSpellTargetListFill,
  spellAct,
  spellHoleInvocation,
  spellTargetFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  decodeSpellRecordForTest,
  spellAdmissionSource,
  spellRecord,
} from "./unit-profile-admission-spell-record.test-support.ts";
import { battleSpellExecutionSourceFromAdmission } from "./battle-state-execution.ts";
import type {
  BattleCreatureState,
  BattleSpellAdmissionSource,
} from "./battle-state-execution.ts";
import type { CharacterSpellAdmissionActor } from "./battle-reducer/spell-procedure-profiles/profile.ts";
import type { SpellMechanicsAdmissionSource } from "./battle-reducer/spell-procedure-profiles/spell-mechanics-admission.ts";
import { conditionImmunityAndTurnStartTemporaryHitPointsProfile } from "./battle-reducer/spell-procedure-profiles/condition-immunity-turn-start-temporary-hit-points.ts";
import { scalarBuffProfile } from "./battle-reducer/spell-procedure-profiles/scalar-buff.ts";
import {
  spellInvocationRequiresKnownWillingTarget,
  spellTargetIsKnownWilling,
} from "./battle-reducer/spells-targeting.ts";
import {
  applyCondition,
  applyBattleHitPointDamage,
  breakBattleConcentration,
  combatantId,
  DieRollResult,
  Hp,
  elapsedTimeTicks,
  endTurn,
  hasCondition,
  holeId,
  movementDeltaFeet,
  movementFeet,
  resolveBattleInterrupt,
  resolveBattleSubject,
  resolveFallingCreatureMitigationLanding,
  resolveFlySpeedGrantEndFallCleanup,
  inspectRegisteredSpellMechanicsForTest,
  snapshotBattle,
  spellSlotInvocationRef,
} from "./unit-profile-admission.test-support.ts";
import type {
  BattleFill,
  BattleFallingCreatureMitigationTriggerFact,
  BattleFlySpeedGrantEndFallCleanupFrame,
  BattleHole,
  BattleState,
  CombatantId,
  EndedFlySpeedGrant,
} from "./unit-profile-admission.test-support.ts";

const featherFallUnitId = "feather_fall";

function withoutKnownWillingFacts<
  T extends Extract<
    BattleFill,
    { readonly kind: "targetChoice" | "spellTargetList" }
  >,
>(fill: T): T {
  return {
    ...fill,
    spatialFacts: fill.spatialFacts?.filter(
      (fact) => fact.kind !== "spellTargetKnownWilling",
    ),
  };
}

describe("SRDINV30A deterministic scalar buff Spell Unit admission", () => {
  test("does not represent canonical or renamed Jump mechanics", () => {
    const canonical = spellAdmissionSource(spellRecord("jump"));
    const renamed = {
      ...canonical,
      id: unitId("synthetic_leaping_translocation"),
      name: "Synthetic Leaping Translocation",
    };

    expect(
      scalarBuffProfile.admitMechanics(heroismMechanicsSource(canonical)),
    ).toEqual({ tag: "notRepresented" });
    expect(
      scalarBuffProfile.admitMechanics(heroismMechanicsSource(renamed)),
    ).toEqual({ tag: "notRepresented" });
  });

  test("does not claim canonical or renamed Haste mechanics", () => {
    const canonical = spellAdmissionSource(spellRecord("haste"));
    const renamed = {
      ...canonical,
      id: unitId("synthetic_accelerating_transformation"),
      name: "Synthetic Accelerating Transformation",
    };

    expect(
      scalarBuffProfile.admitMechanics(heroismMechanicsSource(canonical)),
    ).toEqual({ tag: "notRepresented" });
    expect(
      scalarBuffProfile.admitMechanics(heroismMechanicsSource(renamed)),
    ).toEqual({ tag: "notRepresented" });
  });

  test.each([
    ["deleted", () => []],
    ["replaced", () => [{ kind: "none" as const }]],
    [
      "malformed",
      () => [{ kind: "modify_speed" as const, delta: 10, unit: "squares" }],
    ],
  ] as const)(
    "retains Longstrider ownership when its scalar effect is %s",
    (_label, replacementEffects) => {
      const source = spellAdmissionSource(spellRecord(longstriderUnitId));
      const mechanics = structuredClone(source.mechanics);
      if (mechanics.family !== "activation") {
        throw new Error("Expected Longstrider activation mechanics.");
      }
      const phase = mechanics.phases[0];
      if (phase?.kind !== "direct") {
        throw new Error("Expected Longstrider direct phase.");
      }
      Reflect.set(phase, "effects", replacementEffects());

      const result = scalarBuffProfile.admitMechanics({
        ...heroismMechanicsSource(source),
        mechanics,
      });

      expect(result.tag).toBe("unsupported");
      expect(heroismIssueFacts(result)).toEqual([
        {
          failedFact: "effect",
          mechanicsPath: spellActivationEffectPath(
            PositiveInteger(1),
            PositiveInteger(1),
          ),
        },
      ]);
    },
  );

  test.each([
    aidUnitId,
    falseLifeUnitId,
    longstriderUnitId,
    shieldOfFaithUnitId,
    barkskinUnitId,
    spiderClimbUnitId,
    flyUnitId,
  ] as const)(
    "admits canonical and renamed %s scalar mechanics without identity dispatch",
    (spellId) => {
      const canonical = spellAdmissionSource(spellRecord(spellId));
      const renamed = {
        ...canonical,
        id: unitId(`synthetic_renamed_${spellId}`),
        name: "Synthetic Renamed Scalar Spell",
      };

      expect(
        scalarBuffProfile.admitMechanics(heroismMechanicsSource(canonical)).tag,
      ).toBe("supported");
      expect(
        scalarBuffProfile.admitMechanics(heroismMechanicsSource(renamed)).tag,
      ).toBe("supported");
    },
  );

  test("retains a projectable activation scalar effect with an extra sibling", () => {
    const source = spellAdmissionSource(spellRecord(longstriderUnitId));
    const mechanics = structuredClone(source.mechanics);
    if (mechanics.family !== "activation") {
      throw new Error("Expected Longstrider activation mechanics.");
    }
    const phase = mechanics.phases[0];
    if (phase?.kind !== "direct") {
      throw new Error("Expected Longstrider direct phase.");
    }
    Reflect.set(phase, "effects", [...(phase.effects ?? []), { kind: "none" }]);

    const result = scalarBuffProfile.admitMechanics({
      ...heroismMechanicsSource(source),
      mechanics,
    });

    expect(result.tag).toBe("unsupported");
    expect(heroismIssueFacts(result)).toEqual([
      {
        failedFact: "effect",
        mechanicsPath: spellActivationEffectPath(
          PositiveInteger(1),
          PositiveInteger(2),
        ),
      },
    ]);
  });

  test.each([
    ["deleted", []],
    ["replaced", [{ trigger: { kind: "passive" }, effect: { kind: "none" } }]],
    [
      "malformed",
      [
        {
          trigger: { kind: "passive" },
          effect: { kind: "modify_ac_set_floor", const: 0 },
        },
      ],
    ],
  ] as const)(
    "retains Barkskin ownership when its ongoing scalar operation is %s",
    (label, replacementOperations) => {
      const source = spellAdmissionSource(spellRecord(barkskinUnitId));
      const mechanics = structuredClone(source.mechanics);
      if (mechanics.family !== "ongoing_effect") {
        throw new Error("Expected Barkskin ongoing mechanics.");
      }
      Reflect.set(mechanics, "operations", replacementOperations);

      const result = scalarBuffProfile.admitMechanics({
        ...heroismMechanicsSource(source),
        mechanics,
      });

      expect(result.tag).toBe("unsupported");
      expect(heroismIssueFacts(result)).toEqual(
        label === "deleted"
          ? [
              {
                failedFact: "operationCount",
                mechanicsPath: spellOngoingOperationPath(PositiveInteger(1)),
              },
              {
                failedFact: "operation",
                mechanicsPath: spellOngoingOperationEffectPath(
                  PositiveInteger(1),
                ),
              },
              {
                failedFact: "effect",
                mechanicsPath: spellOngoingOperationEffectPath(
                  PositiveInteger(1),
                ),
              },
            ]
          : label === "replaced"
            ? [
                {
                  failedFact: "operation",
                  mechanicsPath: spellOngoingOperationEffectPath(
                    PositiveInteger(1),
                  ),
                },
                {
                  failedFact: "effect",
                  mechanicsPath: spellOngoingOperationEffectPath(
                    PositiveInteger(1),
                  ),
                },
              ]
            : [
                {
                  failedFact: "effect",
                  mechanicsPath: spellOngoingOperationEffectPath(
                    PositiveInteger(1),
                  ),
                },
              ],
      );
    },
  );

  test("retains a projectable ongoing scalar effect with an extra sibling", () => {
    const source = spellAdmissionSource(spellRecord(barkskinUnitId));
    const mechanics = structuredClone(source.mechanics);
    if (mechanics.family !== "ongoing_effect") {
      throw new Error("Expected Barkskin ongoing mechanics.");
    }
    Reflect.set(mechanics, "operations", [
      ...mechanics.operations,
      { trigger: { kind: "passive" }, effect: { kind: "none" } },
    ]);

    const result = scalarBuffProfile.admitMechanics({
      ...heroismMechanicsSource(source),
      mechanics,
    });

    expect(result.tag).toBe("unsupported");
    expect(heroismIssueFacts(result)).toEqual([
      {
        failedFact: "operationCount",
        mechanicsPath: spellOngoingOperationPath(PositiveInteger(2)),
      },
    ]);
  });

  test("false_life is admitted as self Temporary Hit Points with slot scaling", () => {
    const spell = spellRecord(falseLifeUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const state = session.state;
    const act = spellAct({
      session,
      spellId: falseLifeUnitId,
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
        spellSlotInvocationRef(falseLifeUnitId, 2, "scalarBuff"),
      ),
      mode: { tag: "cast" },
    });
    const tempHpHole = requireHole(act.initialHoles, "rolledDice");
    expect(spellHoleInvocation(session, [tempHpHole])).toEqual(
      expect.objectContaining({
        procedure: "scalarBuff",
        effect: {
          kind: "temporaryHitPoints",
          amount: { expr: { dice: 2, dieSize: 4, flat: 9 } },
        },
      }),
    );

    const resolved = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [damageRollFillWithGroups(tempHpHole, [[4, 3]])],
    });

    expect(resolved).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          expect.objectContaining({
            combatantId: spellCasterId,
            tempHp: 16,
          }),
          expect.anything(),
        ],
      },
    });
  });

  test.each([
    {
      existing: 20,
      level: 1,
      dice: [1, 1],
      granted: 6,
      choice: "replaceWithGranted",
      expected: 6,
    },
    {
      existing: 3,
      level: 2,
      dice: [4, 3],
      granted: 16,
      choice: "keepExisting",
      expected: 3,
    },
  ] as const)(
    "False Life lets the caster choose $expected Temporary Hit Points",
    ({ existing, level, dice, granted, choice, expected }) => {
      const baseline = spellBattle({
        preparedSpells: [
          spellRecord(falseLifeUnitId),
          spellRecord(longstriderUnitId),
        ],
        spellSlots: [{ spellLevel: level, count: 1 }],
      });
      const caster = requireCombatant(baseline.state, spellCasterId);
      const state = {
        ...baseline.state,
        combatants: new Map(baseline.state.combatants).set(spellCasterId, {
          ...caster,
          tempHp: Hp(existing),
        }),
      };
      const session = battleRuntimeSessionForTest({ ...baseline, state });
      const act = spellAct({
        session,
        spellId: falseLifeUnitId,
        slotLevel: level,
      });
      const roll = damageRollFillWithGroups(
        requireHole(act.initialHoles, "rolledDice"),
        [dice],
      );
      const pending = resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [roll],
      });
      if (pending.tag !== "needsHoles") {
        throw new Error(
          "Expected False Life to ask which Temporary Hit Points to keep.",
        );
      }
      const hole = requireResultHole(pending, "temporaryHitPointChoice");
      expect(hole).toMatchObject({
        recipientId: spellCasterId,
        existingTemporaryHitPoints: existing,
        grantedTemporaryHitPoints: granted,
      });
      expect(
        Schema.decodeUnknownSync(BattleHoleSchema)(
          Schema.encodeSync(BattleHoleSchema)(hole),
        ),
      ).toEqual(hole);
      expect(pending.snapshot.combatants).toEqual(
        snapshotBattle(state).combatants,
      );
      const selection = {
        kind: "temporaryHitPointChoice",
        holeId: hole.holeId,
        value: choice,
      } as const;
      expect(
        resolveBattleSubject({
          state,
          subject: act.subject,
          fills: [roll, selection, selection],
        }),
      ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
      expect(
        resolveBattleSubject({
          state: baseline.state,
          subject: act.subject,
          fills: [roll, selection],
        }),
      ).toMatchObject({
        tag: "invalid",
        reason: "invalidFill",
        message:
          "Each Temporary Hit Point choice must answer a different offered choice.",
      });
      const longstrider = spellAct({
        session,
        spellId: longstriderUnitId,
        slotLevel: level,
      });
      for (const invalid of [
        resolveBattleSubject({
          state,
          subject: act.subject,
          fills: [selection],
        }),
        resolveBattleSubject({
          state,
          subject: act.subject,
          fills: [
            roll,
            {
              ...selection,
              holeId: holeId("foreign-temporary-hit-point-choice"),
            },
          ],
        }),
        resolveBattleSubject({
          state,
          subject: longstrider.subject,
          fills: [selection],
        }),
      ]) {
        expect(invalid).toMatchObject({
          tag: "invalid",
          reason: "invalidFill",
        });
      }
      const resolved = resolveBattleSubject({
        state: pending.state,
        subject: act.subject,
        fills: [roll, selection],
      });
      if (resolved.tag !== "resolved") {
        throw new Error(
          "Expected the Temporary Hit Point choice to resolve False Life.",
        );
      }
      expect(requireCombatant(resolved.state, spellCasterId).tempHp).toBe(
        expected,
      );
      expect(
        snapshotBattle(resolved.state).combatants.find(
          (combatant) => combatant.combatantId === spellCasterId,
        )?.origin,
      ).toMatchObject({
        spellcasting: {
          spellSlots: [{ spellLevel: level, count: 1, expended: 1 }],
        },
      });
    },
  );

  test("longstrider is admitted as timed Speed increase with slot-scaled targets", () => {
    const spell = spellRecord(longstriderUnitId);
    const secondTargetId = combatantId("unit-profile-longstrider-target-2");
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      extraTargetIds: [secondTargetId],
    });
    const state = session.state;
    const act = spellAct({
      session,
      spellId: longstriderUnitId,
      slotLevel: 2,
    });
    const targetListHole = requireHole(act.initialHoles, "spellTargetList");

    expect(targetListHole).toEqual(
      expect.objectContaining({
        minTargets: 1,
        maxTargets: 2,
      }),
    );

    const resolved = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        spellTargetListFill(targetListHole, spellCasterId, longstriderUnitId, [
          spellTargetId,
          secondTargetId,
        ]),
      ],
    });

    expect(resolved).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          expect.anything(),
          expect.objectContaining({
            combatantId: spellTargetId,
            movement: expect.objectContaining({ speedFeet: 40 }),
          }),
          expect.objectContaining({
            combatantId: secondTargetId,
            movement: expect.objectContaining({ speedFeet: 40 }),
          }),
        ],
      },
    });

    if (resolved.tag !== "resolved") {
      throw new Error("Expected Longstrider to resolve.");
    }
    const target = resolved.state.combatants.get(spellTargetId);
    if (target === undefined) {
      throw new Error("Expected Longstrider target.");
    }
    const expiringTarget = {
      ...target,
      activeEffects: target.activeEffects.map((effect) =>
        isSpellSpeedDeltaFrom(effect, spellCasterId)
          ? {
              ...effect,
              expiresAt: {
                kind: "duration" as const,
                durationTicks: elapsedTimeTicks(1),
              },
            }
          : effect,
      ),
    };
    const oneRoundRemaining = {
      ...resolved.state,
      combatants: new Map(resolved.state.combatants).set(
        spellTargetId,
        expiringTarget,
      ),
    };
    const targetTurn = resolveBattleSubject({
      state: oneRoundRemaining,
      subject: {
        tag: "runtimeCommand",
        actorId: spellCasterId,
        command: "endTurn",
      },
      fills: [],
    });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected Longstrider caster end turn to resolve.");
    }
    const secondTargetTurn = resolveBattleSubject({
      state: targetTurn.state,
      subject: {
        tag: "runtimeCommand",
        actorId: spellTargetId,
        command: "endTurn",
      },
      fills: [],
    });
    if (secondTargetTurn.tag !== "resolved") {
      throw new Error("Expected Longstrider target end turn to resolve.");
    }
    const nextRound = resolveBattleSubject({
      state: secondTargetTurn.state,
      subject: {
        tag: "runtimeCommand",
        actorId: secondTargetId,
        command: "endTurn",
      },
      fills: [],
    });

    expect(nextRound).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          expect.anything(),
          expect.objectContaining({
            combatantId: spellTargetId,
            movement: expect.objectContaining({ speedFeet: 30 }),
          }),
          expect.anything(),
        ],
      },
    });
  });

  test("longstrider rejects unrelated attack-roll fills", () => {
    const spell = spellRecord(longstriderUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const state = session.state;
    const act = spellAct({
      session,
      spellId: longstriderUnitId,
      slotLevel: 2,
    });
    const targetListHole = requireHole(act.initialHoles, "spellTargetList");

    const resolved = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        spellTargetListFill(targetListHole, spellCasterId, longstriderUnitId, [
          spellTargetId,
        ]),
        {
          kind: "attackRoll",
          holeId: holeId("battle:attack:roll"),
          value: {
            total: 20,
            d20TestRoll: { tag: "single", naturalD20: DieRollResult(15) },
          },
        },
      ],
    });

    expect(resolved).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Scalar buff spells use target fills and optional scalar dice roll.",
    });
  });

  test("longstrider does not stack with an overlapping casting of the same spell", () => {
    const spell = spellRecord(longstriderUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
    });
    const state = session.state;
    const target = state.combatants.get(spellTargetId);
    if (target === undefined) {
      throw new Error("Expected Longstrider target.");
    }
    const act = spellAct({
      session,
      spellId: longstriderUnitId,
      slotLevel: 1,
    });
    const stateWithPriorCasting = battleStateWithAllocatedEffectForTest({
      state,
      ownerId: spellTargetId,
      effect: {
        kind: "speedModifier",
        change: { kind: "delta", deltaFeet: movementDeltaFeet(10) },
        overlap: {
          kind: "sameSpell",
          spellCombiningKey: SpellCombiningKeySchema.make("longstrider"),
        },
        sourceProcedureRef: act.subject.procedureRef,
        sourceCombatantId: spellCasterId,
        expiresAt: {
          kind: "duration",
          durationTicks: elapsedTimeTicks(600),
        },
      },
    });
    const targetHole = requireHole(act.initialHoles, "targetChoice");

    const resolved = resolveBattleSubject({
      state: stateWithPriorCasting,
      subject: act.subject,
      fills: [
        spellTargetFill(
          targetHole,
          longstriderUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ],
    });

    expect(resolved).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          expect.anything(),
          expect.objectContaining({
            combatantId: spellTargetId,
            movement: expect.objectContaining({ speedFeet: 40 }),
          }),
        ],
      },
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Longstrider to resolve.");
    }
    const speedEffects =
      resolved.state.combatants
        .get(spellTargetId)
        ?.activeEffects.filter(
          (effect) =>
            effect.kind === "speedModifier" &&
            effect.sourceCombatantId === spellCasterId,
        ) ?? [];
    expect(speedEffects).toEqual([
      expect.objectContaining({ sourceCombatantId: spellCasterId }),
    ]);
  });

  test("shield_of_faith is admitted as a Bonus Action concentration AC bonus", () => {
    const spell = spellRecord(shieldOfFaithUnitId);
    const session = spellBattle({ preparedSpells: [spell] });
    const state = session.state;
    const act = bonusSpellAct({ session, spellId: shieldOfFaithUnitId });
    const targetHole = requireHole(act.initialHoles, "targetChoice");

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "bonusActionSpell",
      actorId: spellCasterId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        spellCasterId,
        spellSlotInvocationRef(shieldOfFaithUnitId, 1, "scalarBuff"),
      ),
      mode: { tag: "cast" },
    });

    const resolved = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        spellTargetFill(
          targetHole,
          shieldOfFaithUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ],
    });

    expect(resolved).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          expect.objectContaining({
            combatantId: spellCasterId,
            concentrating: true,
          }),
          expect.objectContaining({
            combatantId: spellTargetId,
            armorClass: 12,
          }),
        ],
      },
    });
  });

  test("scalar buff admission rejects explicit non-creature target selections", () => {
    const spell = shieldOfFaithWithObjectTarget();
    expect(inspectRegisteredSpellMechanicsForTest(spell).tag).toBe("rejected");
  });

  test("barkskin is admitted as a Bonus Action timed willing-target Armor Class floor", () => {
    const spell = spellRecord(barkskinUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const state = session.state;
    const act = bonusSpellAct({ session, spellId: barkskinUnitId });
    const targetHole = requireHole(act.initialHoles, "targetChoice");

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "bonusActionSpell",
      actorId: spellCasterId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        spellCasterId,
        spellSlotInvocationRef(barkskinUnitId, 2, "scalarBuff"),
      ),
      mode: { tag: "cast" },
    });
    expect(targetHole.choices).toEqual([spellCasterId, spellTargetId]);

    const unwillingTarget = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        withoutKnownWillingFacts(
          spellTargetFill(
            targetHole,
            barkskinUnitId,
            spellCasterId,
            spellTargetId,
          ),
        ),
      ],
    });
    expect(unwillingTarget).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });

    const resolved = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        knownWillingSpellTargetFill(
          targetHole,
          barkskinUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ],
    });
    expect(resolved).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          expect.objectContaining({
            combatantId: spellCasterId,
            concentrating: false,
          }),
          expect.objectContaining({
            combatantId: spellTargetId,
            armorClass: 17,
          }),
        ],
      },
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Barkskin to resolve.");
    }

    const target = resolved.state.combatants.get(spellTargetId);
    if (target === undefined) {
      throw new Error("Expected Barkskin target.");
    }
    expect(
      target.activeEffects.filter(
        (effect) =>
          effect.kind === "spellArmorClassFloor" &&
          effect.sourceProcedureRef === act.subject.procedureRef,
      ),
    ).toEqual([
      expect.objectContaining({
        sourceCombatantId: spellCasterId,
        floor: 17,
        expiresAt: expect.objectContaining({ kind: "duration" }),
      }),
    ]);
    const nearlyExpiredTarget = {
      ...target,
      activeEffects: target.activeEffects.map((effect) =>
        effect.kind === "spellArmorClassFloor" &&
        effect.sourceProcedureRef === act.subject.procedureRef
          ? {
              ...effect,
              expiresAt: {
                kind: "duration" as const,
                durationTicks: elapsedTimeTicks(1),
              },
            }
          : effect,
      ),
    };
    const oneRoundRemaining: BattleState = {
      ...resolved.state,
      combatants: new Map(resolved.state.combatants).set(
        spellTargetId,
        nearlyExpiredTarget,
      ),
    };
    const targetTurn = endTurn({
      state: oneRoundRemaining,
      actorId: spellCasterId,
    });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected Barkskin caster end turn to resolve.");
    }
    const nextRound = endTurn({
      state: targetTurn.state,
      actorId: spellTargetId,
    });

    expect(nextRound).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          expect.anything(),
          expect.objectContaining({
            combatantId: spellTargetId,
            armorClass: 10,
          }),
        ],
      },
    });
  });

  test("barkskin does not lower a target whose Armor Class is already 17 or higher", () => {
    const spell = spellRecord(barkskinUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      targetArmorClass: {
        ...defaultArmorClassState(),
        base: {
          kind: "armor",
          category: "heavy",
          formula: { kind: "heavy_fixed", ac: 18 },
        },
        armorTraining: new Set(["heavy" as const]),
      },
    });
    const state = session.state;
    const act = bonusSpellAct({ session, spellId: barkskinUnitId });
    const targetHole = requireHole(act.initialHoles, "targetChoice");

    const resolved = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        knownWillingSpellTargetFill(
          targetHole,
          barkskinUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ],
    });

    expect(resolved).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          expect.anything(),
          expect.objectContaining({
            combatantId: spellTargetId,
            armorClass: 18,
          }),
        ],
      },
    });
  });

  test("spider_climb is admitted as a concentration Climb Speed grant with slot-scaled willing targets", () => {
    const spell = spellRecord(spiderClimbUnitId);
    const secondTargetId = combatantId("unit-profile-spider-climb-target-2");
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [
        { spellLevel: 2, count: 1 },
        { spellLevel: 3, count: 1 },
      ],
      extraTargetIds: [secondTargetId],
    });
    const state = session.state;
    const levelTwoAct = spellAct({
      session,
      spellId: spiderClimbUnitId,
      slotLevel: 2,
    });
    const levelTwoTargetHole = requireHole(
      levelTwoAct.initialHoles,
      "targetChoice",
    );
    const levelThreeAct = spellAct({
      session,
      spellId: spiderClimbUnitId,
      slotLevel: 3,
    });
    const targetListHole = requireHole(
      levelThreeAct.initialHoles,
      "spellTargetList",
    );

    expect({
      ...levelTwoAct.subject,
      invocation: battleActSpellPresentation(levelTwoAct)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        spellCasterId,
        spellSlotInvocationRef(spiderClimbUnitId, 2, "scalarBuff"),
      ),
      mode: { tag: "cast" },
    });
    expect(levelTwoTargetHole.choices).toEqual([
      spellCasterId,
      spellTargetId,
      secondTargetId,
    ]);
    expect(targetListHole).toEqual(
      expect.objectContaining({
        minTargets: 1,
        maxTargets: 2,
        choices: [spellCasterId, spellTargetId, secondTargetId],
      }),
    );

    const unwillingTarget = resolveBattleSubject({
      state,
      subject: levelThreeAct.subject,
      fills: [
        withoutKnownWillingFacts(
          spellTargetListFill(
            targetListHole,
            spellCasterId,
            spiderClimbUnitId,
            [secondTargetId],
          ),
        ),
      ],
    });
    expect(unwillingTarget).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });

    const resolved = resolveBattleSubject({
      state,
      subject: levelThreeAct.subject,
      fills: [
        knownWillingSpellTargetListFill(
          targetListHole,
          spellCasterId,
          spiderClimbUnitId,
          [spellCasterId, secondTargetId],
        ),
      ],
    });

    expect(resolved).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          expect.objectContaining({
            combatantId: spellCasterId,
            concentrating: true,
            movement: expect.objectContaining({
              speedKinds: expect.arrayContaining([
                expect.objectContaining({
                  kind: "climb",
                  speedFeet: 30,
                  remainingFeet: 30,
                }),
              ]),
            }),
          }),
          expect.anything(),
          expect.objectContaining({
            combatantId: secondTargetId,
            movement: expect.objectContaining({
              speedKinds: expect.arrayContaining([
                expect.objectContaining({
                  kind: "climb",
                  speedFeet: 30,
                  remainingFeet: 30,
                }),
              ]),
            }),
          }),
        ],
      },
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Spider Climb to resolve.");
    }
    const expectedEffect = expect.objectContaining({
      kind: "specialSpeedGrant",
      sourceProcedureRef: levelThreeAct.subject.procedureRef,
      sourceCombatantId: spellCasterId,
      speedKind: "climb",
      expiresAt: {
        kind: "concentration",
        combatantId: spellCasterId,
        durationTicks: elapsedTimeTicks(600),
      },
    });
    expect(
      resolved.state.combatants.get(spellCasterId)?.activeEffects,
    ).toContainEqual(expectedEffect);
    expect(
      resolved.state.combatants.get(secondTargetId)?.activeEffects,
    ).toContainEqual(expectedEffect);
  });

  test("spider_climb concentration cleanup removes the granted Climb Speed", () => {
    const spell = spellRecord(spiderClimbUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const state = session.state;
    const act = spellAct({
      session,
      spellId: spiderClimbUnitId,
      slotLevel: 2,
    });
    const targetHole = requireHole(act.initialHoles, "targetChoice");
    const resolved = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        knownWillingSpellTargetFill(
          targetHole,
          spiderClimbUnitId,
          spellCasterId,
          spellCasterId,
        ),
      ],
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Spider Climb to resolve.");
    }
    const broken = breakBattleConcentration(resolved.state, spellCasterId);

    expect(broken.combatants.get(spellCasterId)?.activeEffects).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "specialSpeedGrant",
          sourceProcedureRef: act.subject.procedureRef,
        }),
      ]),
    );
    const brokenCaster = snapshotBattle(broken).combatants.find(
      (combatant) => combatant.combatantId === spellCasterId,
    );
    expect(brokenCaster?.movement.speedKinds).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "climb",
        }),
      ]),
    );
  });

  test("fly is admitted as a fixed Fly Speed and hover grant with slot-scaled willing targets", () => {
    const spell = spellRecord(flyUnitId);
    const secondTargetId = combatantId("unit-profile-fly-target-2");
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [
        { spellLevel: 3, count: 1 },
        { spellLevel: 4, count: 1 },
      ],
      extraTargetIds: [secondTargetId],
    });
    const state = session.state;
    const levelThreeAct = spellAct({
      session,
      spellId: flyUnitId,
      slotLevel: 3,
    });
    const levelThreeTargetHole = requireHole(
      levelThreeAct.initialHoles,
      "targetChoice",
    );
    const levelFourAct = spellAct({
      session,
      spellId: flyUnitId,
      slotLevel: 4,
    });
    const targetListHole = requireHole(
      levelFourAct.initialHoles,
      "spellTargetList",
    );

    expect({
      ...levelThreeAct.subject,
      invocation: battleActSpellPresentation(levelThreeAct)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        spellCasterId,
        spellSlotInvocationRef(flyUnitId, 3, "scalarBuff"),
      ),
      mode: { tag: "cast" },
    });
    expect(levelThreeTargetHole.choices).toEqual([
      spellCasterId,
      spellTargetId,
      secondTargetId,
    ]);
    expect(targetListHole).toEqual(
      expect.objectContaining({
        minTargets: 1,
        maxTargets: 2,
        choices: [spellCasterId, spellTargetId, secondTargetId],
      }),
    );

    const unwillingTarget = resolveBattleSubject({
      state,
      subject: levelFourAct.subject,
      fills: [
        withoutKnownWillingFacts(
          spellTargetListFill(targetListHole, spellCasterId, flyUnitId, [
            secondTargetId,
          ]),
        ),
      ],
    });
    expect(unwillingTarget).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });

    const resolved = resolveBattleSubject({
      state,
      subject: levelFourAct.subject,
      fills: [
        knownWillingSpellTargetListFill(
          targetListHole,
          spellCasterId,
          flyUnitId,
          [spellCasterId, secondTargetId],
        ),
      ],
    });

    expect(resolved).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          expect.objectContaining({
            combatantId: spellCasterId,
            concentrating: true,
            movement: expect.objectContaining({
              speedKinds: expect.arrayContaining([
                expect.objectContaining({
                  kind: "fly",
                  speedFeet: 60,
                  remainingFeet: 60,
                }),
              ]),
            }),
          }),
          expect.anything(),
          expect.objectContaining({
            combatantId: secondTargetId,
            movement: expect.objectContaining({
              speedKinds: expect.arrayContaining([
                expect.objectContaining({
                  kind: "fly",
                  speedFeet: 60,
                  remainingFeet: 60,
                }),
              ]),
            }),
          }),
        ],
      },
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Fly to resolve.");
    }
    const expectedEffect = expect.objectContaining({
      kind: "specialSpeedGrant",
      sourceProcedureRef: levelFourAct.subject.procedureRef,
      sourceCombatantId: spellCasterId,
      speedKind: "fly",
      speed: { kind: "fixed", speedFeet: movementFeet(60) },
      hover: true,
      expiresAt: {
        kind: "concentration",
        combatantId: spellCasterId,
        durationTicks: elapsedTimeTicks(100),
      },
    });
    expect(
      resolved.state.combatants.get(spellCasterId)?.activeEffects,
    ).toContainEqual(expectedEffect);
    expect(
      resolved.state.combatants.get(secondTargetId)?.activeEffects,
    ).toContainEqual(expectedEffect);
  });

  test("fly concentration, duration, and Dash projections use the fixed Fly Speed grant", () => {
    const spell = spellRecord(flyUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 3, count: 1 }],
    });
    const state = session.state;
    const act = spellAct({ session, spellId: flyUnitId, slotLevel: 3 });
    const targetHole = requireHole(act.initialHoles, "targetChoice");
    const resolved = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        knownWillingSpellTargetFill(
          targetHole,
          flyUnitId,
          spellCasterId,
          spellCasterId,
        ),
      ],
    });

    if (resolved.tag !== "resolved") {
      throw new Error("Expected Fly to resolve.");
    }
    const targetTurn = endTurn({
      state: resolved.state,
      actorId: spellCasterId,
    });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected Fly caster end turn.");
    }
    const nextCasterTurn = endTurn({
      state: targetTurn.state,
      actorId: spellTargetId,
    });
    if (nextCasterTurn.tag !== "resolved") {
      throw new Error("Expected Fly target end turn.");
    }
    const flyDashAct = resolveBattleSubject({
      state: nextCasterTurn.state,
      subject: {
        tag: "action",
        actorId: spellCasterId,
        action: "dash",
        speedKind: "fly",
      },
      fills: [],
    });
    expect(flyDashAct).toMatchObject({
      tag: "resolved",
      snapshot: {
        turn: {
          dashMovementBonusFeet: 60,
        },
        combatants: [
          expect.objectContaining({
            combatantId: spellCasterId,
            movement: expect.objectContaining({
              speedKinds: expect.arrayContaining([
                expect.objectContaining({
                  kind: "fly",
                  speedFeet: 60,
                  remainingFeet: 120,
                }),
              ]),
            }),
          }),
          expect.anything(),
        ],
      },
    });

    const broken = breakBattleConcentration(resolved.state, spellCasterId);
    expect(broken.combatants.get(spellCasterId)?.activeEffects).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "specialSpeedGrant",
          sourceCombatantId: spellCasterId,
        }),
      ]),
    );
    const brokenCaster = snapshotBattle(broken).combatants.find(
      (combatant) => combatant.combatantId === spellCasterId,
    );
    expect(brokenCaster?.movement.speedKinds).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ kind: "fly" })]),
    );

    const caster = resolved.state.combatants.get(spellCasterId);
    if (caster === undefined) {
      throw new Error("Expected Fly caster.");
    }
    const nearlyExpiredState: BattleState = {
      ...resolved.state,
      combatants: new Map(resolved.state.combatants).set(spellCasterId, {
        ...caster,
        activeEffects: caster.activeEffects.map((effect) =>
          effect.kind === "specialSpeedGrant" &&
          effect.sourceCombatantId === spellCasterId
            ? {
                ...effect,
                expiresAt: {
                  kind: "concentration" as const,
                  combatantId: spellCasterId,
                  durationTicks: elapsedTimeTicks(1),
                },
              }
            : effect,
        ),
      }),
    };
    const expiredTargetTurn = endTurn({
      state: nearlyExpiredState,
      actorId: spellCasterId,
    });
    if (expiredTargetTurn.tag !== "resolved") {
      throw new Error("Expected nearly expired Fly caster end turn.");
    }
    const expired = endTurn({
      state: expiredTargetTurn.state,
      actorId: spellTargetId,
    });
    expect(expired).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          expect.objectContaining({
            combatantId: spellCasterId,
            movement: expect.objectContaining({
              speedKinds: expect.not.arrayContaining([
                expect.objectContaining({ kind: "fly" }),
              ]),
            }),
          }),
          expect.anything(),
        ],
      },
    });
  });

  test("fly Concentration cleanup opens the existing falling Reaction and landing pipeline when the target cannot stop the fall", () => {
    const session = spellBattle({
      preparedSpells: [spellRecord(flyUnitId), spellRecord(featherFallUnitId)],
      spellSlots: [
        { spellLevel: 1, count: 1 },
        { spellLevel: 3, count: 1 },
      ],
    });
    const cast = castFlyFromSession(session, 3);
    const laterCasterTurn = advanceToNextCasterTurn(cast.state);
    const broken = breakBattleConcentration(
      laterCasterTurn.state,
      spellCasterId,
    );
    const endedEffect = requirePendingFlySpeedGrantCleanup(
      broken,
      spellCasterId,
    );
    const featherFallProcedureRef = requireCharacterSpellProcedureRefForTest(
      battleRuntimeSessionForTest({ ...session, state: broken }),
      spellCasterId,
      spellSlotInvocationRef(
        featherFallUnitId,
        1,
        "fallingCreatureMitigationReaction",
      ),
    );
    const fallWitness = resolveFlySpeedGrantEndFallCleanup({
      state: broken,
      targetId: spellCasterId,
      witness: {
        kind: "cannotStopFall",
        reactionSpellTargetFacts: featherFallTriggerFacts(
          spellCasterId,
          featherFallProcedureRef,
        ),
      },
    });

    expect(fallWitness).toMatchObject({
      tag: "falls",
      endedGrant: { kind: "activeEffect", effect: endedEffect },
      reaction: {
        tag: "needsHoles",
      },
    });
    if (fallWitness.tag !== "falls") {
      throw new Error("Expected Fly cleanup to hand off to Falling.");
    }
    expect(
      fallWitness.state.combatants.get(spellCasterId)?.activeEffects,
    ).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "specialSpeedGrant",
          sourceCombatantId: spellCasterId,
        }),
      ]),
    );
    if (fallWitness.reaction.tag !== "needsHoles") {
      throw new Error("Expected Feather Fall Reaction window.");
    }
    expect(
      battleFrontierInterruptDecisionForState(fallWitness.reaction.state),
    ).toMatchObject({ trigger: "creatureFalls" });
    const reactionState = fallWitness.reaction.state;

    const featherFallChoice = battleFrontierInterruptDecisionForState(
      reactionState,
    )?.choices.find((candidate) => {
      if (
        candidate.kind !== "nestedProcedure" ||
        candidate.subject.command !== "castTriggeredReactionSpell"
      ) {
        return false;
      }
      const invocation = characterSpellInvocationRefForProcedureRefForTest(
        battleRuntimeSessionForTest({ ...session, state: reactionState }),
        candidate.subject.reactorId,
        candidate.subject.procedureRef,
      );
      return (
        invocation.tag === "spellSlot" &&
        invocation.spellId === featherFallUnitId &&
        invocation.procedure === "fallingCreatureMitigationReaction"
      );
    });
    if (
      featherFallChoice === undefined ||
      featherFallChoice.kind !== "nestedProcedure" ||
      featherFallChoice.subject.command !== "castTriggeredReactionSpell"
    ) {
      throw new Error("Expected Feather Fall Reaction choice.");
    }
    const targetList = requireHole(
      featherFallChoice.initialHoles,
      "spellTargetList",
    );
    const mitigated = resolveBattleInterrupt({
      state: fallWitness.reaction.state,
      fill: interruptDecisionFill(
        requireHole(
          battleResolutionHolesForTest(fallWitness.reaction),
          "interruptDecision",
        ),
        {
          kind: "resolve",
          responderId: spellCasterId,
          choice: {
            kind: "castTriggeredReactionSpell",
            procedureRef: featherFallChoice.subject.procedureRef,
            fills: [
              featherFallTargetListFill(
                targetList,
                featherFallChoice.subject.procedureRef,
                spellCasterId,
                [spellCasterId],
              ),
            ],
          },
        },
      ),
    });
    expect(mitigated).toMatchObject({ tag: "resolved" });
    if (mitigated.tag !== "resolved") {
      throw new Error("Expected Feather Fall to resolve.");
    }
    const landing = resolveFallingCreatureMitigationLanding({
      state: mitigated.state,
      targetId: spellCasterId,
    });
    expect(landing).toMatchObject({
      tag: "mitigated",
      targetId: spellCasterId,
      fallDamagePrevented: true,
      fallingPronePrevented: true,
    });
  });

  test("fly duration expiration uses the same caller-supplied fall witness boundary", () => {
    const cast = castFlyOnCaster({
      preparedSpells: [spellRecord(flyUnitId)],
      spellSlots: [{ spellLevel: 3, count: 1 }],
    });
    const caster = cast.state.combatants.get(spellCasterId);
    if (caster === undefined) {
      throw new Error("Expected Fly caster.");
    }
    const endedEffect = {
      ...requireFlySpeedGrant(cast.state, spellCasterId),
      expiresAt: {
        kind: "concentration" as const,
        combatantId: spellCasterId,
        durationTicks: elapsedTimeTicks(1),
      },
    };
    const nearlyExpiredState: BattleState = {
      ...cast.state,
      combatants: new Map(cast.state.combatants).set(spellCasterId, {
        ...caster,
        activeEffects: caster.activeEffects.map((effect) =>
          effect.kind === "specialSpeedGrant" &&
          effect.sourceCombatantId === spellCasterId
            ? endedEffect
            : effect,
        ),
      }),
    };
    const expired = advanceToNextCasterTurn(nearlyExpiredState);
    const pendingEndedEffect = requirePendingFlySpeedGrantCleanup(
      expired.state,
      spellCasterId,
    );
    const fallWitness = resolveFlySpeedGrantEndFallCleanup({
      state: expired.state,
      targetId: spellCasterId,
      witness: {
        kind: "cannotStopFall",
        reactionSpellTargetFacts: [],
      },
    });

    expect(fallWitness).toMatchObject({
      tag: "falls",
      endedGrant: { kind: "activeEffect", effect: pendingEndedEffect },
      reaction: { tag: "resolved" },
    });
    expect(
      battleFrontierInterruptDecisionForState(fallWitness.state),
    ).toBeNull();
  });

  test("fly recast replacement can record a hover-relevant reason instead of opening a fall", () => {
    const spell = spellRecord(flyUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [
        { spellLevel: 3, count: 1 },
        { spellLevel: 4, count: 1 },
      ],
    });
    const firstCast = castFlyFromSession(session, 3);
    const laterCasterTurn = advanceToNextCasterTurn(firstCast.state);
    const secondCast = castFlyFromSession(
      battleRuntimeSessionForTest({
        state: laterCasterTurn.state,
        context: session.context,
      }),
      4,
    );
    const endedEffect = requirePendingFlySpeedGrantCleanup(
      secondCast.state,
      spellCasterId,
    );
    const witness = resolveFlySpeedGrantEndFallCleanup({
      state: secondCast.state,
      targetId: spellCasterId,
      witness: { kind: "canStopFall", reason: "hovering" },
    });

    expect(witness).toMatchObject({
      tag: "canStopFall",
      targetId: spellCasterId,
      endedGrant: { kind: "activeEffect", effect: endedEffect },
      reason: "hovering",
    });
    expect(battleFrontierInterruptDecisionForState(witness.state)).toBeNull();
    expect(
      witness.state.combatants.get(spellCasterId)?.activeEffects,
    ).toContainEqual(
      expect.objectContaining({
        kind: "specialSpeedGrant",
        sourceCombatantId: spellCasterId,
        speedKind: "fly",
        hover: true,
      }),
    );
  });

  test("fly cleanup records a grounded witness without treating hover as generic fall immunity", () => {
    const cast = castFlyOnCaster({
      preparedSpells: [spellRecord(flyUnitId)],
      spellSlots: [{ spellLevel: 3, count: 1 }],
    });
    const endedEffect = requireFlySpeedGrant(cast.state, spellCasterId);
    const absentTargetId = combatantId("combatant:synthetic-absent-fly-target");

    expect(
      resolveFlySpeedGrantEndFallCleanup({
        state: cast.state,
        targetId: spellCasterId,
        witness: { kind: "notAloft" },
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "cleanupFrameMissing",
    });
    expect(
      resolveFlySpeedGrantEndFallCleanup({
        state: cast.state,
        targetId: absentTargetId,
        witness: { kind: "notAloft" },
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "missingCombatant",
      message: "Granted-flight end-fall witness target is not in this battle.",
    });
    const groundedState = breakBattleConcentration(cast.state, spellCasterId);
    expect(
      requirePendingFlySpeedGrantCleanup(groundedState, spellCasterId),
    ).toBe(endedEffect);
    const grounded = resolveFlySpeedGrantEndFallCleanup({
      state: groundedState,
      targetId: spellCasterId,
      witness: { kind: "notAloft" },
    });
    const fallingState = breakBattleConcentration(cast.state, spellCasterId);
    const cannotStop = resolveFlySpeedGrantEndFallCleanup({
      state: fallingState,
      targetId: spellCasterId,
      witness: {
        kind: "cannotStopFall",
        reactionSpellTargetFacts: [],
      },
    });

    expect(grounded).toMatchObject({
      tag: "notAloft",
    });
    expect(battleFrontierInterruptDecisionForState(grounded.state)).toBeNull();
    expect(cannotStop).toMatchObject({
      tag: "falls",
      reaction: { tag: "resolved" },
    });
  });

  test.each([false, true])(
    "granted-flight cleanup remains available when its caster dies (all dead: %s)",
    (allDead) => {
      const cast = castFlyOnCaster({
        preparedSpells: [spellRecord(flyUnitId)],
        spellSlots: [{ spellLevel: 3, count: 1 }],
      });
      const dyingIds = allDead
        ? [spellCasterId, spellTargetId]
        : [spellCasterId];
      const deadCaster = dyingIds.reduce((state, actorId) => {
        const target = requireCombatant(state, actorId);
        return applyBattleHitPointDamage({
          state,
          target,
          damageAmount: Number(target.hp) + Number(target.maxHp),
          damageTypes: ["slashing"],
          deathFailuresAtZeroHp: 1,
          saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
        });
      }, cast.state);

      expect(
        requirePendingFlySpeedGrantCleanup(deadCaster, spellCasterId),
      ).toMatchObject({ kind: "specialSpeedGrant" });
      expect(discoverBattleActCandidates(deadCaster)).toMatchObject([
        {
          subject: {
            tag: "runtimeCommand",
            command: "resolveGrantedFlightEnd",
            actorId: spellCasterId,
            targetId: spellCasterId,
          },
          initialHoles: [
            { kind: "grantedFlightEndDisposition", targetId: spellCasterId },
          ],
        },
      ]);
      const cleaned = resolveFlySpeedGrantEndFallCleanup({
        state: deadCaster,
        targetId: spellCasterId,
        witness: { kind: "notAloft" },
      });
      expect(cleaned.tag).toBe("notAloft");
      expect(cleaned.state.interruptStack).toEqual([]);
      expect(cleaned.snapshot.currentActorId).toBe(
        allDead ? spellCasterId : spellTargetId,
      );
      expect(
        discoverBattleActCandidates(cleaned.state).map(
          ({ subject }) => subject,
        ),
      ).toEqual(
        allDead
          ? []
          : [
              {
                tag: "runtimeCommand",
                actorId: spellTargetId,
                command: "startTurn",
              },
            ],
      );
    },
  );

  test("aid is admitted as timed maximum and current Hit Point increases for up to three targets", () => {
    const spell = spellRecord(aidUnitId);
    const secondTargetId = combatantId("unit-profile-aid-target-2");
    const thirdTargetId = combatantId("unit-profile-aid-target-3");
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 3, count: 1 }],
      targetHp: 7,
      targetMaxHp: 12,
      extraTargetIds: [secondTargetId, thirdTargetId],
    });
    const state = session.state;
    const act = spellAct({ session, spellId: aidUnitId, slotLevel: 3 });
    const targetListHole = requireHole(act.initialHoles, "spellTargetList");

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        spellCasterId,
        spellSlotInvocationRef(aidUnitId, 3, "scalarBuff"),
      ),
      mode: { tag: "cast" },
    });
    expect(targetListHole).toEqual(
      expect.objectContaining({ minTargets: 1, maxTargets: 3 }),
    );
    expect(spellHoleInvocation(session, [targetListHole])).toEqual(
      expect.objectContaining({
        procedure: "scalarBuff",
        effect: {
          kind: "hitPointMaximumIncrease",
          activeEffect: expect.objectContaining({
            kind: "hitPointMaximumIncrease",
            amount: 10,
            expiresAt: expect.objectContaining({ kind: "duration" }),
          }),
        },
      }),
    );

    const resolved = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        spellTargetListFill(targetListHole, spellCasterId, aidUnitId, [
          spellTargetId,
          secondTargetId,
          thirdTargetId,
        ]),
      ],
    });

    expect(resolved).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          expect.anything(),
          expect.objectContaining({
            combatantId: spellTargetId,
            hp: 17,
            maxHp: 22,
            tempHp: 0,
          }),
          expect.objectContaining({
            combatantId: secondTargetId,
            hp: 22,
            maxHp: 22,
            tempHp: 0,
          }),
          expect.objectContaining({
            combatantId: thirdTargetId,
            hp: 22,
            maxHp: 22,
            tempHp: 0,
          }),
        ],
      },
    });
  });

  test("aid admission rejects unsupported synthetic maximum Hit Point amounts", () => {
    type AidDeltaInput =
      (typeof aidInput.mechanics.phases)[number]["effects"][number]["delta"];
    const unsupportedDeltaMutations = {
      synthetic_max_hp_resource_spent: () => ({
        kind: "resource_spent" as const,
      }),
      synthetic_max_hp_random_base: (delta: AidDeltaInput) => ({
        ...delta,
        base: { ...delta.base, dice: 1, dieSize: 4 },
      }),
      synthetic_max_hp_random_per_level_dice: (delta: AidDeltaInput) => ({
        ...delta,
        perLevel: { ...delta.perLevel, dice: 1 },
      }),
      synthetic_max_hp_random_per_level_die_size: (delta: AidDeltaInput) => ({
        ...delta,
        perLevel: { ...delta.perLevel, dieSize: 4 },
      }),
    } as const;

    for (const [id, mutateDelta] of Object.entries(unsupportedDeltaMutations)) {
      const spell = decodeSpellRecordForTest({
        ...aidInput,
        id,
        name: id,
        provenance: { kind: "synthetic-test", section: id },
        mechanics: {
          ...aidInput.mechanics,
          phases: aidInput.mechanics.phases.map((phase) => ({
            ...phase,
            effects: phase.effects.map((effect) => ({
              ...effect,
              delta: mutateDelta(effect.delta),
            })),
          })),
        },
      });

      expect(inspectRegisteredSpellMechanicsForTest(spell).tag).toBe(
        "rejected",
      );
    }
  });

  test("scalar-buff admission rejects synthetic target selections without a supported count", () => {
    const [phase] = aidInput.mechanics.phases;
    const selection = phase.attachment.value.selection;
    const spell = decodeSpellRecordForTest({
      ...aidInput,
      id: "synthetic_scalar_buff_missing_target_count",
      name: "synthetic_scalar_buff_missing_target_count",
      provenance: {
        kind: "synthetic-test",
        section: "synthetic_scalar_buff_missing_target_count",
      },
      mechanics: {
        ...aidInput.mechanics,
        phases: [
          {
            ...phase,
            attachment: {
              ...phase.attachment,
              value: {
                ...phase.attachment.value,
                selection: {
                  ...selection,
                  count: {
                    kind: "threshold_tiers",
                    axis: "slot",
                    base: 3,
                    tiers: [{ atLevel: 3, value: 4 }],
                  },
                },
              },
            },
          },
        ],
      },
    });

    expect(inspectRegisteredSpellMechanicsForTest(spell).tag).toBe("rejected");
  });

  test("temporary Hit Point admission rejects unsupported synthetic scaling axes and starts", () => {
    type FalseLifeAmountInput =
      (typeof falseLifeInput.mechanics.phases)[number]["effects"][number]["amount"];
    const unsupportedAmountMutations = {
      synthetic_temp_hp_character_axis: (amount: FalseLifeAmountInput) => ({
        ...amount,
        axis: "character" as const,
      }),
      synthetic_temp_hp_wrong_starting_level: (
        amount: FalseLifeAmountInput,
      ) => ({
        ...amount,
        startingAtLevel: 1,
      }),
      synthetic_temp_hp_resource_spent: () => ({
        kind: "resource_spent" as const,
      }),
    } as const;

    for (const [id, mutateAmount] of Object.entries(
      unsupportedAmountMutations,
    )) {
      const spell = decodeSpellRecordForTest({
        ...falseLifeInput,
        id,
        name: id,
        provenance: { kind: "synthetic-test", section: id },
        mechanics: {
          ...falseLifeInput.mechanics,
          phases: falseLifeInput.mechanics.phases.map((phase) => ({
            ...phase,
            effects: phase.effects.map((effect) => ({
              ...effect,
              amount: mutateAmount(effect.amount),
            })),
          })),
        },
      });

      expect(inspectRegisteredSpellMechanicsForTest(spell).tag).toBe(
        "rejected",
      );
    }
  });

  test("aid restores a zero-HP target to consciousness and resets death saves", () => {
    const spell = spellRecord(aidUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      targetHp: 0,
      targetMaxHp: 12,
    });
    const act = spellAct({ session, spellId: aidUnitId, slotLevel: 2 });
    const targetListHole = requireHole(act.initialHoles, "spellTargetList");

    const resolved = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        spellTargetListFill(targetListHole, spellCasterId, aidUnitId, [
          spellTargetId,
        ]),
      ],
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Aid to restore the zero-HP target.");
    }
    const target = resolved.state.combatants.get(spellTargetId);
    if (target === undefined) {
      throw new Error("Expected restored Aid target.");
    }

    expect(Number(target.hp)).toBe(5);
    expect(Number(target.maxHp)).toBe(12);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, target),
        "unconscious",
      ),
    ).toBe(false);
    expect(target.positiveHpUnconscious).toBeNull();
    expect(target.zeroHpLifecycle).toMatchObject({
      policy: "usesDeathSavingThrows",
      deathSaves: { tag: "dying", deathSaves: { successes: 0, failures: 0 } },
    });
    expect(resolved.snapshot.combatants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          combatantId: spellTargetId,
          hp: 5,
          maxHp: 17,
        }),
      ]),
    );
  });

  test("aid restores a positive-HP Unconscious target and retains its maximum-HP effect", () => {
    const spell = spellRecord(aidUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      targetHp: 5,
      targetMaxHp: 12,
    });
    const target = session.state.combatants.get(spellTargetId);
    if (target === undefined) {
      throw new Error("Expected Aid target.");
    }
    const knockedOutState: BattleState = applyBattleHitPointDamage({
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
    const act = spellAct({
      session: knockedOutSession,
      spellId: aidUnitId,
      slotLevel: 2,
    });
    const targetListHole = requireHole(act.initialHoles, "spellTargetList");

    const resolved = resolveBattleSubject({
      state: knockedOutSession.state,
      subject: act.subject,
      fills: [
        spellTargetListFill(targetListHole, spellCasterId, aidUnitId, [
          spellTargetId,
        ]),
      ],
    });
    if (resolved.tag !== "resolved") {
      throw new Error(
        "Expected Aid to restore a positive-HP Unconscious target.",
      );
    }
    const restored = resolved.state.combatants.get(spellTargetId);
    if (restored === undefined) {
      throw new Error("Expected restored Aid target.");
    }

    expect(Number(restored.hp)).toBe(6);
    expect(Number(restored.maxHp)).toBe(12);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, restored),
        "unconscious",
      ),
    ).toBe(false);
    expect(restored.positiveHpUnconscious).toBeNull();
    expect(restored.zeroHpLifecycle).toEqual(target.zeroHpLifecycle);
    expect(restored.activeEffects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "hitPointMaximumIncrease",
          spellCombiningKey: SpellCombiningKeySchema.make("aid"),
          sourceCombatantId: spellCasterId,
          amount: 5,
        }),
      ]),
    );
    expect(resolved.snapshot.combatants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          combatantId: spellTargetId,
          hp: 6,
          maxHp: 17,
        }),
      ]),
    );
  });

  test("aid expiration removes the maximum Hit Point bonus and subtracts the current Hit Point increase", () => {
    const spell = spellRecord(aidUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      targetHp: 7,
      targetMaxHp: 12,
    });
    const state = session.state;
    const act = spellAct({ session, spellId: aidUnitId, slotLevel: 2 });
    const targetListHole = requireHole(act.initialHoles, "spellTargetList");
    const resolved = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        spellTargetListFill(targetListHole, spellCasterId, aidUnitId, [
          spellTargetId,
        ]),
      ],
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Aid to resolve.");
    }
    const target = resolved.state.combatants.get(spellTargetId);
    if (target === undefined) {
      throw new Error("Expected Aid target.");
    }
    const nearlyExpiredTarget = {
      ...target,
      activeEffects: target.activeEffects.map((effect) =>
        effect.kind === "hitPointMaximumIncrease" &&
        effect.sourceCombatantId === spellCasterId
          ? {
              ...effect,
              expiresAt: {
                kind: "duration" as const,
                durationTicks: elapsedTimeTicks(1),
              },
            }
          : effect,
      ),
    };
    const oneRoundRemaining = {
      ...resolved.state,
      combatants: new Map(resolved.state.combatants).set(
        spellTargetId,
        nearlyExpiredTarget,
      ),
    };
    const targetTurn = endTurn({
      state: oneRoundRemaining,
      actorId: spellCasterId,
    });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected Aid caster end turn to resolve.");
    }
    const nextRound = endTurn({
      state: targetTurn.state,
      actorId: spellTargetId,
    });

    expect(nextRound).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          expect.anything(),
          expect.objectContaining({
            combatantId: spellTargetId,
            hp: 7,
            maxHp: 12,
            tempHp: 0,
          }),
        ],
      },
    });
    if (nextRound.tag !== "resolved") {
      throw new Error("Expected Aid duration expiration to resolve.");
    }
    const expiredTarget = nextRound.state.combatants.get(spellTargetId);
    expect(
      expiredTarget?.activeEffects.some(
        (effect) =>
          effect.kind === "hitPointMaximumIncrease" &&
          effect.sourceCombatantId === spellCasterId,
      ),
    ).toBe(false);
  });

  test("aid lower-slot recast waits under a stronger overlapping maximum Hit Point increase", () => {
    const spell = spellRecord(aidUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      targetHp: 7,
      targetMaxHp: 12,
    });
    const state = session.state;
    const target = state.combatants.get(spellTargetId);
    if (target === undefined) {
      throw new Error("Expected Aid target.");
    }
    const act = spellAct({
      session,
      spellId: aidUnitId,
      slotLevel: 2,
    });
    const allocatedStrongerAid = battleStateWithAllocatedEffectForTest({
      state,
      ownerId: spellTargetId,
      effect: {
        kind: "hitPointMaximumIncrease",
        spellCombiningKey: SpellCombiningKeySchema.make("aid"),
        sourceProcedureRef: act.subject.procedureRef,
        sourceCombatantId: spellCasterId,
        amount: 10,
        expiresAt: {
          kind: "duration",
          durationTicks: elapsedTimeTicks(1),
        },
      },
    });
    const allocatedTarget = requireCombatant(
      allocatedStrongerAid,
      spellTargetId,
    );
    const stateWithStrongerAid: BattleState = {
      ...allocatedStrongerAid,
      combatants: new Map(allocatedStrongerAid.combatants).set(spellTargetId, {
        ...allocatedTarget,
        hp: Hp(17),
        positiveHpUnconscious: null,
      }),
    };
    const targetListHole = requireHole(act.initialHoles, "spellTargetList");

    const resolved = resolveBattleSubject({
      state: stateWithStrongerAid,
      subject: act.subject,
      fills: [
        spellTargetListFill(targetListHole, spellCasterId, aidUnitId, [
          spellTargetId,
        ]),
      ],
    });

    expect(resolved).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          expect.anything(),
          expect.objectContaining({
            combatantId: spellTargetId,
            hp: 17,
            maxHp: 22,
            tempHp: 0,
          }),
        ],
      },
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Aid lower-slot recast to resolve.");
    }
    const aidEffects =
      resolved.state.combatants
        .get(spellTargetId)
        ?.activeEffects.filter(
          (effect) => effect.kind === "hitPointMaximumIncrease",
        ) ?? [];
    expect(aidEffects).toEqual([
      expect.objectContaining({ amount: 10, sourceCombatantId: spellCasterId }),
      expect.objectContaining({ amount: 5, sourceCombatantId: spellCasterId }),
    ]);

    const targetTurn = endTurn({
      state: resolved.state,
      actorId: spellCasterId,
    });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected Aid caster end turn to resolve.");
    }
    const afterStrongerAidExpires = endTurn({
      state: targetTurn.state,
      actorId: spellTargetId,
    });
    expect(afterStrongerAidExpires).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          expect.anything(),
          expect.objectContaining({
            combatantId: spellTargetId,
            hp: 12,
            maxHp: 17,
            tempHp: 0,
          }),
        ],
      },
    });
    if (afterStrongerAidExpires.tag !== "resolved") {
      throw new Error("Expected stronger Aid duration expiration to resolve.");
    }
    const remainingAidEffects =
      afterStrongerAidExpires.state.combatants
        .get(spellTargetId)
        ?.activeEffects.filter(
          (effect) => effect.kind === "hitPointMaximumIncrease",
        ) ?? [];
    expect(remainingAidEffects).toEqual([
      expect.objectContaining({ amount: 5, sourceCombatantId: spellCasterId }),
    ]);
  });

  test("shield_of_faith recast replaces only the caster-owned AC bonus", () => {
    const spell = spellRecord(shieldOfFaithUnitId);
    const session = spellBattle({ preparedSpells: [spell] });
    const act = bonusSpellAct({ session, spellId: shieldOfFaithUnitId });
    const target = session.state.combatants.get(spellTargetId);
    if (target === undefined) {
      throw new Error("Expected Shield of Faith target.");
    }
    const unrelatedSource = battleProcedureExecutionRefForTest(
      "synthetic-other-ac-bonus",
    );
    const concentratingState: BattleState = {
      ...session.state,
      combatants: new Map(session.state.combatants).set(spellCasterId, {
        ...requireCombatant(session.state, spellCasterId),
        concentration: {
          sourceProcedureRef: act.subject.procedureRef,
          effectKind: "spellEffect",
        },
      }),
    };
    const withReplacedEffect = battleStateWithAllocatedEffectForTest({
      state: concentratingState,
      ownerId: spellTargetId,
      effect: {
        kind: "spellArmorClassBonus",
        spellCombiningKey: SpellCombiningKeySchema.make("shield_of_faith"),
        sourceProcedureRef: act.subject.procedureRef,
        sourceCombatantId: spellCasterId,
        bonus: 2,
        negatesRepeatedDamageAllocation: false,
        expiresAt: finiteConcentrationForTest(spellCasterId, {
          unit: "minute",
          amount: 10,
        }),
      },
    });
    const stateWithPriorEffects = battleStateWithAllocatedEffectForTest({
      state: withReplacedEffect,
      ownerId: spellTargetId,
      effect: {
        kind: "spellArmorClassBonus",
        spellCombiningKey: SpellCombiningKeySchema.make(
          "synthetic-armor-class-bonus",
        ),
        sourceProcedureRef: unrelatedSource,
        sourceCombatantId: spellCasterId,
        bonus: 1,
        negatesRepeatedDamageAllocation: false,
        expiresAt: {
          kind: "duration",
          durationTicks: elapsedTimeTicks(10),
        },
      },
    });
    const resolved = resolveBattleSubject({
      state: stateWithPriorEffects,
      subject: act.subject,
      fills: [
        spellTargetFill(
          requireHole(act.initialHoles, "targetChoice"),
          shieldOfFaithUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ],
    });
    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Shield of Faith recast to resolve.");
    }
    const bonuses = resolved.state.combatants
      .get(spellTargetId)
      ?.activeEffects.filter(
        (effect) => effect.kind === "spellArmorClassBonus",
      );
    expect(bonuses).toHaveLength(2);
    expect(bonuses).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          sourceProcedureRef: unrelatedSource,
          bonus: 1,
        }),
        expect.objectContaining({
          sourceProcedureRef: act.subject.procedureRef,
          bonus: 2,
        }),
      ]),
    );
  });

  test("spider_climb recast replaces its own climb grant without dropping another source", () => {
    const spell = spellRecord(spiderClimbUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const act = spellAct({
      session,
      spellId: spiderClimbUnitId,
      slotLevel: 2,
    });
    const target = session.state.combatants.get(spellTargetId);
    if (target === undefined) {
      throw new Error("Expected Spider Climb target.");
    }
    const unrelatedSource = battleProcedureExecutionRefForTest(
      "synthetic-other-climb-grant",
    );
    const stateWithConcentration: BattleState = {
      ...session.state,
      combatants: new Map(session.state.combatants).set(spellCasterId, {
        ...requireCombatant(session.state, spellCasterId),
        concentration: {
          sourceProcedureRef: act.subject.procedureRef,
          effectKind: "spellEffect",
        },
      }),
    };
    const stateWithPriorEffects =
      battleStateWithAllocatedEffectOccurrencesForTest({
        state: stateWithConcentration,
        occurrences: [
          {
            kind: "activeEffect",
            ownerId: spellTargetId,
            effect: {
              kind: "specialSpeedGrant" as const,
              sourceProcedureRef: act.subject.procedureRef,
              sourceCombatantId: spellCasterId,
              speedKind: "climb" as const,
              speed: { kind: "equalToSpeed" as const },
              hover: false,
              expiresAt: finiteConcentrationForTest(spellCasterId, {
                unit: "hour",
                amount: 1,
              }),
            },
          },
          {
            kind: "activeEffect",
            ownerId: spellTargetId,
            effect: {
              kind: "specialSpeedGrant" as const,
              sourceProcedureRef: unrelatedSource,
              sourceCombatantId: spellCasterId,
              speedKind: "climb" as const,
              speed: { kind: "equalToSpeed" as const },
              hover: false,
              expiresAt: {
                kind: "duration" as const,
                durationTicks: elapsedTimeTicks(10),
              },
            },
          },
        ],
      }).state;
    const resolved = resolveBattleSubject({
      state: stateWithPriorEffects,
      subject: act.subject,
      fills: [
        knownWillingSpellTargetFill(
          requireHole(act.initialHoles, "targetChoice"),
          spiderClimbUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ],
    });
    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Spider Climb recast to resolve.");
    }
    const grants = requireCombatant(
      resolved.state,
      spellTargetId,
    ).activeEffects.filter((effect) => effect.kind === "specialSpeedGrant");
    expect(grants).toHaveLength(2);
    expect(grants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          sourceProcedureRef: unrelatedSource,
        }),
        expect.objectContaining({
          sourceProcedureRef: act.subject.procedureRef,
        }),
      ]),
    );
  });
});

function castFlyOnCaster(
  input: Parameters<typeof spellBattle>[0],
): Extract<
  ReturnType<typeof resolveBattleSubject>,
  { readonly tag: "resolved" }
> {
  return castFlyFromSession(spellBattle(input), 3);
}

function castFlyFromSession(
  session: ReturnType<typeof spellBattle>,
  slotLevel: 3 | 4,
): Extract<
  ReturnType<typeof resolveBattleSubject>,
  { readonly tag: "resolved" }
> {
  const state = session.state;
  const act = spellAct({ session, spellId: flyUnitId, slotLevel });
  const targetChoice = act.initialHoles.find(
    (hole): hole is Extract<BattleHole, { readonly kind: "targetChoice" }> =>
      hole.kind === "targetChoice",
  );
  const targetList = act.initialHoles.find(
    (hole): hole is Extract<BattleHole, { readonly kind: "spellTargetList" }> =>
      hole.kind === "spellTargetList",
  );
  const resolved = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [
      targetChoice !== undefined
        ? knownWillingSpellTargetFill(
            targetChoice,
            flyUnitId,
            spellCasterId,
            spellCasterId,
          )
        : knownWillingSpellTargetListFill(
            targetList ?? requireHole(act.initialHoles, "spellTargetList"),
            spellCasterId,
            flyUnitId,
            [spellCasterId],
          ),
    ],
  });
  if (resolved.tag !== "resolved") {
    throw new Error("Expected Fly to resolve.");
  }
  return resolved;
}

function advanceToNextCasterTurn(
  state: BattleState,
): Extract<ReturnType<typeof endTurn>, { readonly tag: "resolved" }> {
  const targetTurn = endTurn({ state, actorId: spellCasterId });
  if (targetTurn.tag !== "resolved") {
    throw new Error("Expected target turn.");
  }
  const casterTurn = endTurn({
    state: targetTurn.state,
    actorId: spellTargetId,
  });
  if (casterTurn.tag !== "resolved") {
    throw new Error("Expected next caster turn.");
  }
  return casterTurn;
}

function requireFlySpeedGrant(
  state: BattleState,
  targetId: CombatantId,
): EndedFlySpeedGrant {
  const effect = state.combatants
    .get(targetId)
    ?.activeEffects.find(
      (candidate): candidate is EndedFlySpeedGrant =>
        candidate.kind === "specialSpeedGrant" &&
        candidate.speedKind === "fly" &&
        candidate.sourceCombatantId === spellCasterId,
    );
  if (effect === undefined) {
    throw new Error("Expected active Fly Speed grant.");
  }
  return effect;
}

function requirePendingFlySpeedGrantCleanup(
  state: BattleState,
  targetId: CombatantId,
): EndedFlySpeedGrant {
  const frame = state.interruptStack.find(
    (candidate): candidate is BattleFlySpeedGrantEndFallCleanupFrame =>
      candidate.kind === "grantedFlightEndFallCleanup" &&
      candidate.targetId === targetId,
  );
  if (frame === undefined) {
    throw new Error("Expected pending Fly Speed grant cleanup.");
  }
  if (frame.endedGrant.kind !== "activeEffect") {
    throw new Error("Expected a pending Fly spell cleanup.");
  }
  return frame.endedGrant.effect;
}

function featherFallTriggerFacts(
  fallingCreatureId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
): readonly BattleFallingCreatureMitigationTriggerFact[] {
  return [
    {
      kind: "fallingCreatureMitigationTrigger",
      reactorId: spellCasterId,
      sourceProcedureRef,
      witness: {
        kind: "visibleCreatureFalls",
        fallingCreatureId,
        distanceFeet: movementFeet(60),
      },
    },
  ];
}

function featherFallTargetListFill(
  hole: Extract<BattleHole, { readonly kind: "spellTargetList" }>,
  sourceProcedureRef: BattleProcedureExecutionRef,
  casterIdValue: CombatantId,
  targetIds: readonly CombatantId[],
): Extract<BattleFill, { readonly kind: "spellTargetList" }> {
  return {
    kind: "spellTargetList",
    holeId: hole.holeId,
    value: { targetIds },
    spatialFacts: targetIds.map((targetId) => ({
      kind: "fallingCreatureTargetWithinRange",
      casterId: casterIdValue,
      targetId,
      sourceProcedureRef,
      rangeFeet: movementFeet(60),
    })),
  };
}

function interruptDecisionFill(
  hole: Extract<BattleHole, { readonly kind: "interruptDecision" }>,
  value: Extract<BattleFill, { readonly kind: "interruptDecision" }>["value"],
): Extract<BattleFill, { readonly kind: "interruptDecision" }> {
  return { kind: "interruptDecision", holeId: hole.holeId, value };
}

type HeroismOngoingMechanics = Extract<
  SpellMechanics,
  { readonly family: "ongoing_effect" }
>;

function heroismMechanicsSource(
  source: BattleSpellAdmissionSource,
): SpellMechanicsAdmissionSource {
  return {
    mechanics: source.mechanics,
    spellDefinitionRuleFacts: source.spellDefinitionRuleFacts,
  };
}

function mutatedHeroismSource(
  mutate: (mechanics: HeroismOngoingMechanics) => void,
): SpellMechanicsAdmissionSource {
  const source = spellAdmissionSource(spellRecord(heroismUnitId));
  const mechanics = structuredClone(source.mechanics);
  if (mechanics.family !== "ongoing_effect")
    throw new Error("Expected Heroism ongoing mechanics.");
  mutate(mechanics);
  return { ...heroismMechanicsSource(source), mechanics };
}

function syntheticHeroismRecord(
  mutate: (mechanics: HeroismOngoingMechanics) => HeroismOngoingMechanics,
): SpellRecord {
  const mechanics = structuredClone(spellRecord(heroismUnitId).mechanics);
  if (mechanics.family !== "ongoing_effect")
    throw new Error("Expected Heroism ongoing mechanics.");
  return decodeSpellRecordForTest({
    ...heroismInput,
    id: "synthetic_courage_aura",
    name: "Synthetic Courage Aura",
    provenance: {
      kind: "synthetic-test",
      section: "synthetic_courage_aura",
    },
    mechanics: mutate(mechanics),
  });
}

function heroismStaticActor(): CharacterSpellAdmissionActor {
  const actor = spellBattle({ preparedSpells: [] }).state.combatants.get(
    spellCasterId,
  );
  if (!isHeroismStaticActor(actor))
    throw new Error("Expected a spellcasting character fixture.");
  return actor;
}

function isHeroismStaticActor(
  actor: BattleCreatureState | undefined,
): actor is CharacterSpellAdmissionActor {
  return (
    actor?.origin.kind === "character" &&
    actor.origin.spellcasting?.canCastSpells === true
  );
}

function heroismIssueFacts(result: {
  readonly tag: string;
  readonly issues?: readonly {
    readonly failedFact: string;
    readonly mechanicsPath: unknown;
  }[];
}): readonly {
  readonly failedFact: string;
  readonly mechanicsPath: unknown;
}[] {
  return result.tag === "unsupported"
    ? (result.issues ?? []).map(({ failedFact, mechanicsPath }) => ({
        failedFact,
        mechanicsPath,
      }))
    : [];
}

describe("conditionImmunityAndTurnStartTemporaryHitPoints static admission", () => {
  test("projects exact Heroism facts, scaling, evidence, and mechanics-free execution", () => {
    const source = spellAdmissionSource(spellRecord(heroismUnitId));
    const result =
      conditionImmunityAndTurnStartTemporaryHitPointsProfile.admitMechanics(
        heroismMechanicsSource(source),
      );
    expect(result.tag).toBe("supported");
    if (result.tag !== "supported") return;
    expect(result.admitted.facts).toMatchObject({
      level: 1,
      rangeFeet: 5,
      targetCount: { base: 1, baseLevel: 1, perSlotAboveBase: 1 },
      requiredTargetDisposition: "willing",
      condition: "frightened",
      temporaryHitPointsAmount: "spellcastingAbilityModifier",
    });
    expect(result.admitted.evidence).toEqual({
      consumed: [
        spellMechanicsHeaderPath("level"),
        spellMechanicsHeaderPath("school"),
        spellMechanicsHeaderPath("range"),
        spellMechanicsHeaderPath("components"),
        spellMechanicsHeaderPath("duration"),
        spellMechanicsHeaderPath("castingTime"),
        spellMechanicsHeaderPath("family"),
        spellDurationValuePath(),
        spellOngoingAttachmentPath(),
        spellOngoingOperationPath(PositiveInteger(1)),
        spellOngoingOperationPath(PositiveInteger(2)),
        spellOngoingOperationEffectPath(PositiveInteger(1)),
        spellOngoingOperationEffectPath(PositiveInteger(2)),
      ],
      unowned: [],
    });
    const invocations = result.admitted.admit(
      battleSpellExecutionSourceFromAdmission(source),
      {
        actor: heroismStaticActor(),
        castingSource: source.castingSource,
        kind: "character",
        battle: undefined,
        spellCastOptions: [
          {
            spellLevel: spellSlotLevel(3),
            payment: { tag: "slot", slotPool: "spellcasting" },
          },
        ],
      },
    );
    expect(invocations).toHaveLength(1);
    const invocation = invocations[0];
    if (invocation === undefined)
      throw new Error("Expected a Heroism invocation.");
    expect(invocation.targeting.maxTargets).toBe(3);
    expect(invocation.targeting.requiredTargetDisposition).toBe("willing");
    expect(invocation.spell).not.toHaveProperty("mechanics");
    const [conditionImmunity] = invocation.activeEffects;
    if (conditionImmunity.condition !== "frightened")
      throw new Error("Expected admitted Frightened immunity.");
    const execution = {
      ...spellProcedureExecution(invocation),
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        "synthetic-heroism-static",
      ),
    };
    expect(spellInvocationRequiresKnownWillingTarget(execution)).toBe(true);
    expect(
      spellTargetIsKnownWilling(spellCasterId, spellTargetId, execution),
    ).toBe(false);
    const encoded = Schema.encodeSync(
      conditionImmunityAndTurnStartTemporaryHitPointsProfile.executionSchema,
    )(execution);
    expect(encoded).not.toHaveProperty("mechanics");
    expect(encoded).toHaveProperty(
      "targeting.requiredTargetDisposition",
      "willing",
    );
    expect(
      Result.isSuccess(
        Schema.decodeUnknownResult(
          conditionImmunityAndTurnStartTemporaryHitPointsProfile.executionSchema,
        )(encoded),
      ),
    ).toBe(true);
  });

  test("preserves renamed spell and target-hole parity", () => {
    const canonical = spellAdmissionSource(spellRecord(heroismUnitId));
    const renamed = spellAdmissionSource(
      syntheticHeroismRecord((mechanics) => {
        if (mechanics.attachment.kind !== "hole")
          throw new Error("Expected Heroism target hole.");
        return {
          ...mechanics,
          attachment: {
            ...mechanics.attachment,
            holeId: "synthetic_courage_target",
            label: "synthetic courage recipient",
          },
        };
      }),
    );
    const canonicalResult =
      conditionImmunityAndTurnStartTemporaryHitPointsProfile.admitMechanics(
        heroismMechanicsSource(canonical),
      );
    const renamedResult =
      conditionImmunityAndTurnStartTemporaryHitPointsProfile.admitMechanics(
        heroismMechanicsSource(renamed),
      );
    expect(canonicalResult.tag).toBe("supported");
    expect(renamedResult.tag).toBe("supported");
    if (
      canonicalResult.tag !== "supported" ||
      renamedResult.tag !== "supported"
    )
      return;
    expect(renamedResult.admitted.facts).toEqual(
      canonicalResult.admitted.facts,
    );
    expect(renamedResult.admitted.evidence).toEqual(
      canonicalResult.admitted.evidence,
    );
  });

  test("accepts reordered operations and retains actual effect ordinals", () => {
    const result =
      conditionImmunityAndTurnStartTemporaryHitPointsProfile.admitMechanics(
        mutatedHeroismSource((mechanics) => {
          Reflect.set(
            mechanics,
            "operations",
            [...mechanics.operations].reverse(),
          );
        }),
      );
    expect(result.tag).toBe("supported");
    if (result.tag !== "supported") return;
    expect(result.admitted.evidence.consumed).toEqual(
      expect.arrayContaining([
        spellOngoingOperationEffectPath(PositiveInteger(1)),
        spellOngoingOperationEffectPath(PositiveInteger(2)),
      ]),
    );
  });

  test("keeps malformed effect discriminants at their actual authored ordinals", () => {
    const result =
      conditionImmunityAndTurnStartTemporaryHitPointsProfile.admitMechanics(
        mutatedHeroismSource((mechanics) => {
          const immunity = mechanics.operations[0];
          const temporaryHitPoints = mechanics.operations[1];
          if (immunity === undefined || temporaryHitPoints === undefined)
            throw new Error("Expected Heroism operations.");
          Reflect.set(immunity.effect, "kind", "none");
          Reflect.set(temporaryHitPoints.effect, "kind", "none");
        }),
      );
    expect(heroismIssueFacts(result)).toEqual(
      expect.arrayContaining([
        {
          failedFact: "immunityEffect",
          mechanicsPath: spellOngoingOperationEffectPath(PositiveInteger(1)),
        },
        {
          failedFact: "temporaryHitPointsEffect",
          mechanicsPath: spellOngoingOperationEffectPath(PositiveInteger(2)),
        },
      ]),
    );
  });

  test("accumulates nested failures for every duplicate role occurrence", () => {
    const result =
      conditionImmunityAndTurnStartTemporaryHitPointsProfile.admitMechanics(
        mutatedHeroismSource((mechanics) => {
          const immunity = mechanics.operations[0];
          const temporaryHitPoints = mechanics.operations[1];
          if (
            immunity?.effect.kind !== "grant_condition_immunity" ||
            temporaryHitPoints?.effect.kind !== "grant_temp_hp"
          )
            throw new Error("Expected canonical Heroism operations.");
          const duplicateImmunity = structuredClone(immunity);
          const duplicateTemporaryHitPoints =
            structuredClone(temporaryHitPoints);
          if (duplicateTemporaryHitPoints.effect.kind !== "grant_temp_hp")
            throw new Error("Expected duplicated Temporary Hit Points effect.");
          Reflect.set(immunity.effect, "condition", "charmed");
          Reflect.set(immunity.effect, "syntheticExtra", true);
          Reflect.set(duplicateImmunity.effect, "condition", "poisoned");
          Reflect.set(duplicateImmunity.effect, "syntheticExtra", true);
          Reflect.set(temporaryHitPoints.effect.amount, "kind", "per_level");
          Reflect.set(temporaryHitPoints.effect, "syntheticExtra", true);
          Reflect.set(
            duplicateTemporaryHitPoints.effect.amount,
            "kind",
            "per_level",
          );
          Reflect.set(
            duplicateTemporaryHitPoints.effect,
            "syntheticExtra",
            true,
          );
          Reflect.set(mechanics, "operations", [
            immunity,
            temporaryHitPoints,
            duplicateImmunity,
            duplicateTemporaryHitPoints,
          ]);
        }),
      );
    const issues = heroismIssueFacts(result);
    for (const ordinal of [1, 3]) {
      expect(issues).toEqual(
        expect.arrayContaining([
          {
            failedFact: "immunityEffect",
            mechanicsPath: spellOngoingOperationEffectPath(
              PositiveInteger(ordinal),
            ),
          },
          {
            failedFact: "immunityCondition",
            mechanicsPath: spellOngoingOperationEffectPath(
              PositiveInteger(ordinal),
            ),
          },
        ]),
      );
    }
    for (const ordinal of [2, 4]) {
      expect(issues).toEqual(
        expect.arrayContaining([
          {
            failedFact: "temporaryHitPointsEffect",
            mechanicsPath: spellOngoingOperationEffectPath(
              PositiveInteger(ordinal),
            ),
          },
          {
            failedFact: "temporaryHitPointsAmount",
            mechanicsPath: spellOngoingOperationEffectPath(
              PositiveInteger(ordinal),
            ),
          },
        ]),
      );
    }
    expect(issues).toEqual(
      expect.arrayContaining([
        {
          failedFact: "immunityOperation",
          mechanicsPath: spellMechanicsRootPath(),
        },
        {
          failedFact: "temporaryHitPointsOperation",
          mechanicsPath: spellMechanicsRootPath(),
        },
        ...[1, 2, 3, 4].map((ordinal) => ({
          failedFact: "operationCount",
          mechanicsPath: spellOngoingOperationPath(PositiveInteger(ordinal)),
        })),
      ]),
    );
  });

  test.each([false, true])(
    "inspects every fully malformed passive immunity candidate when reordered=$0",
    (reordered) => {
      const result =
        conditionImmunityAndTurnStartTemporaryHitPointsProfile.admitMechanics(
          mutatedHeroismSource((mechanics) => {
            const immunity = mechanics.operations[0];
            const temporaryHitPoints = mechanics.operations[1];
            if (immunity === undefined || temporaryHitPoints === undefined)
              throw new Error("Expected canonical Heroism operations.");
            const firstMalformed = structuredClone(immunity);
            const secondMalformed = structuredClone(immunity);
            Reflect.set(firstMalformed, "effect", { kind: "none" });
            Reflect.set(secondMalformed, "effect", { kind: "none" });
            const operations = [
              firstMalformed,
              secondMalformed,
              temporaryHitPoints,
            ];
            Reflect.set(
              mechanics,
              "operations",
              reordered ? [...operations].reverse() : operations,
            );
          }),
        );
      const issues = heroismIssueFacts(result);
      const malformedOrdinals = reordered ? [2, 3] : [1, 2];
      for (const ordinal of malformedOrdinals) {
        expect(issues).toEqual(
          expect.arrayContaining([
            {
              failedFact: "immunityEffect",
              mechanicsPath: spellOngoingOperationEffectPath(
                PositiveInteger(ordinal),
              ),
            },
            {
              failedFact: "operationCount",
              mechanicsPath: spellOngoingOperationPath(
                PositiveInteger(ordinal),
              ),
            },
          ]),
        );
      }
      expect(issues).toContainEqual({
        failedFact: "immunityOperation",
        mechanicsPath: spellMechanicsRootPath(),
      });
    },
  );

  test.each([false, true])(
    "inspects every fully malformed turn-start Temporary Hit Points candidate when reordered=$0",
    (reordered) => {
      const result =
        conditionImmunityAndTurnStartTemporaryHitPointsProfile.admitMechanics(
          mutatedHeroismSource((mechanics) => {
            const immunity = mechanics.operations[0];
            const temporaryHitPoints = mechanics.operations[1];
            if (immunity === undefined || temporaryHitPoints === undefined)
              throw new Error("Expected canonical Heroism operations.");
            const firstMalformed = structuredClone(temporaryHitPoints);
            const secondMalformed = structuredClone(temporaryHitPoints);
            Reflect.set(firstMalformed, "effect", { kind: "none" });
            Reflect.set(secondMalformed, "effect", { kind: "none" });
            const operations = [immunity, firstMalformed, secondMalformed];
            Reflect.set(
              mechanics,
              "operations",
              reordered ? [...operations].reverse() : operations,
            );
          }),
        );
      const issues = heroismIssueFacts(result);
      const malformedOrdinals = reordered ? [1, 2] : [2, 3];
      for (const ordinal of malformedOrdinals) {
        expect(issues).toEqual(
          expect.arrayContaining([
            {
              failedFact: "temporaryHitPointsEffect",
              mechanicsPath: spellOngoingOperationEffectPath(
                PositiveInteger(ordinal),
              ),
            },
            {
              failedFact: "operationCount",
              mechanicsPath: spellOngoingOperationPath(
                PositiveInteger(ordinal),
              ),
            },
          ]),
        );
      }
      expect(issues).toContainEqual({
        failedFact: "temporaryHitPointsOperation",
        mechanicsPath: spellMechanicsRootPath(),
      });
    },
  );

  test.each([
    {
      label: "before canonical roles",
      arrange: (
        conflict: HeroismOngoingMechanics["operations"][number],
        canonical: HeroismOngoingMechanics["operations"],
      ) => [conflict, ...canonical],
      conflictOrdinal: 1,
      canonicalTemporaryHitPointsOrdinal: 3,
    },
    {
      label: "after reversed canonical roles",
      arrange: (
        conflict: HeroismOngoingMechanics["operations"][number],
        canonical: HeroismOngoingMechanics["operations"],
      ) => [...canonical].reverse().concat(conflict),
      conflictOrdinal: 3,
      canonicalTemporaryHitPointsOrdinal: 1,
    },
  ])(
    "assigns conflicting passive Temporary Hit Points structurally $label",
    ({ arrange, conflictOrdinal, canonicalTemporaryHitPointsOrdinal }) => {
      const result =
        conditionImmunityAndTurnStartTemporaryHitPointsProfile.admitMechanics(
          mutatedHeroismSource((mechanics) => {
            const temporaryHitPoints = mechanics.operations[1];
            if (temporaryHitPoints?.effect.kind !== "grant_temp_hp")
              throw new Error("Expected Heroism Temporary Hit Points.");
            const conflict = structuredClone(temporaryHitPoints);
            Reflect.set(conflict, "trigger", { kind: "passive" });
            Reflect.set(
              mechanics,
              "operations",
              arrange(conflict, mechanics.operations),
            );
          }),
        );
      const issues = heroismIssueFacts(result);
      expect(issues).toEqual(
        expect.arrayContaining([
          {
            failedFact: "operationTrigger",
            mechanicsPath: spellOngoingOperationPath(
              PositiveInteger(conflictOrdinal),
            ),
          },
          {
            failedFact: "operationCount",
            mechanicsPath: spellOngoingOperationPath(
              PositiveInteger(conflictOrdinal),
            ),
          },
        ]),
      );
      expect(issues).not.toContainEqual({
        failedFact: "operationCount",
        mechanicsPath: spellOngoingOperationPath(
          PositiveInteger(canonicalTemporaryHitPointsOrdinal),
        ),
      });
    },
  );

  test("rejects a direct target and malformed linear scaling structurally", () => {
    const directTarget =
      conditionImmunityAndTurnStartTemporaryHitPointsProfile.admitMechanics(
        mutatedHeroismSource((mechanics) => {
          if (mechanics.attachment.kind !== "hole")
            throw new Error("Expected Heroism target hole.");
          Reflect.set(mechanics, "attachment", mechanics.attachment.value);
        }),
      );
    expect(heroismIssueFacts(directTarget)).toContainEqual({
      failedFact: "attachmentKind",
      mechanicsPath: spellOngoingAttachmentPath(),
    });

    const malformedScaling =
      conditionImmunityAndTurnStartTemporaryHitPointsProfile.admitMechanics(
        mutatedHeroismSource((mechanics) => {
          if (
            mechanics.attachment.kind !== "hole" ||
            mechanics.attachment.value.kind !== "target"
          )
            throw new Error("Expected Heroism target hole.");
          const selection = mechanics.attachment.value.selection;
          if (!("count" in selection))
            throw new Error("Expected Heroism target count.");
          const count = selection.count;
          if (typeof count !== "object")
            throw new Error("Expected Heroism linear target count.");
          Reflect.set(count, "perSlotAboveBase", 2);
        }),
      );
    expect(heroismIssueFacts(malformedScaling)).toContainEqual({
      failedFact: "targetCount",
      mechanicsPath: spellOngoingAttachmentPath(),
    });

    const malformedLevel =
      conditionImmunityAndTurnStartTemporaryHitPointsProfile.admitMechanics(
        mutatedHeroismSource((mechanics) => {
          Reflect.set(mechanics, "level", 2);
        }),
      );
    expect(heroismIssueFacts(malformedLevel)).toContainEqual({
      failedFact: "level",
      mechanicsPath: spellMechanicsHeaderPath("level"),
    });
  });

  test("accumulates malformed selection, operations, extras, and conditionals", () => {
    const result =
      conditionImmunityAndTurnStartTemporaryHitPointsProfile.admitMechanics(
        mutatedHeroismSource((mechanics) => {
          Reflect.set(mechanics, "syntheticRootExtra", true);
          if (
            mechanics.attachment.kind !== "hole" ||
            mechanics.attachment.value.kind !== "target"
          )
            throw new Error("Expected Heroism target hole.");
          Reflect.set(
            mechanics.attachment.value.selection,
            "disposition",
            "hostile",
          );
          Reflect.set(
            mechanics.attachment.value.selection,
            "repeatsAllowed",
            true,
          );
          const immunity = mechanics.operations[0];
          const temporaryHitPoints = mechanics.operations[1];
          if (immunity === undefined || temporaryHitPoints === undefined)
            throw new Error("Expected Heroism operations.");
          Reflect.set(immunity, "trigger", { kind: "on_effect_starts" });
          if (temporaryHitPoints.effect.kind !== "grant_temp_hp")
            throw new Error("Expected Heroism Temporary Hit Points effect.");
          Reflect.set(temporaryHitPoints.effect.amount, "syntheticExtra", true);
          Reflect.set(temporaryHitPoints, "usageLimit", { kind: "once" });
          const conditional = spellRecord("phantasmal_force").mechanics;
          if (
            conditional.family !== "ongoing_effect" ||
            conditional.authoredConditionalMechanics?.[0] === undefined
          )
            throw new Error("Expected an authored conditional fixture.");
          Reflect.set(mechanics, "authoredConditionalMechanics", [
            structuredClone(conditional.authoredConditionalMechanics[0]),
          ]);
        }),
      );
    expect(heroismIssueFacts(result)).toEqual(
      expect.arrayContaining([
        {
          failedFact: "mechanics",
          mechanicsPath: spellMechanicsRootPath(),
        },
        {
          failedFact: "selectionDisposition",
          mechanicsPath: spellOngoingAttachmentPath(),
        },
        {
          failedFact: "repeatsAllowed",
          mechanicsPath: spellOngoingAttachmentPath(),
        },
        {
          failedFact: "operationTrigger",
          mechanicsPath: spellOngoingOperationPath(PositiveInteger(1)),
        },
        {
          failedFact: "operationUsageLimit",
          mechanicsPath: spellOngoingOperationPath(PositiveInteger(2)),
        },
        {
          failedFact: "temporaryHitPointsAmount",
          mechanicsPath: spellOngoingOperationEffectPath(PositiveInteger(2)),
        },
        {
          failedFact: "authoredConditionalMechanics",
          mechanicsPath: spellOngoingAuthoredConditionalMechanicPath(
            PositiveInteger(1),
          ),
        },
      ]),
    );
  });
});

describe("SRDINV30D deterministic Heroism Spell Unit admission", () => {
  test("heroism admission rejects a creature target without willing disposition", () => {
    const { mode, count } = heroismInput.mechanics.attachment.value.selection;
    const spell = decodeSpellRecordForTest({
      ...heroismInput,
      id: "synthetic_heroism_missing_willing",
      name: "Synthetic Heroism missing willingness",
      provenance: {
        kind: "synthetic-test",
        section: "synthetic_heroism_missing_willing",
      },
      mechanics: {
        ...heroismInput.mechanics,
        attachment: {
          ...heroismInput.mechanics.attachment,
          value: {
            ...heroismInput.mechanics.attachment.value,
            selection: {
              mode,
              count,
              targetKinds: ["creature"],
            },
          },
        },
      },
    });

    expect(inspectRegisteredSpellMechanicsForTest(spell).tag).toBe("rejected");
  });

  test("heroism stores Frightened immunity separately from turn-start Temporary Hit Points", () => {
    const spell = spellRecord(heroismUnitId);
    const session = spellBattle({ preparedSpells: [spell] });
    const state = session.state;
    const act = spellAct({ session, spellId: heroismUnitId });
    const targetHole = requireHole(act.initialHoles, "targetChoice");

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        spellCasterId,
        spellSlotInvocationRef(
          heroismUnitId,
          1,
          "conditionImmunityAndTurnStartTemporaryHitPoints",
        ),
      ),
      mode: { tag: "cast" },
    });
    expect(targetHole.choices).toEqual([spellCasterId, spellTargetId]);

    const unwillingTarget = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        withoutKnownWillingFacts(
          spellTargetFill(
            targetHole,
            heroismUnitId,
            spellCasterId,
            spellTargetId,
          ),
        ),
      ],
    });
    expect(unwillingTarget).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });

    const resolved = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        spellTargetFill(
          targetHole,
          heroismUnitId,
          spellCasterId,
          spellCasterId,
        ),
      ],
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Heroism to resolve.");
    }
    const casterBefore = state.combatants.get(spellCasterId);
    const casterAfter = resolved.state.combatants.get(spellCasterId);
    expect(casterAfter?.activeEffects).toEqual([
      expect.objectContaining({
        kind: "conditionImmunity",
        sourceProcedureRef: act.subject.procedureRef,
        sourceCombatantId: spellCasterId,
        condition: "frightened",
        expiresAt: finiteConcentrationForTest(spellCasterId, {
          unit: "minute",
          amount: 1,
        }),
      }),
      expect.objectContaining({
        kind: "turnStartTemporaryHitPoints",
        sourceProcedureRef: act.subject.procedureRef,
        sourceCombatantId: spellCasterId,
        amount: 3,
        expiresAt: finiteConcentrationForTest(spellCasterId, {
          unit: "minute",
          amount: 1,
        }),
      }),
    ]);
    const heroismEffectRefs =
      casterAfter?.activeEffects.flatMap((effect) =>
        "effectRef" in effect ? [effect.effectRef] : [],
      ) ?? [];
    expect(new Set(heroismEffectRefs).size).toBe(2);
    expect(Number(casterAfter?.nextEffectOrdinal)).toBe(
      Number(casterBefore?.nextEffectOrdinal) + 2,
    );
    const ended = resolveBattleSubject({
      state: resolved.state,
      subject: {
        tag: "runtimeCommand",
        actorId: spellCasterId,
        command: "endConcentration",
      },
      fills: [],
    });
    expect(ended).toMatchObject({
      tag: "resolved",
      routeEvents: [
        {
          kind: "resolveBattleSubjectWithoutFill",
          subject: "concentrationTeardown",
          holes: [],
          owner: "battleConcentration",
        },
        {
          kind: "resolveBattleSubjectWithoutFill",
          subject: "concentrationTeardown",
          holes: [],
          owner: "battleActiveEffect",
        },
        {
          kind: "resolveBattleSubjectWithoutFill",
          subject: "conditionImmunityTemporaryHitPointEffect",
          holes: [],
          owner: "battleConcentration",
        },
        {
          kind: "resolveBattleSubjectWithoutFill",
          subject: "conditionImmunityTemporaryHitPointEffect",
          holes: [],
          owner: "battleActiveEffect",
        },
      ],
    });
  });

  test("heroism grants spellcasting-modifier Temporary Hit Points when the target starts its turn", () => {
    const spell = spellRecord(heroismUnitId);
    const session = spellBattle({ preparedSpells: [spell] });
    const state = session.state;
    const act = spellAct({ session, spellId: heroismUnitId });
    const targetHole = requireHole(act.initialHoles, "targetChoice");
    const resolved = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        spellTargetFill(
          targetHole,
          heroismUnitId,
          spellCasterId,
          spellCasterId,
        ),
      ],
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Heroism to resolve.");
    }

    const targetTurn = endTurn({
      state: resolved.state,
      actorId: spellCasterId,
    });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected target opponent turn to resolve.");
    }
    const casterTurn = endTurn({
      state: targetTurn.state,
      actorId: spellTargetId,
    });

    expect(casterTurn).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          expect.objectContaining({
            combatantId: spellCasterId,
            tempHp: 3,
          }),
          expect.anything(),
        ],
      },
    });
  });

  test("heroism makes an already Frightened willing target unaffected by Frightened", () => {
    const spell = spellRecord(heroismUnitId);
    const baseSession = spellBattle({ preparedSpells: [spell] });
    const baseState = baseSession.state;
    const target = baseState.combatants.get(spellCasterId);
    expect(target).not.toBeUndefined();
    if (target === undefined) {
      throw new Error("Expected Heroism target to exist.");
    }
    expect(target.positiveHpUnconscious).toBeNull();
    if (target.positiveHpUnconscious !== null) {
      throw new Error("Expected Heroism target to be conscious.");
    }
    const state: BattleState = {
      ...baseState,
      combatants: new Map(baseState.combatants).set(spellCasterId, {
        ...target,
        standaloneConditions: applyCondition(
          target.standaloneConditions,
          "frightened",
        ),
      }),
    };
    const session = battleRuntimeSessionForTest({
      state,
      context: baseSession.context,
    });
    const act = spellAct({ session, spellId: heroismUnitId });
    const targetHole = requireHole(act.initialHoles, "targetChoice");

    const resolved = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        spellTargetFill(
          targetHole,
          heroismUnitId,
          spellCasterId,
          spellCasterId,
        ),
      ],
    });

    expect(resolved).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          expect.objectContaining({
            combatantId: spellCasterId,
            conditions: expect.not.arrayContaining(["frightened"]),
          }),
          expect.anything(),
        ],
      },
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Heroism to resolve.");
    }
    expect(
      optionalCombatantConditions(resolved.state.combatants.get(spellCasterId)),
    ).toEqual(expect.objectContaining({ frightened: false }));
  });

  test("heroism scales target count by slot level while limiting choices to known-willing targets", () => {
    const spell = spellRecord(heroismUnitId);
    const secondTargetId = combatantId("unit-profile-heroism-target-2");
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      extraTargetIds: [secondTargetId],
    });
    const state = session.state;
    const act = spellAct({
      session,
      spellId: heroismUnitId,
      slotLevel: 2,
    });
    const targetHole = requireHole(act.initialHoles, "spellTargetList");

    expect(targetHole).toEqual(
      expect.objectContaining({ minTargets: 1, maxTargets: 2 }),
    );
    expect(targetHole.choices).toEqual([
      spellCasterId,
      spellTargetId,
      secondTargetId,
    ]);
    const unwillingTargets = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        withoutKnownWillingFacts(
          spellTargetListFill(targetHole, spellCasterId, heroismUnitId, [
            spellCasterId,
            secondTargetId,
          ]),
        ),
      ],
    });
    expect(unwillingTargets).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });
    const resolved = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        spellTargetListFill(targetHole, spellCasterId, heroismUnitId, [
          spellCasterId,
        ]),
      ],
    });
    expect(resolved).toMatchObject({ tag: "resolved" });
  });

  test("Heroism concentration cleanup preserves an unrelated condition immunity", () => {
    const spell = spellRecord(heroismUnitId);
    const base = spellBattle({ preparedSpells: [spell] });
    const unrelatedSource = battleProcedureExecutionRefForTest(
      "synthetic-heroism-unrelated-immunity",
    );
    const state = battleStateWithAllocatedEffectForTest({
      state: base.state,
      ownerId: spellCasterId,
      effect: {
        kind: "conditionImmunity" as const,
        sourceProcedureRef: unrelatedSource,
        sourceCombatantId: spellCasterId,
        condition: "frightened" as const,
        expiresAt: {
          kind: "duration" as const,
          durationTicks: elapsedTimeTicks(10),
        },
      },
    });
    const session = battleRuntimeSessionForTest({ ...base, state });
    const act = spellAct({ session, spellId: heroismUnitId });
    const targetHole = requireHole(act.initialHoles, "targetChoice");
    const resolved = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        spellTargetFill(
          targetHole,
          heroismUnitId,
          spellCasterId,
          spellCasterId,
        ),
      ],
    });
    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Heroism to resolve.");
    }
    const broken = breakBattleConcentration(resolved.state, spellCasterId);
    const brokenCaster = requireCombatant(broken, spellCasterId);
    expect(brokenCaster.activeEffects).toContainEqual(
      expect.objectContaining({
        kind: "conditionImmunity",
        sourceProcedureRef: unrelatedSource,
        sourceCombatantId: spellCasterId,
      }),
    );
    expect(brokenCaster.activeEffects).not.toContainEqual(
      expect.objectContaining({ sourceProcedureRef: act.subject.procedureRef }),
    );
  });
});

function shieldOfFaithWithObjectTarget(): ReturnType<typeof spellRecord> {
  const spell = spellRecord(shieldOfFaithUnitId);
  if (spell.mechanics.family !== "activation") {
    throw new Error("Expected Shield of Faith activation mechanics.");
  }
  const phase = spell.mechanics.phases[0];
  if (
    phase?.kind !== "direct" ||
    phase.attachment.kind !== "hole" ||
    phase.attachment.value.kind !== "target"
  ) {
    throw new Error("Expected Shield of Faith direct target phase.");
  }
  return {
    ...spell,
    id: unitId("shield_of_faith_object_target"),
    mechanics: {
      ...spell.mechanics,
      phases: [
        {
          ...phase,
          attachment: {
            ...phase.attachment,
            value: {
              ...phase.attachment.value,
              selection: {
                ...phase.attachment.value.selection,
                targetKinds: ["object"],
              },
            },
          },
        },
      ],
    },
  } as ReturnType<typeof spellRecord>;
}

function isSpellSpeedDeltaFrom(
  effect: BattleActiveEffect,
  casterId: CombatantId,
): effect is BattleSpellSpeedModifierEffect<"delta"> {
  return (
    effect.kind === "speedModifier" &&
    effect.overlap.kind === "sameSpell" &&
    effect.change.kind === "delta" &&
    effect.sourceCombatantId === casterId
  );
}
