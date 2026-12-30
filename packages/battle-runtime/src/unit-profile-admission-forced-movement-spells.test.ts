// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.FORCED_REACTION_MOVEMENT_LIFECYCLE
import { withEffect } from "./conjure-woodland-beings-caster-sight.test-support.ts";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import {
  expectRouteKeepsFromFrightenedSource,
  frightenedState,
} from "./frightened.test-support.ts";
import { expectRouteReadsReactorSenses } from "./opportunity-attack-sight.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SRDINV51 thunderwave
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SRDINV52 dissonant_whispers
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-forced-reaction-movement
import { describe, expect, test } from "vitest";
import {
  requireCharacterSpellProcedureRefForTest,
  attackExecutionSelectionForSubjectForTest,
  characterAttackSubjectForTest,
} from "./battle-runtime.test-support.ts";
import {
  dissonantWhispersUnitId,
  spellCasterId,
  spellTargetId,
  thunderwaveSecondTargetId,
  thunderwaveUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  interruptDecisionFill,
  movementFill,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellHoleInvocation,
  spellTargetFill,
  selfOriginCubePushArea,
  thunderwaveSavingThrowOutcomeFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  spellRecord,
  thunderwaveWithFailedSaveDamage,
  thunderwaveWithFixedSaveDc,
  thunderwaveWithoutDirectPhase,
  thunderwaveWithoutFailedSavePush,
  thunderwaveWithSaveGateCone,
} from "./unit-profile-admission-spell-record.test-support.ts";
import {
  type BattleRuntimeSession,
  difficultyClass,
  inspectRegisteredSpellMechanicsForTest,
  movementFeet,
  resolveBattleInterrupt,
  resolveBattleSubject,
  spellSlotInvocationRef,
} from "./unit-profile-admission.test-support.ts";

describe("SRDINV51 deterministic Thunderwave Spell Unit admission", () => {
  test("thunderwave is admitted as self-origin Cube save damage with push and boom facts", () => {
    const spell = spellRecord(thunderwaveUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const act = spellAct({
      session: state,
      spellId: thunderwaveUnitId,
      slotLevel: 2,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      invocation: spellSlotInvocationRef(
        thunderwaveUnitId,
        2,
        "saveGatedDamage",
      ),
      mode: { tag: "cast" },
    });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");
    expect(savingThrow).toEqual(
      expect.objectContaining({
        label: "Spell self-origin Cube Saving Throw outcomes",
        ability: "con",
        dc: { kind: "fixed", dc: 13 },
      }),
    );
    expect(spellHoleInvocation(state, [savingThrow])).toEqual(
      expect.objectContaining({
        procedure: "saveGatedDamage",
        resource: { tag: "spellSlot", slotPool: "spellcasting", slotLevel: 2 },
        ability: "con",
        targeting: { kind: "selfOriginCube", sideFeet: 15 },
        damage: {
          expr: { dice: 3, dieSize: 8 },
          damageType: "thunder",
        },
        successDamage: "half",
        rangeFeet: 0,
        failedSavePostDamageRiders: [],
        postSaveAreaEffect: {
          kind: "selfOriginCubePush",
          creaturePush: {
            distanceFeet: 10,
            originDirection: "away_from_caster",
          },
          unsecuredObjectPush: {
            distanceFeet: 10,
            originDirection: "away_from_caster",
            objectLocation: "entirely_within_area",
          },
          audibleBoom: {
            sound: "thunderous boom",
            audibleRadiusFeet: 300,
          },
        },
      }),
    );
  });

  test("thunderwave consumes failed-save push, object push, and audible-boom facts while applying save damage", () => {
    const spell = spellRecord(thunderwaveUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      targetHp: 30,
      targetMaxHp: 30,
      extraTargetIds: [thunderwaveSecondTargetId],
    });
    const act = spellAct({ session: state, spellId: thunderwaveUnitId });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");
    expect(savingThrow).toMatchObject({
      outcomeTargeting: "area",
      areaInput: { kind: "selfOriginCubePushArea" },
    });
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [
          thunderwaveSavingThrowOutcomeFill(savingThrow, [
            {
              targetId: spellTargetId,
              succeeded: false,
              withoutRoll: true as const,
            },
            {
              targetId: thunderwaveSecondTargetId,
              succeeded: true,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
      "rolledDice",
    );

    const resolved = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        thunderwaveSavingThrowOutcomeFill(savingThrow, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
          {
            targetId: thunderwaveSecondTargetId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
        damageRollFillWithGroups(damageRoll, [[4, 4]]),
      ],
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Thunderwave to resolve.");
    }
    expect(Number(requireCombatant(resolved.state, spellTargetId).hp)).toBe(22);
    expect(
      Number(requireCombatant(resolved.state, thunderwaveSecondTargetId).hp),
    ).toBe(8);
  });

  test("thunderwave without object-push and audible-boom facts is not admitted", () => {
    const spell = thunderwaveWithoutDirectPhase(
      spellRecord(thunderwaveUnitId),
      "thunderwave_missing_direct_phase",
    );

    expect(inspectRegisteredSpellMechanicsForTest(spell).tag).toBe("rejected");
  });

  test("thunderwave without failed-save creature push is not admitted", () => {
    const spell = thunderwaveWithoutFailedSavePush(
      spellRecord(thunderwaveUnitId),
      "thunderwave_missing_failed_push",
    );

    expect(inspectRegisteredSpellMechanicsForTest(spell).tag).toBe("rejected");
  });

  test("thunderwave with a non-Cube save-gate area is not admitted", () => {
    const spell = thunderwaveWithSaveGateCone(
      spellRecord(thunderwaveUnitId),
      "thunderwave_wrong_save_area",
    );

    expect(inspectRegisteredSpellMechanicsForTest(spell).tag).toBe("rejected");
  });

  test("thunderwave with a non-Thunder failed-save damage type is not admitted", () => {
    const spell = thunderwaveWithFailedSaveDamage(
      spellRecord(thunderwaveUnitId),
      "thunderwave_wrong_damage_type",
      (damage) => ({ ...damage, damageType: "fire" }),
    );

    expect(inspectRegisteredSpellMechanicsForTest(spell).tag).toBe("rejected");
  });

  test("thunderwave with the wrong failed-save base dice is not admitted", () => {
    const spell = thunderwaveWithFailedSaveDamage(
      spellRecord(thunderwaveUnitId),
      "thunderwave_wrong_base_dice",
      (damage) => {
        if (damage.amount.kind !== "linear_per_level") {
          throw new Error("Expected Thunderwave slot-scaled damage.");
        }
        return {
          ...damage,
          amount: {
            ...damage.amount,
            base: { ...damage.amount.base, dice: 3 },
          },
        };
      },
    );

    expect(inspectRegisteredSpellMechanicsForTest(spell).tag).toBe("rejected");
  });

  test("thunderwave without slot-scaled failed-save damage is not admitted", () => {
    const spell = thunderwaveWithFailedSaveDamage(
      spellRecord(thunderwaveUnitId),
      "thunderwave_fixed_damage",
      (damage) => ({
        ...damage,
        amount: { kind: "fixed", expr: { dice: 2, dieSize: 8 } },
      }),
    );

    expect(inspectRegisteredSpellMechanicsForTest(spell).tag).toBe("rejected");
  });

  test("thunderwave with incorrect slot scaling is not admitted", () => {
    const spell = thunderwaveWithFailedSaveDamage(
      spellRecord(thunderwaveUnitId),
      "thunderwave_wrong_slot_scaling",
      (damage) => {
        if (damage.amount.kind !== "linear_per_level") {
          throw new Error("Expected Thunderwave slot-scaled damage.");
        }
        return {
          ...damage,
          amount: {
            ...damage.amount,
            perLevel: { dice: 2 },
          },
        };
      },
    );

    expect(inspectRegisteredSpellMechanicsForTest(spell).tag).toBe("rejected");
  });

  test("thunderwave with a non-caster spell save DC is not admitted", () => {
    const spell = thunderwaveWithFixedSaveDc(
      spellRecord(thunderwaveUnitId),
      "thunderwave_fixed_save_dc",
    );

    expect(inspectRegisteredSpellMechanicsForTest(spell).tag).toBe("rejected");
  });

  test("thunderwave rejects missing failed-save creature push facts", () => {
    const spell = spellRecord(thunderwaveUnitId);
    const state = spellBattle({ preparedSpells: [spell] });
    const act = spellAct({ session: state, spellId: thunderwaveUnitId });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");
    const invalid = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        {
          ...thunderwaveSavingThrowOutcomeFill(savingThrow, [
            {
              targetId: spellTargetId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
          value: {
            ...thunderwaveSavingThrowOutcomeFill(savingThrow, [
              {
                targetId: spellTargetId,
                succeeded: false,
                withoutRoll: true as const,
              },
            ]).value,
            area: {
              ...selfOriginCubePushArea([spellTargetId], [spellTargetId]),
              creaturePushes: [],
            },
          },
        },
      ],
    });

    expect(invalid).toMatchObject({
      tag: "invalid",
      message:
        "forced-movement cube burst creature push facts must cover every failed-save target.",
    });
  });

  test.each(
    (() => {
      const area = selfOriginCubePushArea([spellTargetId], [spellTargetId]);
      return [
        {
          caseName: "a creature push for a target that did not fail",
          area: {
            ...area,
            creaturePushes: area.creaturePushes.map((push) => ({
              ...push,
              targetId: spellCasterId,
            })),
          },
          message:
            "forced-movement cube burst creature push facts must match failed-save targets.",
        },
        {
          caseName: "duplicate creature pushes",
          area: {
            ...area,
            creaturePushes: [...area.creaturePushes, ...area.creaturePushes],
          },
          message:
            "forced-movement cube burst creature push facts must not duplicate targets.",
        },
        {
          caseName: "a creature push with the wrong distance",
          area: {
            ...area,
            creaturePushes: area.creaturePushes.map((push) => ({
              ...push,
              disposition: {
                ...push.disposition,
                distanceFeet: movementFeet(5),
              },
            })),
          },
          message:
            "forced-movement cube burst push disposition must use the spell's 10-foot distance.",
        },
        {
          caseName: "duplicate unsecured-object pushes",
          area: {
            ...area,
            unsecuredObjectPushes: [
              ...area.unsecuredObjectPushes,
              ...area.unsecuredObjectPushes,
            ],
          },
          message:
            "forced-movement cube burst unsecured-object push facts must not duplicate objects.",
        },
        {
          caseName: "an incorrect audible radius",
          area: {
            ...area,
            audibleBoom: {
              ...area.audibleBoom,
              audibleRadiusFeet: movementFeet(5),
            },
          },
          message:
            "forced-movement cube burst audible-boom fact must match the spell's thunderous boom within 300 feet.",
        },
      ] as const;
    })(),
  )("thunderwave rejects $caseName", ({ area, message }) => {
    const spell = spellRecord(thunderwaveUnitId);
    const state = spellBattle({ preparedSpells: [spell] });
    const act = spellAct({ session: state, spellId: thunderwaveUnitId });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");
    const fill = thunderwaveSavingThrowOutcomeFill(savingThrow, [
      { targetId: spellTargetId, succeeded: false, withoutRoll: true as const },
    ]);

    expect(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [{ ...fill, value: { ...fill.value, area } }],
      }),
    ).toMatchObject({ tag: "invalid", message });
  });
});

describe("SRDINV52 deterministic Dissonant Whispers Spell Unit admission", () => {
  test("dissonant whispers is admitted as single-target Wisdom save damage with forced Reaction movement", () => {
    const spell = spellRecord(dissonantWhispersUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const act = spellAct({
      session: state,
      spellId: dissonantWhispersUnitId,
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
        spellSlotInvocationRef(dissonantWhispersUnitId, 2, "saveGatedDamage"),
      ),
      mode: { tag: "cast" },
    });
    const target = requireHole(act.initialHoles, "targetChoice");
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [
          spellTargetFill(
            target,
            dissonantWhispersUnitId,
            spellCasterId,
            spellTargetId,
          ),
        ],
      }),
      "savingThrowOutcome",
    );
    expect(savingThrow).toEqual(
      expect.objectContaining({
        label: "Spell Saving Throw outcome",
        ability: "wis",
        dc: { kind: "fixed", dc: 13 },
      }),
    );
    expect(spellHoleInvocation(state, [savingThrow])).toEqual(
      expect.objectContaining({
        procedure: "saveGatedDamage",
        resource: { tag: "spellSlot", slotPool: "spellcasting", slotLevel: 2 },
        ability: "wis",
        targeting: { kind: "singleCombatant" },
        damage: {
          expr: { dice: 4, dieSize: 6 },
          damageType: "psychic",
        },
        successDamage: "half",
        rangeFeet: 60,
        failedSavePostDamageRiders: [
          {
            kind: "forcedReactionMovement",
            direction: "awayFromCaster",
            route: "safest",
            distance: "asFarAsPossible",
            cost: "targetReactionIfAvailable",
          },
        ],
      }),
    );
  });

  test("dissonant whispers failed save spends the target Reaction and consumes caller movement", () => {
    const spell = spellRecord(dissonantWhispersUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      targetHp: 30,
      targetMaxHp: 30,
    });
    const act = spellAct({ session: state, spellId: dissonantWhispersUnitId });
    const target = requireHole(act.initialHoles, "targetChoice");
    const targetFill = spellTargetFill(
      target,
      dissonantWhispersUnitId,
      spellCasterId,
      spellTargetId,
    );
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "savingThrowOutcome",
    );
    const saveFill = savingThrowOutcomeFill(savingThrow, [
      { targetId: spellTargetId, succeeded: false, withoutRoll: true as const },
    ]);
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [targetFill, saveFill],
      }),
      "rolledDice",
    );
    const movement = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [
          targetFill,
          saveFill,
          damageRollFillWithGroups(damageRoll, [[3, 4, 5]]),
        ],
      }),
      "movement",
    );

    const resolved = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        targetFill,
        saveFill,
        damageRollFillWithGroups(damageRoll, [[3, 4, 5]]),
        movementFill(movement, {
          distanceFeet: 30,
          provokedOpportunityAttacks: [],
        }),
      ],
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Dissonant Whispers to resolve.");
    }
    expect(Number(requireCombatant(resolved.state, spellTargetId).hp)).toBe(18);
    expect(
      requireCombatant(resolved.state, spellTargetId).reactionAvailable,
    ).toBe(false);
  });

  test("dissonant whispers successful save deals half damage only", () => {
    const spell = spellRecord(dissonantWhispersUnitId);
    const state = spellBattle({ preparedSpells: [spell] });
    const act = spellAct({ session: state, spellId: dissonantWhispersUnitId });
    const target = requireHole(act.initialHoles, "targetChoice");
    const targetFill = spellTargetFill(
      target,
      dissonantWhispersUnitId,
      spellCasterId,
      spellTargetId,
    );
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "savingThrowOutcome",
    );
    const saveFill = savingThrowOutcomeFill(savingThrow, [
      { targetId: spellTargetId, succeeded: true, withoutRoll: true as const },
    ]);
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [targetFill, saveFill],
      }),
      "rolledDice",
    );

    const resolved = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        targetFill,
        saveFill,
        damageRollFillWithGroups(damageRoll, [[3, 4, 5]]),
      ],
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Dissonant Whispers to resolve.");
    }
    expect(Number(requireCombatant(resolved.state, spellTargetId).hp)).toBe(6);
    expect(
      requireCombatant(resolved.state, spellTargetId).reactionAvailable,
    ).toBe(true);
  });

  test("dissonant whispers rejects stale movement after the save or Reaction changes", () => {
    const spell = spellRecord(dissonantWhispersUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      targetHp: 30,
      targetMaxHp: 30,
    });
    const act = spellAct({ session, spellId: dissonantWhispersUnitId });
    const target = requireHole(act.initialHoles, "targetChoice");
    const targetFill = spellTargetFill(
      target,
      dissonantWhispersUnitId,
      spellCasterId,
      spellTargetId,
    );
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "savingThrowOutcome",
    );
    const failedSave = savingThrowOutcomeFill(savingThrow, [
      { targetId: spellTargetId, succeeded: false, withoutRoll: true as const },
    ]);
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill, failedSave],
      }),
      "rolledDice",
    );
    const damageFill = damageRollFillWithGroups(damageRoll, [[3, 4, 5]]);
    const movement = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill, failedSave, damageFill],
      }),
      "movement",
    );
    const staleMovement = movementFill(movement, {
      distanceFeet: 30,
      provokedOpportunityAttacks: [],
    });

    const successfulSave = savingThrowOutcomeFill(savingThrow, [
      { targetId: spellTargetId, succeeded: true, withoutRoll: true as const },
    ]);
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill, successfulSave, damageFill, staleMovement],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Failed-save forced reaction movement is only valid after a failed save.",
    });

    const targetWithoutReaction = {
      ...requireCombatant(session.state, spellTargetId),
      reactionAvailable: false,
    };
    expect(
      resolveBattleSubject({
        state: {
          ...session.state,
          combatants: new Map(session.state.combatants).set(
            spellTargetId,
            targetWithoutReaction,
          ),
        },
        subject: act.subject,
        fills: [targetFill, failedSave, damageFill, staleMovement],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Failed-save forced reaction movement is unavailable when the failed target has no Reaction.",
    });
  });

  test("dissonant whispers failed save does not request movement when the target has no Reaction", () => {
    const spell = spellRecord(dissonantWhispersUnitId);
    const battle = spellBattle({ preparedSpells: [spell] });
    const target = requireCombatant(battle.state, spellTargetId);
    const session = battleRuntimeSessionForTest({
      state: {
        ...battle.state,
        combatants: new Map(battle.state.combatants).set(spellTargetId, {
          ...target,
          reactionAvailable: false,
        }),
      },
      context: battle.context,
    });
    const act = spellAct({ session, spellId: dissonantWhispersUnitId });
    const targetChoice = requireHole(act.initialHoles, "targetChoice");
    const targetFill = spellTargetFill(
      targetChoice,
      dissonantWhispersUnitId,
      spellCasterId,
      spellTargetId,
    );
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "savingThrowOutcome",
    );
    const saveFill = savingThrowOutcomeFill(savingThrow, [
      { targetId: spellTargetId, succeeded: false, withoutRoll: true as const },
    ]);
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill, saveFill],
      }),
      "rolledDice",
    );

    const resolved = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        targetFill,
        saveFill,
        damageRollFillWithGroups(damageRoll, [[3, 4, 5]]),
      ],
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Dissonant Whispers to resolve.");
    }
    expect(
      requireCombatant(resolved.state, spellTargetId).reactionAvailable,
    ).toBe(false);
  });

  test("dissonant whispers failed save spends Reaction without movement when the target cannot move", () => {
    const spell = spellRecord(dissonantWhispersUnitId);
    const battle = spellBattle({
      preparedSpells: [spell],
      targetHp: 30,
      targetMaxHp: 30,
    });
    const session: BattleRuntimeSession = battleRuntimeSessionForTest({
      state: {
        ...battle.state,
        grapples: [
          {
            grapplerId: spellCasterId,
            targetId: spellTargetId,
            escapeDc: difficultyClass(12),
            reachFeet: movementFeet(5),
            hand: "left",
          },
        ],
      },
      context: battle.context,
    });
    const act = spellAct({ session, spellId: dissonantWhispersUnitId });
    const targetChoice = requireHole(act.initialHoles, "targetChoice");
    const targetFill = spellTargetFill(
      targetChoice,
      dissonantWhispersUnitId,
      spellCasterId,
      spellTargetId,
    );
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "savingThrowOutcome",
    );
    const saveFill = savingThrowOutcomeFill(savingThrow, [
      { targetId: spellTargetId, succeeded: false, withoutRoll: true as const },
    ]);
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill, saveFill],
      }),
      "rolledDice",
    );

    const resolved = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        targetFill,
        saveFill,
        damageRollFillWithGroups(damageRoll, [[3, 4, 5]]),
      ],
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Dissonant Whispers to resolve.");
    }
    expect(Number(requireCombatant(resolved.state, spellTargetId).hp)).toBe(18);
    expect(
      requireCombatant(resolved.state, spellTargetId).reactionAvailable,
    ).toBe(false);
  });

  test("dissonant whispers movement opens Opportunity Attack eligibility from Reaction movement", () => {
    const spell = spellRecord(dissonantWhispersUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      extraTargetIds: [thunderwaveSecondTargetId],
      targetHp: 30,
      targetMaxHp: 30,
    });
    const act = spellAct({ session: state, spellId: dissonantWhispersUnitId });
    const target = requireHole(act.initialHoles, "targetChoice");
    const targetFill = spellTargetFill(
      target,
      dissonantWhispersUnitId,
      spellCasterId,
      spellTargetId,
    );
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "savingThrowOutcome",
    );
    const saveFill = savingThrowOutcomeFill(savingThrow, [
      { targetId: spellTargetId, succeeded: false, withoutRoll: true as const },
    ]);
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [targetFill, saveFill],
      }),
      "rolledDice",
    );
    const movement = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [
          targetFill,
          saveFill,
          damageRollFillWithGroups(damageRoll, [[3, 4, 5]]),
        ],
      }),
      "movement",
    );

    const fleesPast = (reactorId: typeof spellCasterId) => [
      targetFill,
      saveFill,
      damageRollFillWithGroups(damageRoll, [[3, 4, 5]]),
      movementFill(movement, {
        distanceFeet: 30,
        provokedOpportunityAttacks: [
          {
            reactorId,
            distanceFeet: movementFeet(5),
            ...attackExecutionSelectionForSubjectForTest(
              characterAttackSubjectForTest(
                state.state,
                reactorId,
                "Unarmed Strike",
              ),
            ),
          },
        ],
      }),
    ];
    const fills = fleesPast(spellCasterId);
    const result = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills,
    });
    expectRouteKeepsFromFrightenedSource({
      state: state.state,
      subject: act.subject,
      fills,
      moverId: spellTargetId,
      sourceId: thunderwaveSecondTargetId,
    });
    // The spell already sends the target away from its caster.
    expect(
      requireResultHole(
        resolveBattleSubject({
          state: frightenedState(state.state, spellTargetId, spellCasterId),
          subject: act.subject,
          fills,
        }),
        "interruptDecision",
      ).trigger,
    ).toBe("opportunityAttack");
    // The caster must see its target, so somebody else is Blinded, and See
    // Invisibility shows the caster the Invisible one.
    const pastTheOther = fleesPast(thunderwaveSecondTargetId);
    expectRouteReadsReactorSenses(
      withEffect(state.state, spellCasterId, {
        kind: "seeInvisibleAndEthereal",
        sourceProcedureRef: act.subject.procedureRef,
        sourceCombatantId: spellCasterId,
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
      }),
      { reactorId: thunderwaveSecondTargetId, moverId: spellTargetId },
      (resolve) => resolve.subject(act.subject, pastTheOther),
      (resolve) => resolve.subject(act.subject, pastTheOther.slice(0, -1)),
    );

    const reaction = requireResultHole(result, "interruptDecision");
    expect(reaction.trigger).toBe("opportunityAttack");
    if (result.tag !== "needsHoles") {
      throw new Error("Expected Dissonant Whispers opportunity interrupt.");
    }
    const afterDecline = resolveBattleInterrupt({
      state: result.state,
      fill: interruptDecisionFill(reaction, {
        kind: "decline",
        responderId: spellCasterId,
      }),
    });
    expect(afterDecline).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: expect.arrayContaining([
          expect.objectContaining({
            combatantId: spellTargetId,
            hp: 18,
            reactionAvailable: false,
          }),
        ]),
      },
    });
  });
});
